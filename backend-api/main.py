import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager, contextmanager
from enum import Enum
from pathlib import Path
from threading import Lock
from typing import AsyncIterator, Generator, List, Optional
from uuid import UUID, uuid4

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    initialize_database()
    yield


app = FastAPI(title="InterviewAI Backend API", version="0.2.0", lifespan=lifespan)

allowed_origins = [
    origin.strip()
    for origin in os.environ.get(
        "AUTH_ALLOWED_ORIGINS",
        "http://127.0.0.1:5173,http://localhost:5173",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["Content-Type"],
)

DATABASE_PATH = Path(
    os.environ.get(
        "INTERVIEWAI_AUTH_DB",
        str(Path(__file__).resolve().parent / "data" / "auth.sqlite3"),
    )
).expanduser()
SESSION_COOKIE_NAME = "interviewai_session"
SESSION_TTL_SECONDS = 7 * 24 * 60 * 60
COOKIE_SECURE = os.environ.get("AUTH_COOKIE_SECURE", "").lower() in {
    "1",
    "true",
    "yes",
}
PASSWORD_SCRYPT_N = 2**14
PASSWORD_SCRYPT_R = 8
PASSWORD_SCRYPT_P = 1
PASSWORD_HASH_BYTES = 64
DUMMY_SALT = b"interviewai-invalid-login"
DUMMY_HASH = hashlib.scrypt(
    b"not-a-real-password",
    salt=DUMMY_SALT,
    n=PASSWORD_SCRYPT_N,
    r=PASSWORD_SCRYPT_R,
    p=PASSWORD_SCRYPT_P,
    dklen=PASSWORD_HASH_BYTES,
    maxmem=64 * 1024 * 1024,
)

auth_attempts: dict[str, list[float]] = {}
auth_attempts_lock = Lock()


@contextmanager
def database() -> Generator[sqlite3.Connection, None, None]:
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize_database() -> None:
    with database() as connection:
        connection.execute("PRAGMA journal_mode = WAL")
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                user_id TEXT PRIMARY KEY,
                login_id TEXT NOT NULL UNIQUE,
                full_name TEXT NOT NULL,
                password_salt TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
                expires_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS sessions_user_id_idx
                ON sessions(user_id);
            """
        )
        connection.execute("DELETE FROM sessions WHERE expires_at <= ?", (int(time.time()),))


class ExperienceLevel(str, Enum):
    STUDENT_INTERN = "student_intern"
    FRESHER = "fresher"
    MID_LEVEL = "mid_level"
    SENIOR = "senior"
    LEAD_ARCHITECT = "lead_architect"


class SignupRequest(BaseModel):
    login_id: str = Field(min_length=3, max_length=48)
    password: str = Field(min_length=8, max_length=128)
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=100)


class LoginRequest(BaseModel):
    login_id: str = Field(min_length=3, max_length=48)
    password: str = Field(min_length=8, max_length=128)


class AuthResponse(BaseModel):
    user_id: UUID
    login_id: str
    full_name: str


class UserProfileUpsertRequest(BaseModel):
    experience_level: ExperienceLevel
    target_roles: List[str] = Field(min_length=1)
    target_company_types: List[str] = Field(min_length=1)
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    project_links: List[str] = Field(default_factory=list)
    preparing_specific_role: bool = False
    company_name: Optional[str] = None
    job_title: Optional[str] = None
    job_description_text: Optional[str] = None


class UserProfileResponse(BaseModel):
    user_id: UUID
    experience_level: ExperienceLevel
    target_roles: List[str]
    target_company_types: List[str]
    linkedin_url: Optional[str]
    github_url: Optional[str]
    project_links: List[str]
    preparing_specific_role: bool
    company_name: Optional[str]
    job_title: Optional[str]
    job_description_text: Optional[str]


def normalize_login_id(value: str) -> str:
    login_id = value.strip().lower()
    if not re.fullmatch(r"[a-z0-9][a-z0-9._-]{2,47}", login_id):
        raise HTTPException(
            status_code=422,
            detail="Use 3–48 letters, numbers, dots, underscores, or hyphens for your account ID.",
        )
    return login_id


def enforce_auth_rate_limit(request: Request) -> None:
    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    cutoff = now - 60
    with auth_attempts_lock:
        attempts = [attempt for attempt in auth_attempts.get(client_ip, []) if attempt > cutoff]
        if len(attempts) >= 10:
            raise HTTPException(
                status_code=429,
                detail="Too many sign-in attempts. Wait a minute and try again.",
            )
        attempts.append(now)
        auth_attempts[client_ip] = attempts


def hash_password(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=PASSWORD_SCRYPT_N,
        r=PASSWORD_SCRYPT_R,
        p=PASSWORD_SCRYPT_P,
        dklen=PASSWORD_HASH_BYTES,
        maxmem=64 * 1024 * 1024,
    )


def issue_session(user_id: str, response: Response) -> None:
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    expires_at = int(time.time()) + SESSION_TTL_SECONDS
    with database() as connection:
        connection.execute(
            "INSERT INTO sessions(token_hash, user_id, expires_at) VALUES (?, ?, ?)",
            (token_hash, user_id, expires_at),
        )
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=SESSION_TTL_SECONDS,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        path="/",
    )


def get_current_user(request: Request) -> dict[str, str]:
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if not token:
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    now = int(time.time())
    with database() as connection:
        row = connection.execute(
            """
            SELECT users.user_id, users.login_id, users.full_name
            FROM sessions
            JOIN users ON users.user_id = sessions.user_id
            WHERE sessions.token_hash = ? AND sessions.expires_at > ?
            """,
            (token_hash, now),
        ).fetchone()
        if row is None:
            connection.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
    if row is None:
        raise HTTPException(status_code=401, detail="Your session expired. Sign in again.")
    return dict(row)


def auth_response(user: sqlite3.Row | dict[str, str]) -> AuthResponse:
    return AuthResponse(
        user_id=user["user_id"],
        login_id=user["login_id"],
        full_name=user["full_name"],
    )


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/auth/signup", response_model=AuthResponse, status_code=201)
def signup(
    payload: SignupRequest,
    request: Request,
    response: Response,
) -> AuthResponse:
    enforce_auth_rate_limit(request)
    login_id = normalize_login_id(payload.login_id)
    user_id = str(uuid4())
    salt = secrets.token_bytes(16)
    password_hash = hash_password(payload.password, salt)
    user = {
        "user_id": user_id,
        "login_id": login_id,
        "full_name": (payload.full_name or "").strip() or login_id,
        "password_salt": salt.hex(),
        "password_hash": password_hash.hex(),
        "created_at": int(time.time()),
    }
    try:
        with database() as connection:
            connection.execute(
                """
                INSERT INTO users(user_id, login_id, full_name, password_salt, password_hash, created_at)
                VALUES (:user_id, :login_id, :full_name, :password_salt, :password_hash, :created_at)
                """,
                user,
            )
    except sqlite3.IntegrityError as error:
        raise HTTPException(status_code=409, detail="That account ID is already in use.") from error

    issue_session(user_id, response)
    return auth_response(user)


@app.post("/api/auth/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
) -> AuthResponse:
    enforce_auth_rate_limit(request)
    login_id = normalize_login_id(payload.login_id)
    with database() as connection:
        user = connection.execute(
            "SELECT user_id, login_id, full_name, password_salt, password_hash FROM users WHERE login_id = ?",
            (login_id,),
        ).fetchone()

    if user is None:
        candidate = hash_password(payload.password, DUMMY_SALT)
        hmac.compare_digest(candidate, DUMMY_HASH)
        raise HTTPException(status_code=401, detail="Account ID or password is incorrect.")

    candidate = hash_password(payload.password, bytes.fromhex(user["password_salt"]))
    if not hmac.compare_digest(candidate, bytes.fromhex(user["password_hash"])):
        raise HTTPException(status_code=401, detail="Account ID or password is incorrect.")

    issue_session(user["user_id"], response)
    return auth_response(user)


@app.get("/api/auth/me", response_model=AuthResponse)
def current_account(
    user: dict[str, str] = Depends(get_current_user),
) -> AuthResponse:
    return auth_response(user)


@app.post("/api/auth/logout")
def logout(request: Request, response: Response) -> dict[str, bool]:
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if token:
        token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
        with database() as connection:
            connection.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
    )
    return {"ok": True}


profiles_store: dict[str, dict[str, object]] = {}


@app.put("/api/profiles/{user_id}", response_model=UserProfileResponse)
def upsert_profile(
    user_id: UUID,
    payload: UserProfileUpsertRequest,
    current_user: dict[str, str] = Depends(get_current_user),
) -> UserProfileResponse:
    if str(user_id) != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="You can only update your own profile.")
    if payload.preparing_specific_role:
        if not payload.company_name or not payload.job_title or not payload.job_description_text:
            raise HTTPException(
                status_code=422,
                detail="company_name, job_title, and job_description_text are required when preparing_specific_role is true",
            )

    profile = {
        "user_id": user_id,
        **payload.model_dump(),
    }
    profiles_store[str(user_id)] = profile
    return UserProfileResponse(**profile)


@app.get("/api/profiles/{user_id}", response_model=UserProfileResponse)
def get_profile(
    user_id: UUID,
    current_user: dict[str, str] = Depends(get_current_user),
) -> UserProfileResponse:
    if str(user_id) != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="You can only view your own profile.")
    profile = profiles_store.get(str(user_id))
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return UserProfileResponse(**profile)
