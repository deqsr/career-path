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
    """Resolve an explicitly supplied identity or fail; only absent headers may use local demo."""
    settings = get_settings()
    authorization = request.headers.get("authorization")
    local_demo = settings.allow_demo_user and settings.environment == "development"
    if authorization is None:
        # Preserve the intentionally local-only legacy missing-header path.
        # It must never be reached when a caller supplied invalid credentials.
        if local_demo:
            return "b03ffb65-0f82-4b3b-a21c-c36673f023bb"
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Потрібна авторизація")

    scheme, separator, token = authorization.partition(" ")
    if not separator or scheme.lower() != "bearer" or not token or token != token.strip():
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Недійсний токен")
    # The explicit local demo sign-in is not an invalid-JWT fallback.
    if local_demo and token == "demo-access-token":
        return "demo-user"
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["exp", "sub"]},
        )
        subject = payload.get("sub")
        if isinstance(subject, str) and subject.strip():
            return subject
    except jwt.InvalidTokenError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Недійсний токен"
        ) from error
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Недійсний токен")
