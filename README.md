# UniWork

**UniWork** is a student-to-company task marketplace built to help students discover practical opportunities and help companies publish tasks and review applications.

> Current project status: actively developed. The repository contains a FastAPI backend, a React + TypeScript frontend, database models, API routes, migrations, and automated tests.

## Tech stack

| Area | Technologies |
|---|---|
| Backend | Python, FastAPI, Pydantic |
| Database | MySQL, SQLAlchemy, PyMySQL |
| Authentication | JWT, password hashing |
| Migrations | Alembic |
| Frontend | React, TypeScript, Vite |
| Testing | Pytest, HTTPX |

## Core functionality

- User registration and authentication
- Student and company user roles
- User profile management
- Task creation and task browsing
- Application submission and management
- Skill-based task matching with a transparent match score
- Health endpoint for checking API/database connectivity

## Repository structure

```text
UniWork-Backend/
├── UniWork_Backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── routes/       # Auth, users, tasks, applications
│   │   ├── core/             # Settings and security utilities
│   │   ├── db/               # SQLAlchemy database setup
│   │   ├── models/           # Database models
│   │   ├── schemas/          # Pydantic schemas
│   │   ├── services/         # Skill matching logic
│   │   └── main.py           # FastAPI application
│   ├── frontend/             # React + TypeScript application
│   ├── migrations/           # Alembic migrations
│   ├── scripts/              # Database helper scripts
│   ├── tests/                # Automated backend tests
│   ├── .env.example
│   └── requirements.txt
└── README.md
```

## Getting started

### Prerequisites

- Python 3.10+
- MySQL
- Node.js and npm (for the frontend)

### 1. Clone the repository

```bash
git clone https://github.com/javlonbek-boboqulov/UniWork-Backend.git
cd UniWork-Backend/UniWork_Backend
```

### 2. Configure the backend

Create and activate a virtual environment:

**Windows PowerShell**
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```

**macOS / Linux**
```bash
python3 -m venv .venv
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a local environment file from the example:

**Windows PowerShell**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux**
```bash
cp .env.example .env
```

Update `.env` with your own MySQL database name, username, password, and a strong random `SECRET_KEY`. Create the database before starting the API.

Generate a `SECRET_KEY` with:

```bash
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

`APP_ENV` must be exactly `development`, `test` or `production`. Any other value (for example `prod` or `Production`) stops the app with a validation error.

With `APP_ENV=production` the app refuses to start if `SECRET_KEY`:

- is the built-in default,
- contains a placeholder fragment such as `replace`, `change-me`, `changeme`, `your-secret` or `example` (case-insensitive), which includes the value in `.env.example`,
- or is shorter than 32 characters.

The error explains the reason and how to generate a key, but never prints the key. In `development` and `test` the same problems only produce a warning.

Alembic also refuses to run in production with a weak key, because `migrations/env.py` imports the application settings. This is deliberate (fail fast): fix `SECRET_KEY` before running `alembic upgrade head`.

### 3. Run the backend

From the `UniWork_Backend` directory, create or update the database schema with Alembic (the API does not create tables on startup):

```bash
alembic upgrade head
```

If your database was created by an older version of this project that built tables automatically and has no `alembic_version` table, mark it as up to date once instead of upgrading: `alembic stamp head`. Use this only when the existing tables already match the models.

Then start the API:

```bash
uvicorn app.main:app --reload
```

The API will be available at:

- API root: http://127.0.0.1:8000/
- Swagger UI: http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc
- Health check: http://127.0.0.1:8000/health

### 4. Run the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite will print the local development URL in the terminal.

## API areas

The API is versioned under `/api/v1` and is organized into these route groups:

- `/auth` — registration and authentication
- `/users` — user profiles
- `/tasks` — task marketplace
- `/applications` — task applications

For the exact request schemas and available operations, run the backend and explore the interactive Swagger documentation at `/docs`.

## Skill matching

The matching service normalizes common skill aliases, compares student skills with task requirements, and returns:

- Match score (0–100)
- Matched skills
- Missing skills
- A short explanation of the result

This is a rule-based skill-coverage score, not an AI-generated prediction.

## Tests

From the `UniWork_Backend` directory:

```bash
python -m pytest -q
```

This runs against a disposable SQLite database and skips the MySQL tests.

### MySQL concurrency tests

SQLite ignores `SELECT ... FOR UPDATE`, so the test that two simultaneous accepts on one task cannot both succeed runs only against a real MySQL database:

```bash
python -m pytest -m mysql
```

One-time setup:

1. As a MySQL administrator, run [`scripts/create_test_database.sql`](UniWork_Backend/scripts/create_test_database.sql) after replacing `CHANGE_THIS_PASSWORD`. It creates the `uniwork_test` database and a `uniwork_test_user` that has rights **only** on `uniwork_test`.
2. Add the URL to `.env` (or set it as an environment variable):

   ```
   TEST_MYSQL_URL=mysql+pymysql://uniwork_test_user:YOUR_PASSWORD@127.0.0.1:3306/uniwork_test?charset=utf8mb4
   ```

The test builds the schema with `alembic upgrade head` and deletes the rows it created when it finishes. It is skipped when `TEST_MYSQL_URL` is not set. It refuses to run, without connecting, when the database name is not `uniwork_test`, so it can never touch `uniwork_db`. The password is never printed.

## Security notes

- Keep your real `.env` file out of version control.
- Use a unique, randomly generated `SECRET_KEY` outside local development; with `APP_ENV=production` a default, placeholder or short key stops the app (see setup above).
- Never commit database passwords, API tokens, or private keys.
- Use migrations deliberately when changing the database schema.

## Author

**Javlonbek Boboqulov**

- GitHub: [@javlonbek-boboqulov](https://github.com/javlonbek-boboqulov)

---

*UniWork — connecting students with practical opportunities.*
