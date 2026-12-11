from fastapi import APIRouter

from app.api import auth, food_log, groceries, health, meal_plans, recipes, users, video

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(recipes.router)
api_router.include_router(food_log.router)
api_router.include_router(meal_plans.router)
api_router.include_router(groceries.router)
api_router.include_router(video.router)
