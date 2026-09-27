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
    expires_at = datetime.now(UTC) + timedelta(days=30)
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
            # In development mode, accept valid signature even if token timestamp expired
            verify_exp = settings.environment != "development"
            payload = jwt.decode(
                token,
                settings.jwt_secret,
                algorithms=[settings.jwt_algorithm],
                options={"verify_exp": verify_exp},
            )
            subject = payload.get("sub")
            if isinstance(subject, str) and subject:
                return subject
        except jwt.InvalidTokenError as error:
            if settings.allow_demo_user and settings.environment == "development":
                return "b03ffb65-0f82-4b3b-a21c-c36673f023bb"
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED, detail="Недійсний токен"
            ) from error
    if settings.allow_demo_user and settings.environment == "development":
        return "b03ffb65-0f82-4b3b-a21c-c36673f023bb"
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Потрібна авторизація")
