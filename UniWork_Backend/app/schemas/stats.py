from pydantic import BaseModel


class PublicStats(BaseModel):
    """Platform totals for the landing page. Counts only, no personal data."""

    open_tasks: int
    companies: int
    students: int
    completed_tasks: int
