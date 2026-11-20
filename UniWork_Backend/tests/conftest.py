"""Configure an isolated SQLite database before importing the application."""
import os
from pathlib import Path

# Set these before app.main is imported, so integration tests never touch MySQL.
os.environ["DATABASE_URL"] = "sqlite:///./uniwork_test.db"
os.environ["SECRET_KEY"] = "test-only-secret-key-not-for-production"
os.environ["ACCESS_TOKEN_EXPIRE_MINUTES"] = "10"

# Reset the disposable test database for each pytest process.
test_db = Path("uniwork_test.db")
if test_db.exists():
    test_db.unlink()
