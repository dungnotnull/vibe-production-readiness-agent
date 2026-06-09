"""
VIOLATION: Python async issues — missing await, empty except, print statements
Expected: missing-await, empty-catch, console-log-production (Python)
"""

# src/api/routes/user_routes.py
from fastapi import APIRouter, HTTPException
from application.services.user_service import UserService
from infrastructure.database.user_repository import UserRepositoryImpl

router = APIRouter()

# VIOLATION: Presentation layer importing Infrastructure directly
user_repo = UserRepositoryImpl()
user_service = UserService(user_repo)


@router.post("/users")
async def create_user(data: dict):
    try:
        # VIOLATION: Missing await on async call
        user = user_service.create_user(data)
        return {"user": user}
    except Exception:
        # VIOLATION: Empty except block — errors silently swallowed
        pass


@router.get("/users/{user_id}")
async def get_user(user_id: str):
    # VIOLATION: print() in production code
    print(f"Fetching user: {user_id}")

    user = await user_service.get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Not found")
    return user


# VIOLATION: Raw exception exposed to client
@router.delete("/users/{user_id}")
async def delete_user(user_id: str):
    try:
        await user_service.delete_user(user_id)
    except Exception as e:
        # VIOLATION: Exposing raw exception details
        raise HTTPException(status_code=500, detail=str(e))
