# UniWork

[![CI](https://github.com/javlonbek-boboqulov/UniWork-Backend/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/javlonbek-boboqulov/UniWork-Backend/actions/workflows/ci.yml)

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

The frontend calls the backend at `http://127.0.0.1:8000/api/v1` by default. To use another address, copy [`frontend/.env.example`](UniWork_Backend/frontend/.env.example) to `frontend/.env.local` and set `VITE_API_URL`. All requests go through [`src/services/api.ts`](UniWork_Backend/frontend/src/services/api.ts), which adds the token and logs the user out on `401` (never on `403`).

Signed-in pages load the user from `GET /users/me` first and are guarded by role: a student who opens `/company/*`, a company that opens a student page, or a non-admin who opens `/admin/*` is sent to their own dashboard. This only shapes the interface; the backend checks every permission itself.

Frontend unit tests (Vitest):

```bash
npm test
```

## API areas

The API is versioned under `/api/v1` and is organized into these route groups:

- `/auth` — registration and authentication
- `/users` — user profiles
- `/tasks` — task marketplace
- `/applications` — task applications
- `/companies` — a company's verification papers
- `/users/admin/...` — admin: company review, the company register, password reset

For the exact request schemas and available operations, run the backend and explore the interactive Swagger documentation at `/docs`.

`GET /applications/tasks/{task_id}` (task owner or admin) returns each application with a short applicant summary, `student: {id, full_name, skills, bio}`. The applicant's email is deliberately not included.

### Task and application status

Statuses change only through dedicated endpoints that enforce a state machine. `PATCH /tasks/{id}` edits task details only, and a request that includes `status` (or any unknown field) is rejected with `422`.

| Action | Endpoint | Who | Allowed from |
|---|---|---|---|
| Accept / reject an application | `PATCH /applications/{id}/status` | task owner or admin | `pending` |
| Withdraw an application | `POST /applications/{id}/withdraw` | the applicant | `pending` |
| Complete a task | `POST /tasks/{id}/complete` | task owner or admin | `in_progress` |
| Cancel a task | `POST /tasks/{id}/cancel` | task owner or admin | `open`, `in_progress` |
| Delete a task | `DELETE /tasks/{id}` | task owner or admin | no accepted application |

- Accepting an application is the only way a task moves from `open` to `in_progress`. It also rejects the task's other pending applications.
- Cancelling a task rejects its pending applications. An accepted application stays `accepted`, because it records who was hired.
- `accepted`, `rejected` and `withdrawn` applications, and `completed` and `cancelled` tasks, are final.
- A task with an accepted application cannot be deleted, because deleting it would also remove that application. Cancel the task instead.
- A user without permission gets `403`. A request that conflicts with the current state gets `409`: an invalid transition, applying to a task that is not open, or applying twice to the same task.

Every status change locks the task row first (`SELECT ... FOR UPDATE` on MySQL), so concurrent accepts, cancels and deletes on one task run one after another and cannot deadlock.

## Company register (Korxonalar reyestri)

Before a company may post tasks, an admin approves it from the papers it
sends (`POST /companies/me/verification`). To make that check faster, the
admin can import a copy of the official company register as CSV; each
company's papers are then compared with it, field by field.

**The system never approves a company by itself.** The comparison only puts
the register's data next to what the company wrote; approving or rejecting
stays the admin's decision.

**Where the data comes from.** Import only data obtained from an official
source in a lawful way (for example, an export the register's operator
provides). Do not scrape websites to build the file.

### CSV format

- UTF-8, with or without a byte order mark; comma- or semicolon-separated;
  up to 10 MB. The first line is the header.
- Required columns: `stir` (9 digits), `legal_name`, `registered_on`
  (`YYYY-MM-DD`), `status` (`active`, `liquidated` or `inactive`),
  `director_name`. Optional: `legal_address`.
- Rows are matched by STIR: a new STIR is added, an existing one is replaced.
  If a STIR appears twice in one file, the last row wins and a warning names
  the line.
- A bad row is skipped and reported with its line number and reason; the
  other rows still import.

`docs/samples/registry-sample.csv` is a small made-up example (test data,
not real companies).

### Endpoints (admin only)

| Endpoint | What it does |
|---|---|
| `POST /users/admin/registry/import` | Multipart CSV upload. Returns `added`, `updated`, the first 50 `problems` and `problems_total`. |
| `GET /users/admin/registry?stir=` | One register entry, or `404`. |
| `GET /users/admin/registry/summary` | Row count, last import time and file name. |
| `GET /users/admin/companies/{id}/verification` | Also returns `registry_check: { overall, fields, entry }`. |

### How the comparison works

Each of `legal_name`, `registered_on`, `director_name`, `status` and
`legal_address` is `match`, `mismatch` or `missing` (the register has no
value). `status` matches only when the register says `active`.

- Names are compared after normalising case, quote marks (`" « » „ “`),
  extra spaces, the `o'` / `g'` apostrophe variants (`'`, `‘`, `ʻ`, `’`) and
  legal forms: `MChJ` = `mas'uliyati cheklangan jamiyati` = `OOO`/`ООО`,
  `XK` = `xususiy korxona`, `AJ` = `aksiyadorlik jamiyati`.
- A director's name matches in any word order, and also when the register
  adds a patronymic.
- An address matches when one contains all words of the other (the register
  often stops at the district).

`overall` is `match` when every field matches and the company is active (a
register row without an address does not block it), `partial` when the STIR
is found but something differs, and `not_found` when it is not in the
register. On the admin's review a `partial` or `not_found` result makes the
approve confirmation name what differs.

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

1. As a MySQL administrator, run [`scripts/create_test_database.sql`](UniWork_Backend/scripts/create_test_database.sql) after replacing `CHANGE_THIS_PASSWORD`. It creates the `uniwork_test` database and a `uniwork_test_user` that has rights **only** on `uniwork_test`. The grant is written as `` `uniwork\_test`.* `` because `_` is a wildcard in MySQL database-level grants, so `SHOW GRANTS` lists the name with a backslash. That is expected.
2. Add the URL to `.env` (or set it as an environment variable):

   ```
   TEST_MYSQL_URL=mysql+pymysql://uniwork_test_user:YOUR_PASSWORD@127.0.0.1:3306/uniwork_test?charset=utf8mb4
   ```

The test builds the schema with `alembic upgrade head` and deletes the rows it created when it finishes. It is skipped when `TEST_MYSQL_URL` is not set. It refuses to run, without connecting, when the database name is not `uniwork_test`, so it can never touch `uniwork_db`. The password is never printed.
Without `TEST_MYSQL_URL` the MySQL tests are skipped on a developer machine but **fail** when `CI=true`, so CI can never pass without running them.

### Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every pull request and on pushes to `main`:

- **tests**: `python -m pytest -q` on Python 3.11 and 3.14.
- **mysql-race**: `python -m pytest -m mysql` against a throwaway `mysql:8.0` service container. Its passwords exist only inside that container and are not secrets. The job also checks that the test user can reach only `uniwork_test`.
- **frontend**: `npm ci`, `npm run lint` (oxlint, warnings fail the job), `npm run build` (type-check and production build) and `npm test` (Vitest).

CI uses `APP_ENV=test` and the same test `SECRET_KEY` as `tests/conftest.py`. It never reads a real `.env` file.

## Deployment (free: Render + Neon)

`render.yaml` describes two Render services on free plans: the API (`uniwork-api`) and the React frontend as a static site (`uniwork-web`). The database is a free PostgreSQL on [Neon](https://neon.com), which does not expire (Render's free PostgreSQL is deleted after 30 days). CI runs the whole test suite on PostgreSQL 17 as well, so the migrations are checked there on every pull request.

1. **Neon:** create a project and copy its connection string (`postgresql://...?sslmode=require`). The app switches it to the `psycopg` driver by itself.
2. **Render:** *New → Blueprint*, pick this repository. Render reads `render.yaml` and asks for the values marked `sync: false`:
   - `uniwork-api` → `DATABASE_URL`: the Neon connection string.
   - `uniwork-api` → `CORS_ORIGINS`: the frontend address, e.g. `https://uniwork-web.onrender.com`.
   - `uniwork-web` → `VITE_API_URL`: the API address plus `/api/v1`, e.g. `https://uniwork-api.onrender.com/api/v1`.

   `SECRET_KEY` is generated by Render and never leaves it. `APP_ENV=production` makes the app refuse a weak key.
3. On every start the API runs `alembic upgrade head`, then serves. Create the first admin locally: run `python create_admin.py` with `DATABASE_URL` set to the Neon string for that one command (free Render services have no shell).

Free-plan limits: the API sleeps after 15 minutes without traffic, and the first request after that takes about a minute. The static frontend does not sleep.

The real client IP comes from `X-Forwarded-For` (`--proxy-headers --forwarded-allow-ips='*'`). That is safe here only because the service is reachable solely through Render's proxy, which writes the client IP first. Do not copy that flag to a server anyone can reach directly.

## Known issues and follow-ups

- **Completed and cancelled tasks can still be edited.** `PATCH /tasks/{id}` can still change the title, description, budget and other details of a finished task. Whether to forbid this is still to be decided.
- **Email change keeps `is_verified`.** When email verification is added, changing the email should reset `is_verified`.
- **Notification settings are not saved.** The two switches on the Settings page ("Email bildirishnomalar", "Ariza bildirishnomalari") only change local page state; there is no backend endpoint for them yet, and the page says so.
- **Top bar search and notifications do nothing.** The search box and the bell in `DashboardLayout.tsx` are visual only.

## Security notes

- Keep your real `.env` file out of version control.
- Use a unique, randomly generated `SECRET_KEY` outside local development; with `APP_ENV=production` a default, placeholder or short key stops the app (see setup above).
- Never commit database passwords, API tokens, or private keys.
- Use migrations deliberately when changing the database schema.

### Authentication

- **Login rate limiting.** Failed password checks are stored in the `login_attempts` table (the email only as a SHA-256 hash). They are counted over a sliding 15-minute window on three keys: email + IP (5), email from any IP (20) and IP across all emails (30). Over a limit, `POST /auth/login` returns `429` with `Retry-After` without checking the password. The answer is the same whether or not the email exists. Email + IP has the lowest limit, so a stranger guessing someone's password from their own IP blocks only themselves, not the owner. A successful login clears that email's failures from that IP. All limits are configurable: `LOGIN_WINDOW_SECONDS`, `LOGIN_MAX_FAILURES_PER_EMAIL_IP`, `LOGIN_MAX_FAILURES_PER_EMAIL`, `LOGIN_MAX_FAILURES_PER_IP`. Because the counts live in the database, they are shared by all uvicorn workers and survive restarts.
- **Behind a reverse proxy**, run uvicorn with `--proxy-headers --forwarded-allow-ips=<proxy address>`. Otherwise every request appears to come from the proxy, and one IP limit applies to everyone. The app does not read `X-Forwarded-For` itself, because clients can forge it.
- **No account enumeration by timing.** For an unknown email, login still runs one Argon2 check against a dummy hash, so it takes as long as a wrong password for a real account.
- **Re-authentication.** Changing the email (`PATCH /users/me` with a different email) or the password (`POST /users/me/password`) requires `current_password`. A wrong current password returns `403`, not `401`, so the session is not ended. It also counts towards the same failure limits as login.
- **Token revocation.** Every access token carries the user's `token_version` as its `ver` claim. Changing the password increments the version, so all older tokens on every device get `401`, and the response contains a new token. Tokens issued before this feature have no `ver` and count as version 0, so they keep working until the user's first password change.

## Author

**Javlonbek Boboqulov**

- GitHub: [@javlonbek-boboqulov](https://github.com/javlonbek-boboqulov)

---

*UniWork — connecting students with practical opportunities.*
