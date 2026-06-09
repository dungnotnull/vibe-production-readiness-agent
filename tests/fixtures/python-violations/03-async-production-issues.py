"""
VIOLATION: Python production readiness issues
Expected: sync-io-in-async, debug-endpoint, missing-auth
"""

# src/api/routes/admin_routes.py
import time
import sqlite3
from fastapi import APIRouter

router = APIRouter()

# VIOLATION: Debug endpoint exposed in production
@router.get("/debug")
async def debug_info():
    return {
        "env": dict(__import__('os').environ),  # VIOLATION: Exposing env vars
        "memory": __import__('psutil').virtual_memory()._asdict(),
    }

# VIOLATION: Sync I/O in async route handler
@router.get("/reports/{report_id}")
async def get_report(report_id: str):
    # VIOLATION: Synchronous database call in async handler
    conn = sqlite3.connect("reports.db")
    cursor = conn.execute(f"SELECT * FROM reports WHERE id = '{report_id}'")  # Also SQL injection!
    result = cursor.fetchone()
    conn.close()
    return {"report": result}

# VIOLATION: time.sleep() in async handler (blocks event loop)
@router.post("/slow-operation")
async def slow_operation():
    time.sleep(5)  # Blocks the entire event loop
    return {"status": "done"}

# VIOLATION: Admin endpoint without auth guard
@router.delete("/admin/users/{user_id}")
async def delete_user(user_id: str):
    # No authentication check!
    return {"deleted": True}
