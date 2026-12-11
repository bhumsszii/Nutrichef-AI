from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.database.session import get_db
from app.models import User
from app.schemas.auth import (
    AuthResponse, ForgotPasswordRequest, LoginRequest, MessageResponse,
    RefreshRequest, RegisterRequest, ResetPasswordRequest,
)
from app.services import auth_service
from app.services.user_service import build_me
from app.utils.rate_limit import RateLimiter

router = APIRouter(prefix="/auth", tags=["auth"])
_limit = RateLimiter(limit=10, window_seconds=60)


def _auth_response(user: User) -> AuthResponse:
    return AuthResponse(**auth_service.issue_tokens(user), user=build_me(user))


@router.post("/register", response_model=AuthResponse, status_code=201, dependencies=[Depends(_limit)])
def register(body: RegisterRequest, db: Session = Depends(get_db)):
    return _auth_response(auth_service.register(db, body.email, body.password, body.name))


@router.post("/login", response_model=AuthResponse, dependencies=[Depends(_limit)])
def login(body: LoginRequest, db: Session = Depends(get_db)):
    return _auth_response(auth_service.authenticate(db, body.email, body.password))


@router.post("/refresh", response_model=AuthResponse)
def refresh(body: RefreshRequest, db: Session = Depends(get_db)):
    return _auth_response(auth_service.refresh(db, body.refresh_token))


@router.post("/logout", status_code=204)
def logout(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    auth_service.logout_everywhere(db, user)
    return Response(status_code=204)


@router.post("/forgot-password", response_model=MessageResponse, status_code=202, dependencies=[Depends(_limit)])
def forgot_password(body: ForgotPasswordRequest, db: Session = Depends(get_db)):
    auth_service.request_password_reset(db, body.email)
    return MessageResponse(message="If an account exists for that email, a reset code has been sent.")


@router.post("/reset-password", response_model=MessageResponse, dependencies=[Depends(_limit)])
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)):
    auth_service.reset_password(db, body.token, body.new_password)
    return MessageResponse(message="Password updated. You can now sign in.")
