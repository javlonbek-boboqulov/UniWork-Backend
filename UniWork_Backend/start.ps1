$ErrorActionPreference = "Stop"
if (-not (Test-Path ".venv")) {
    py -3 -m venv .venv
}
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
if (-not (Test-Path ".env")) {
    Copy-Item .env.example .env
    Write-Host "Created .env. Edit database credentials before starting the API."
    exit 0
}
alembic upgrade head
if ($LASTEXITCODE -ne 0) {
    Write-Host "Database migration failed. Fix the error above before starting the API."
    exit $LASTEXITCODE
}
uvicorn app.main:app --reload
