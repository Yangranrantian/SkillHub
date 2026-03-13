"""
用户相关 Schema
"""
from datetime import datetime
from typing import List, Optional
from pydantic import Field
from app.schemas.base import BaseSchema, BaseResponse


class UserBase(BaseSchema):
    """用户基础信息"""
    work_id: str = Field(..., min_length=1, max_length=50)
    name: str = Field(..., min_length=1, max_length=100)
    role: str = Field(default="normal")


class UserCreate(UserBase):
    """创建用户"""
    password: str = Field(..., min_length=1)
    project_names: List[str] = Field(default_factory=list)
    organization_name: Optional[str] = None


class UserUpdate(BaseSchema):
    """更新用户"""
    name: Optional[str] = Field(default=None, max_length=100)
    role: Optional[str] = None
    password: Optional[str] = None
    organization_name: Optional[str] = None


class UserInfo(UserBase):
    """用户信息"""
    organization_name: Optional[str] = None
    projects: List[str] = Field(default_factory=list)


class UserResponse(UserBase):
    """用户响应"""
    organization_name: Optional[str] = None
    created_at: Optional[datetime] = None
    projects: List[str] = Field(default_factory=list)
    organizations: List[str] = Field(default_factory=list)


class UserListResponse(BaseResponse):
    """用户列表响应"""
    users: List[UserResponse]


class BatchAssignOrgRequest(BaseSchema):
    """批量分配组织请求"""
    work_ids: List[str]
    organization: str


class BatchAssignOrgResponse(BaseResponse):
    """批量分配组织响应"""
    assigned_count: int = 0
    organization: str


class BatchAddRequest(BaseSchema):
    """批量添加组织/项目请求"""
    work_ids: List[str]
    organization_names: List[str] = Field(default_factory=list)
    project_names: List[str] = Field(default_factory=list)


class BatchAddResponse(BaseResponse):
    """批量添加组织/项目响应"""
    assigned_count: int = 0
    organization_count: int = 0
    project_count: int = 0


class RemoveUserOrgRequest(BaseSchema):
    """移除用户组织请求"""
    work_id: str
    organization: str
