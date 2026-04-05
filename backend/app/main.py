from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.auth import router as auth_router
from app.api.routes.users import router as users_router
from app.api.routes.orgs import router as orgs_router
from app.api.routes.roles import router as roles_router
from app.api.routes.approvals import router as approvals_router
from app.api.routes.platform import router as platform_router
from app.core.config import settings
from app.utils.audit import audit_access_attempt

app = FastAPI(
    title="FinalBoss API",
    version="1.0.0",
)

allow_origins = settings.CORS_ORIGINS
allow_credentials = settings.CORS_ALLOW_CREDENTIALS

# Wildcard origin cannot be used with credentials in browsers.
if "*" in allow_origins and allow_credentials:
    allow_credentials = False

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def access_logging_middleware(request: Request, call_next):
    user_id = None
    auth_header = request.headers.get("authorization")
    if auth_header and auth_header.startswith("Bearer "):
        from app.core.security import verify_token

        token = auth_header[7:]
        payload = verify_token(token, expected_type="access")
        if payload:
            user_id = payload.get("sub")

    response = await call_next(request)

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


app.include_router(auth_router, prefix="/api/v1")
app.include_router(users_router, prefix="/api/v1")
app.include_router(orgs_router, prefix="/api/v1")
app.include_router(roles_router, prefix="/api/v1")
app.include_router(approvals_router, prefix="/api/v1")
app.include_router(platform_router, prefix="/api/v1")


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/ready")
async def ready():
    return {"status": "ready"}
