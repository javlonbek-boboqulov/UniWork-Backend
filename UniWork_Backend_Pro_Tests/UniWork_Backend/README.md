# UniWork Backend

Backend starter for UniWork — a B2B micro-task marketplace connecting students and companies.

## Stack
- Python 3.11+
- FastAPI + Pydantic v2
- SQLAlchemy 2
- MySQL Server (manage it with MySQL Workbench)
- JWT authentication
- Pytest

## 1. Requirements
Install Python 3.11 or newer and MySQL Server. MySQL Workbench is a GUI client; it does not replace MySQL Server.

## 2. Create the database
Open MySQL Workbench, connect to your local MySQL Server, and run:

```sql
CREATE DATABASE uniwork_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Create a dedicated user (recommended; change the password):
```sql
CREATE USER 'uniwork_user'@'localhost' IDENTIFIED BY 'ChangeThis_StrongPassword_123!';
GRANT ALL PRIVILEGES ON uniwork_db.* TO 'uniwork_user'@'localhost';
FLUSH PRIVILEGES;
```

If you prefer using your existing MySQL account, update `.env` accordingly.

## 3. Configure environment
Copy `.env.example` to `.env` and update the database username/password and `SECRET_KEY`.

Example Windows PowerShell:
```powershell
Copy-Item .env.example .env
```

Example database URL:
`mysql+pymysql://uniwork_user:ChangeThis_StrongPassword_123!@127.0.0.1:3306/uniwork_db?charset=utf8mb4`

If your password contains characters such as `@`, `:`, `/`, `#` or `%`, URL-encode those characters in `DATABASE_URL`.

## 4. Install dependencies
Open this folder in VS Code, then in the terminal:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

If PowerShell blocks activation, use:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

## 5. Start the API
```powershell
uvicorn app.main:app --reload
```

Open:
- API: http://127.0.0.1:8000
- Interactive docs: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/health

Tables are created automatically on startup for this development MVP. For production, use Alembic migrations rather than automatic table creation.

## 6. First API flow
1. Open `/docs`.
2. Use `POST /api/v1/auth/register` to create a student or company account.
3. Use `POST /api/v1/auth/login` with form fields `username` (your email) and `password`.
4. Copy the returned `access_token`.
5. Click **Authorize** in Swagger and enter `Bearer YOUR_TOKEN`.
6. Create a task with `POST /api/v1/tasks`.
7. Browse tasks with `GET /api/v1/tasks`.

## Current MVP features
- Registration/login with hashed passwords and JWT.
- Roles: `student`, `company`, `admin`.
- Task creation and browsing.
- Students can apply to open tasks.
- Task owners can review applications and change their status.
- Basic user profile endpoint.
- CORS configured from environment settings.

## Important scope and safety notes
- This is a development MVP foundation, not a production-ready marketplace yet.
- No real payment processing is implemented. Do not collect or store bank-card data.
- University verification, chat, file uploads, moderation, audit logs, and AI matching are planned follow-up modules.
- Before public launch, add Alembic migrations, rate limiting, email verification/password reset, stronger authorization tests, monitoring, backups, and a security review.
## Run automated tests

From the inner project folder (the folder containing `requirements.txt` and `app/`), run:

```powershell
python -m pytest -q
```

The API integration tests use a disposable SQLite database (`uniwork_test.db`) configured in `tests/conftest.py`; they do not use or modify your development MySQL database. The test database is reset at the start of a pytest process.
