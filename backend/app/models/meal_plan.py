from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import Mapped, backref, mapped_column, relationship

from app.database.base import Base
from app.models.user import User, utcnow


class MealPlan(Base):
    __tablename__ = "meal_plans"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(120))
    duration_days: Mapped[int] = mapped_column(Integer, default=7)
    daily_calorie_target: Mapped[float] = mapped_column(Float, default=2000.0)
    daily_protein_target: Mapped[float] = mapped_column(Float, default=75.0)
    daily_carbs_target: Mapped[float] = mapped_column(Float, default=250.0)
    daily_fat_target: Mapped[float] = mapped_column(Float, default=65.0)
    days: Mapped[list] = mapped_column(JSON)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    owner: Mapped[User] = relationship(backref=backref("meal_plans", cascade="all, delete-orphan"))
