from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.stats import PublicStats
from app.services.stats import public_stats


router = APIRouter()


@router.get("/public", response_model=PublicStats)
def read_public_stats(db: Session = Depends(get_db)):
    """Platform totals for the landing page. No authentication."""
    return public_stats(db)
