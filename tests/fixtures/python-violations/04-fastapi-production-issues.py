"""
VIOLATION: FastAPI production issues
Expected: fastapi-docs-enabled-production, raw-exception-fastapi
"""

# src/api/main.py
from fastapi import FastAPI

# VIOLATION: FastAPI docs enabled in production config
app = FastAPI(
    title="Production API",
    docs_url="/docs",       # Should be None in production
    redoc_url="/redoc",    # Should be None in production
    openapi_url="/openapi.json",  # Should be None in production
)


@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    # VIOLATION: Raw exception details exposed to client
    return {"detail": str(exc), "type": type(exc).__name__, "stack": str(exc.__traceback__)}


# VIOLATION: No middleware for CORS configuration
# Should have: app.add_middleware(CORSMiddleware, allow_origins=[...])


# VIOLATION: No lifespan handler for graceful startup/shutdown
# Should have: @app.on_event("startup") and @app.on_event("shutdown")
