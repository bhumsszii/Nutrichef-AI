"""Phase 3 table: food_logs.
Allows users to log meals with date, meal_type, food description, servings, and computed macros.
"""
from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, backref, mapped_column, relationship

from app.database.base import Base
from app.models.user import User, utcnow


class FoodLog(Base):
    __tablename__ = "food_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    logged_date: Mapped[str] = mapped_column(String(10), index=True)  # YYYY-MM-DD
    meal_type: Mapped[str] = mapped_column(String(16), index=True)   # breakfast | lunch | dinner | snack
    food_name: Mapped[str] = mapped_column(String(120))
    food_key: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    servings: Mapped[float] = mapped_column(Float, default=1.0)
    quantity: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    unit: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    grams: Mapped[float] = mapped_column(Float, default=0.0)

    # Macronutrient breakdown
    calories: Mapped[float] = mapped_column(Float, default=0.0)
    protein_g: Mapped[float] = mapped_column(Float, default=0.0)
    carbs_g: Mapped[float] = mapped_column(Float, default=0.0)
    fat_g: Mapped[float] = mapped_column(Float, default=0.0)
    fibre_g: Mapped[float] = mapped_column(Float, default=0.0)

    is_estimated: Mapped[bool] = mapped_column(Boolean, default=True)
    confidence: Mapped[str] = mapped_column(String(16), default="good")  # good | fair | low | ai_estimate
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    # Backref cascades so deleting a user cleanly deletes their logs
    user: Mapped[User] = relationship(backref=backref("food_logs", cascade="all, delete-orphan"))
