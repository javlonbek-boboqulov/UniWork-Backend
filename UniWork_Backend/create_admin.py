from getpass import getpass

from app.db.session import SessionLocal
from app.models.user import User, UserRole
from app.models.task import Task
from app.models.application import TaskApplication
from app.core.security import hash_password


def create_admin():
    db = SessionLocal()

    try:
        full_name = input("Admin ismi: ").strip()
        email = input("Admin email: ").strip().lower()

        password = getpass("Admin paroli: ")
        confirm_password = getpass("Parolni qayta kiriting: ")

        if not full_name or len(full_name) < 2:
            print("Ism kamida 2 ta belgidan iborat bo'lishi kerak.")
            return

        if password != confirm_password:
            print("Parollar mos kelmadi.")
            return

        if len(password) < 8:
            print("Parol kamida 8 ta belgidan iborat bo'lishi kerak.")
            return

        existing_user = db.query(User).filter(
            User.email == email
        ).first()

        if existing_user:
            print("Bu email allaqachon ro'yxatdan o'tgan.")
            return

        admin = User(
            full_name=full_name,
            email=email,
            password_hash=hash_password(password),
            role=UserRole.admin,
            is_verified=True,
            is_active=True,
        )

        db.add(admin)
        db.commit()

        print("\nAdmin muvaffaqiyatli yaratildi!")
        print(f"Email: {email}")
        print("Parol: xavfsizlik sababli ko'rsatilmaydi.")

    except Exception as error:
        db.rollback()
        print("Xatolik:", error)

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
