from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.database.session import get_db
from app.models import User
from app.schemas.user import GoalsOut, GoalsUpdate, MeOut, PreferencesUpdate, UserUpdate
from app.services import user_service

router = APIRouter(prefix="/users/me", tags=["users"])


@router.get("", response_model=MeOut)
def get_me(user: User = Depends(get_current_user)):
    return user_service.build_me(user)


@router.patch("", response_model=MeOut)
def update_me(body: UserUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return user_service.build_me(user_service.update_profile(db, user, body))


@router.delete("", status_code=204)
def delete_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user_service.delete_account(db, user)
    return Response(status_code=204)


@router.patch("/preferences", response_model=MeOut)
def update_preferences(body: PreferencesUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Returns the full profile because saving preferences can change the calculated goals too."""
    return user_service.build_me(user_service.update_preferences(db, user, body))


@router.get("/goals", response_model=GoalsOut)
def get_goals(user: User = Depends(get_current_user)):
    return user.goals


@router.put("/goals", response_model=GoalsOut)
def set_goals(body: GoalsUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return user_service.set_custom_goals(db, user, body)


@router.post("/goals/recalculate", response_model=GoalsOut)
def recalc_goals(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return user_service.reset_goals_to_calculated(db, user)
