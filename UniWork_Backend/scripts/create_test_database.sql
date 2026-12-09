-- Database and user for the MySQL integration tests (pytest -m mysql).
-- Run as a MySQL administrator. The user can only touch uniwork_test, so a
-- misconfigured test can never reach uniwork_db.
-- Use the same password as in TEST_MYSQL_URL in .env.

CREATE DATABASE IF NOT EXISTS uniwork_test
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'uniwork_test_user'@'localhost' IDENTIFIED BY 'CHANGE_THIS_PASSWORD';
-- In a database-level GRANT, "_" (like "%") is a wildcard: a plain
-- uniwork_test.* would also match e.g. uniworkXtest. `uniwork\_test` names
-- exactly this database. SHOW GRANTS prints it with the backslash.
GRANT ALL PRIVILEGES ON `uniwork\_test`.* TO 'uniwork_test_user'@'localhost';
FLUSH PRIVILEGES;
