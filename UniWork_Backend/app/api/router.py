from fastapi import APIRouter
from app.api.routes import auth, users, tasks, applications

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(users.router, prefix="/users", tags=["Users"])
api_router.include_router(tasks.router, prefix="/tasks", tags=["Tasks"])
api_router.include_router(applications.router, prefix="/applications", tags=["Applications"])
