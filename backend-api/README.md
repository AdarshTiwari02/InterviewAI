# InterviewAI account API

The FastAPI service provides optional account-ID/password authentication. It stores account IDs and salted scrypt password hashes in SQLite, and keeps only hashed random session tokens server-side. The browser receives the session in an HTTP-only, same-site cookie. Practice progress, code drafts, preferences, and mock-preparation context remain in browser storage and are not synchronized.

## Run locally

```powershell
cd backend-api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

The API initializes `data/auth.sqlite3` on startup. The frontend Vite server proxies `/api` requests to `http://127.0.0.1:8000`.

## Configuration

- `INTERVIEWAI_AUTH_DB`: optional SQLite database path; defaults to `backend-api/data/auth.sqlite3`.
- `AUTH_ALLOWED_ORIGINS`: comma-separated exact browser origins allowed to make credentialed cross-origin requests. The defaults are `http://127.0.0.1:5173` and `http://localhost:5173`; same-origin Vite proxy requests need no extra CORS origin.
- `AUTH_COOKIE_SECURE`: set to `true` when the service is only reachable through HTTPS. It defaults to `false` for local HTTP development.

Use HTTPS in production, set the secure-cookie flag, and configure exact trusted origins. This MVP has no password reset, email verification, account recovery, or cloud sync. Authentication is optional; the guest workspace remains available if the API is offline.

## Verify

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```
