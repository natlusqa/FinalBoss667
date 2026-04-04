from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.auth import router as auth_router
from app.api.routes.users import router as users_router
from app.api.routes.orgs import router as orgs_router
from app.api.routes.roles import router as roles_router
from app.api.routes.approvals import router as approvals_router
from app.utils.audit import audit_access_attempt

app = FastAPI(
    title="FinalBoss API",
    version="1.0.0",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Access logging middleware
@app.middleware("http")
async def access_logging_middleware(request: Request, call_next):
    # Extract user info from token if available
    user_id = None
    auth_header = request.headers.get("authorization")
    if auth_header and auth_header.startswith("Bearer "):
        from app.core.security import verify_token

        token = auth_header[7:]
        payload = verify_token(token, expected_type="access")
        if payload:
            user_id = payload.get("sub")

    response = await call_next(request)

    # Log access attempts to protected routes
    if request.url.path.startswith("/api/v1/") and request.url.path not in (
        "/api/v1/auth/login",
        "/api/v1/auth/register",
    ):
        audit_access_attempt(
            method=request.method,
            path=request.url.path,
            user_id=user_id,
            ip_address=request.client.host if request.client else None,
            status_code=response.status_code,
        )

    return response


# Register routers
app.include_router(auth_router, prefix="/api/v1")
app.include_router(users_router, prefix="/api/v1")
app.include_router(orgs_router, prefix="/api/v1")
app.include_router(roles_router, prefix="/api/v1")
app.include_router(approvals_router, prefix="/api/v1")


@app.get("/health")
async def health():
    return {"status": "ok"}
