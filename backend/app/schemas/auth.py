"""
认证相关 Schema
"""
from typing import List, Optional
from pydantic import Field
from app.schemas.base import BaseSchema, BaseResponse


class LoginRequest(BaseSchema):
    """登录请求"""
    work_id: str = Field(..., min_length=1, max_length=50)
    password: str = Field(..., min_length=1)


class LoginResponse(BaseResponse):
    """登录响应"""
    token: Optional[str] = None
    user: Optional[dict] = None


class RegisterRequest(BaseSchema):
    """注册请求"""
    work_id: str = Field(..., min_length=1, max_length=50)
    name: str = Field(..., min_length=1, max_length=100)
    password: str = Field(..., min_length=1)
    role: str = Field(default="normal")
    project_names: List[str] = Field(default_factory=list)
    organization_name: str = Field(default="")


class UserInfo(BaseSchema):
    """用户信息"""
    work_id: str
    name: str
    role: str
    organization_name: str = Field(default="")
    projects: List[str] = Field(default_factory=list)
