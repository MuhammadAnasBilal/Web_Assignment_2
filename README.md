# AI Prompt & Preference Workspace — Assignment 02

**Student:** Muhammad Anas Bilal (241478)  
**Class:** BSAI-F-24-A  
**Department:** Creative Technology, Air University (Islamabad)  
**Course:** WEB Engineering and Artificial Intelligence  

## Files

- `main.py` — FastAPI backend with `HttpOnly`, `SameSite="lax"` session cookies, server-side session store, Pydantic validation, and `Depends(get_current_user)` guard.
- `index.html` — Lightweight frontend for login, session preferences, prompt draft composer, and prompt history.
- `app.js` — Vanilla JavaScript client using credentialed `fetch()`, explicit `JSON.stringify()` / `JSON.parse()`, and `localStorage` draft persistence.
- `requirements.txt` — Python dependencies.

## Run Locally

```bash
pip install -r requirements.txt
uvicorn main:app --reload
```

Open `http://127.0.0.1:8000` in your browser.

## Demo Credentials

- Username: `anas`
- Password: `ai-pass-241478`

## API Endpoints

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/login` | Public | Validates JSON credentials with `secrets.compare_digest`, creates a `secrets.token_urlsafe(32)` session, sets `HttpOnly`, `SameSite="lax"` cookie |
| `GET` | `/profile` | Session Cookie | Returns authenticated user info and saved JSON preferences (`401` if missing/expired) |
| `POST` | `/preferences` | Session Cookie | Saves JSON preferences (`theme`, `default_model`, `temperature`, `recent_prompts`) to the active session |
| `POST` | `/logout` | Public | Deletes server-side session and clears the `session_id` cookie |

## Production Note

Set `COOKIE_SECURE=true` when deploying behind HTTPS so the `Secure` attribute is attached to the session cookie.
