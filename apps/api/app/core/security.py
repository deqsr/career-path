from datetime import UTC, datetime, timedelta

import jwt
from fastapi import HTTPException, Request, status
from pwdlib import PasswordHash

from app.core.config import get_settings

password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, password_hash_value: str) -> bool:
    return password_hash.verify(password, password_hash_value)


def create_access_token(user_id: str) -> str:
    settings = get_settings()
    expires_at = datetime.now(UTC) + timedelta(hours=8)
    return jwt.encode(
        {"sub": user_id, "exp": expires_at}, settings.jwt_secret, settings.jwt_algorithm
    )


async def current_user_id(request: Request) -> str:
    """Return a JWT subject, with a clearly bounded local-only demo fallback."""
    settings = get_settings()
    authorization = request.headers.get("authorization")
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1]
        if settings.allow_demo_user and settings.environment == "development" and token == "demo-access-token":
            return "demo-user"
        try:
            payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
            subject = payload.get("sub")
            if isinstance(subject, str) and subject:
                return subject
        except jwt.InvalidTokenError as error:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED, detail="Недійсний токен"
            ) from error
    if settings.allow_demo_user and settings.environment == "development":
        return "demo-user"
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Потрібна авторизація")
