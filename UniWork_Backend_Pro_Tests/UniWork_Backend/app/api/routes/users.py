from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import UserPublic

router = APIRouter()


@router.get("/me", response_model=UserPublic)
def read_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.patch("/me", response_model=UserPublic)
def update_me(
    bio: str | None = None,
    skills: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if bio is not None:
        current_user.bio = bio.strip() or None
    if skills is not None:
        current_user.skills = skills.strip() or None
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return current_user
