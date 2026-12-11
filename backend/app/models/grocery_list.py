from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import Mapped, backref, mapped_column, relationship

from app.database.base import Base
from app.models.user import User, utcnow


class GroceryList(Base):
    __tablename__ = "grocery_lists"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    meal_plan_id: Mapped[Optional[int]] = mapped_column(ForeignKey("meal_plans.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(120), default="Weekly Grocery List")
    items: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    owner: Mapped[User] = relationship(backref=backref("grocery_lists", cascade="all, delete-orphan"))
