
from getpass import getpass

from app.db.session import SessionLocal
from app.models.user import User, UserRole
from app.models.task import Task
from app.models.application import TaskApplication
from app.core.security import hash_password


db = SessionLocal()

try:
    old_email = input("Hozirgi admin email: ").strip().lower()
    new_email = input("Yangi admin email: ").strip().lower()

    admin = db.query(User).filter(
        User.email == old_email,
        User.role == UserRole.admin,
    ).first()

    if not admin:
        print("Admin akkaunt topilmadi.")
        raise SystemExit

    existing = db.query(User).filter(
        User.email == new_email,
        User.id != admin.id,
    ).first()

    if existing:
        print("Bu email boshqa akkauntda ishlatilmoqda.")
        raise SystemExit

    password = getpass("Yangi admin paroli: ")
    confirm = getpass("Yangi parolni qayta kiriting: ")

    if len(password) < 8 or password != confirm:
        print("Parol noto'g'ri yoki parollar mos emas.")
        raise SystemExit

    admin.email = new_email
    admin.password_hash = hash_password(password)

    db.commit()

    print("Admin email va paroli muvaffaqiyatli yangilandi!")

except Exception as error:
    db.rollback()
    print("Xatolik:", error)

finally:
    db.close()
