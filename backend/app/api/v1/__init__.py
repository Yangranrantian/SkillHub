"""
API V1 路由聚合
"""
from fastapi import APIRouter
from app.api.v1 import auth, evolution, openclaw, skills, users

router = APIRouter()  # API 路径为 /api/xxx  # 移除 /v1 前缀，使用 /api 作为前缀

router.include_router(auth.router)
router.include_router(users.router)
router.include_router(skills.router)
router.include_router(evolution.router)
router.include_router(openclaw.router)
