import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import AuthIdentityOutput, LoginInput, RegisterInput, TokenOutput
from app.core.config import get_settings
from app.core.rate_limit import enforce_rate_limit
from app.core.security import create_access_token, hash_password, verify_password
from app.db.models import User
from app.db.session import get_session

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenOutput, status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterInput, session: AsyncSession = Depends(get_session)
) -> TokenOutput:
    normalized_email = payload.email.lower().strip()
    enforce_rate_limit(f"register:{normalized_email}", maximum=3, window_seconds=3600)
    if await session.scalar(select(User).where(User.email == normalized_email)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Користувач вже існує")
    user = User(email=normalized_email, password_hash=hash_password(payload.password))
    session.add(user)
    await session.commit()
    return TokenOutput(access_token=create_access_token(user.id))


@router.post("/login", response_model=TokenOutput)
async def login(payload: LoginInput, session: AsyncSession = Depends(get_session)) -> TokenOutput:
    normalized_email = payload.email.lower().strip()
    enforce_rate_limit(f"login:{normalized_email}", maximum=5, window_seconds=600)
    user = await session.scalar(select(User).where(User.email == normalized_email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Невірний email або пароль"
        )
    return TokenOutput(access_token=create_access_token(user.id))


def require_development_demo() -> None:
    settings = get_settings()
    if settings.environment != "development" or not settings.allow_demo_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")


@router.post("/demo", response_model=TokenOutput)
async def demo_login() -> TokenOutput:
    require_development_demo()
    return TokenOutput(access_token="demo-access-token")


@router.post("/restore-dev-session", response_model=TokenOutput)
async def restore_dev_session(session: AsyncSession = Depends(get_session)) -> TokenOutput:
    require_development_demo()
    settings = get_settings()
    user = None
    if settings.dev_session_email:
        normalized = settings.dev_session_email.lower().strip()
        user = await session.scalar(select(User).where(User.email == normalized))
    if not user:
        user = await session.scalar(select(User).order_by(User.created_at.asc()))
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Користувача не знайдено")
    return TokenOutput(access_token=create_access_token(user.id))




@router.get("/me", response_model=AuthIdentityOutput)
async def read_auth_identity(
    request: Request, response: Response, session: AsyncSession = Depends(get_session)
) -> AuthIdentityOutput:
    """Return only the stable ID of a verified, existing JWT account.

    Unlike the development learning routes, there is no demo or anonymous
    fallback here. Draft ownership must never be inferred from a fallback user.
    """
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Потрібна авторизація")
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "exp"]},
        )
    except jwt.InvalidTokenError as error:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Недійсний токен") from error
    subject = payload.get("sub")
    if not isinstance(subject, str) or not subject or len(subject) > 36:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Недійсний токен")
    user_id = await session.scalar(select(User.id).where(User.id == subject))
    if user_id != subject:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Недійсний токен")
    response.headers["Cache-Control"] = "no-store"
    return AuthIdentityOutput(user_id=user_id)
