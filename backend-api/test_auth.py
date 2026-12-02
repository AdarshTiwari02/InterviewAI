import hashlib
import sqlite3
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

import main


@pytest.fixture
def client(tmp_path, monkeypatch):
    database_path = tmp_path / "auth.sqlite3"
    monkeypatch.setattr(main, "DATABASE_PATH", database_path)
    monkeypatch.setattr(main, "auth_attempts", {})
    with TestClient(main.app) as test_client:
        yield test_client, database_path


def test_signup_protects_profile_and_revokes_session(client):
    test_client, database_path = client
    response = test_client.post(
        "/api/auth/signup",
        json={
            "login_id": "Candidate.1",
            "password": "secure-passphrase",
            "full_name": "Candidate One",
        },
    )

    assert response.status_code == 201
    account = response.json()
    assert account["login_id"] == "candidate.1"
    assert "password" not in account
    assert "access_token" not in account
    cookie = response.cookies.get(main.SESSION_COOKIE_NAME)
    assert cookie
    assert "httponly" in response.headers["set-cookie"].lower()
    assert "samesite=lax" in response.headers["set-cookie"].lower()
    with sqlite3.connect(database_path) as connection:
        stored_session_hash = connection.execute(
            "SELECT token_hash FROM sessions WHERE user_id = ?",
            (account["user_id"],),
        ).fetchone()[0]
    assert stored_session_hash == hashlib.sha256(cookie.encode("utf-8")).hexdigest()
    assert stored_session_hash != cookie
    assert test_client.get("/api/auth/me").json() == account

    profile_payload = {
        "experience_level": "fresher",
        "target_roles": ["Software Engineer"],
        "target_company_types": ["Product"],
        "project_links": [],
        "preparing_specific_role": False,
    }
    assert test_client.put(
        f"/api/profiles/{account['user_id']}",
        json=profile_payload,
    ).status_code == 200
    assert test_client.get(f"/api/profiles/{uuid4()}").status_code == 403

    assert test_client.post("/api/auth/logout").json() == {"ok": True}
    assert test_client.get("/api/auth/me").status_code == 401

    with sqlite3.connect(database_path) as connection:
        stored_user = connection.execute(
            "SELECT password_salt, password_hash FROM users WHERE user_id = ?",
            (account["user_id"],),
        ).fetchone()
        stored_session_count = connection.execute("SELECT COUNT(*) FROM sessions").fetchone()[0]
    assert stored_user is not None
    assert stored_user[0] != "secure-passphrase"
    assert stored_user[1] != "secure-passphrase"
    assert stored_session_count == 0


def test_login_is_case_insensitive_rejects_bad_password_and_duplicate_id(client):
    test_client, _ = client
    signup = test_client.post(
        "/api/auth/signup",
        json={"login_id": "interview.dev", "password": "secure-passphrase"},
    )
    assert signup.status_code == 201

    duplicate = test_client.post(
        "/api/auth/signup",
        json={"login_id": "INTERVIEW.DEV", "password": "another-passphrase"},
    )
    assert duplicate.status_code == 409

    wrong_password = test_client.post(
        "/api/auth/login",
        json={"login_id": "interview.dev", "password": "wrong-passphrase"},
    )
    assert wrong_password.status_code == 401

    login = test_client.post(
        "/api/auth/login",
        json={"login_id": "INTERVIEW.DEV", "password": "secure-passphrase"},
    )
    assert login.status_code == 200
    assert login.json()["login_id"] == "interview.dev"


def test_account_id_validation_and_profile_require_authentication(client):
    test_client, _ = client
    invalid_id = test_client.post(
        "/api/auth/signup",
        json={"login_id": "bad id", "password": "secure-passphrase"},
    )
    assert invalid_id.status_code == 422

    unauthenticated = test_client.get(f"/api/profiles/{uuid4()}")
    assert unauthenticated.status_code == 401
