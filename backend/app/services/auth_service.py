from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.security import (
    create_access_token, create_refresh_token, decode_token, hash_password,
    hash_reset_token, new_reset_token, verify_password,
)
from app.config import get_settings
from app.models import NutritionGoal, PasswordResetToken, Subscription, User, UserPreference
from app.nutrition.goals import DEFAULT_TARGETS
from app.utils.email import send_password_reset_email
from app.utils.errors import AppError

_dummy_hash: str | None = None


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _get_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(User.email == _normalize_email(email)))


def issue_tokens(user: User) -> dict:
    return {"access_token": create_access_token(user), "refresh_token": create_refresh_token(user)}


def register(db: Session, email: str, password: str, name: str | None) -> User:
    if _get_by_email(db, email):
        raise AppError(409, "email_taken", "An account with this email already exists.")
    t = DEFAULT_TARGETS
    user = User(
        email=_normalize_email(email),
        password_hash=hash_password(password),
        name=(name or "").strip() or None,
        preferences=UserPreference(),
        goals=NutritionGoal(calories=t.calories, protein_g=t.protein_g, carbs_g=t.carbs_g,
                            fat_g=t.fat_g, fibre_g=t.fibre_g, source="default"),
        subscription=Subscription(plan="free"),
    )
    db.add(user)
    db.commit()
    return user


def authenticate(db: Session, email: str, password: str) -> User:
    global _dummy_hash
    user = _get_by_email(db, email)
    if user is None:
        # Run a hash check anyway so response time doesn't reveal whether the email exists.
        _dummy_hash = _dummy_hash or hash_password("dummy-password-1")
        verify_password(password, _dummy_hash)
        raise AppError(401, "invalid_credentials", "Incorrect email or password.")
    if not verify_password(password, user.password_hash):
        raise AppError(401, "invalid_credentials", "Incorrect email or password.")
    if not user.is_active:
        raise AppError(403, "account_disabled", "This account has been disabled.")
    user.last_login_at = datetime.now(timezone.utc)
    db.commit()
    return user


def refresh(db: Session, refresh_token: str) -> User:
    payload = decode_token(refresh_token, "refresh")
    user = db.get(User, int(payload["sub"]))
    if user is None or not user.is_active or user.token_version != payload.get("tv"):
        raise AppError(401, "invalid_token", "Your session is invalid. Please sign in again.")
    return user


def logout_everywhere(db: Session, user: User) -> None:
    user.token_version += 1
    db.commit()


def request_password_reset(db: Session, email: str) -> None:
    """Always succeeds from the caller's view, so the endpoint can't be used to discover accounts."""
    user = _get_by_email(db, email)
    if user is None or not user.is_active:
        return
    raw, hashed = new_reset_token()
    expires = datetime.now(timezone.utc) + timedelta(minutes=get_settings().reset_token_minutes)
    db.add(PasswordResetToken(user_id=user.id, token_hash=hashed, expires_at=expires))
    db.commit()
    send_password_reset_email(user.email, raw)


def reset_password(db: Session, raw_token: str, new_password: str) -> None:
    rec = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == hash_reset_token(raw_token)))
    invalid = AppError(400, "invalid_reset_token", "This reset code is invalid or has expired.")
    if rec is None or rec.used_at is not None:
        raise invalid
    expires = rec.expires_at if rec.expires_at.tzinfo else rec.expires_at.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc):
        raise invalid
    user = db.get(User, rec.user_id)
    user.password_hash = hash_password(new_password)
    user.token_version += 1  # signs out every existing session
    rec.used_at = datetime.now(timezone.utc)
    db.commit()
