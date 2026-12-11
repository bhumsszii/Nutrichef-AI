"""Phase 2 tables. Suggestions are NOT stored (they are throw-away cards); only the recipe the user
actually opens is persisted. Ingredients are stored as structured JSON (grams + food key) and nutrition is
recomputed from them on every read, so there is a single source of truth."""
from datetime import datetime
from typing import Optional

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, backref, mapped_column, relationship

from app.database.base import Base
from app.models.user import User, utcnow


class Recipe(Base):
    __tablename__ = "recipes"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, default="")
    servings: Mapped[int] = mapped_column(Integer)                 # servings the stored quantities are for
    prep_minutes: Mapped[int] = mapped_column(Integer, default=10)
    cook_minutes: Mapped[int] = mapped_column(Integer, default=20)
    difficulty: Mapped[str] = mapped_column(String(10), default="Easy")
    cuisine: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    diet_type: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    allergies: Mapped[list] = mapped_column(JSON, default=list)
    targets: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    ingredients: Mapped[list] = mapped_column(JSON)
    steps: Mapped[list] = mapped_column(JSON)
    tips: Mapped[list] = mapped_column(JSON, default=list)
    substitutions: Mapped[list] = mapped_column(JSON, default=list)
    source: Mapped[str] = mapped_column(String(16), default="gemini")  # gemini | mock
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    # backref lives here so Phase 1's User model stays untouched; deleting a user removes their recipes
    owner: Mapped[User] = relationship(backref=backref("recipes", cascade="all, delete-orphan"))
    favourites: Mapped[list["FavouriteRecipe"]] = relationship(back_populates="recipe", cascade="all, delete-orphan")


class FavouriteRecipe(Base):
    __tablename__ = "favourite_recipes"
    __table_args__ = (UniqueConstraint("user_id", "recipe_id", name="uq_favourite_user_recipe"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    recipe_id: Mapped[int] = mapped_column(ForeignKey("recipes.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    recipe: Mapped[Recipe] = relationship(back_populates="favourites")
    user: Mapped[User] = relationship(backref=backref("favourite_recipes", cascade="all, delete-orphan"))
