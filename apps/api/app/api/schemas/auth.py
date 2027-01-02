from pydantic import BaseModel, Field


class RegisterInput(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=12, max_length=128)


class LoginInput(RegisterInput):
    pass


class TokenOutput(BaseModel):
    access_token: str
    token_type: str = "bearer"


class AuthIdentityOutput(BaseModel):
    user_id: str
