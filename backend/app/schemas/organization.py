"""
组织相关 Schema
"""
from typing import List
from pydantic import Field
from app.schemas.base import BaseSchema, BaseResponse


class OrganizationBase(BaseSchema):
    """组织基础信息"""
    name: str = Field(..., min_length=1, max_length=100)


class OrganizationCreate(BaseSchema):
    """创建项目"""
    organization: str = Field(..., min_length=1, max_length=100)
    organization_name: str = Field(default="", max_length=100)


class OrganizationDelete(BaseSchema):
    """删除项目"""
    organization: str
    confirmation_text: str


class OrganizationResponse(BaseResponse):
    """项目响应"""
    organization: str
    organization_name: str = Field(default="")


class OrganizationListResponse(BaseResponse):
    """项目列表响应"""
    organizations: List[str]


class OrganizationUnitCreate(BaseSchema):
    """创建组织实体"""
    organization_name: str = Field(..., min_length=1, max_length=100)


class OrganizationUnitDelete(BaseSchema):
    """删除组织实体"""
    organization_name: str
    confirmation_text: str


class OrganizationUnitResponse(BaseResponse):
    """组织实体响应"""
    organization_name: str


class OrganizationUnitListResponse(BaseResponse):
    """组织实体列表响应"""
    organization_units: List[str]
