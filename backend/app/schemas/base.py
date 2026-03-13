"""
基础 Schema 类
"""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class BaseSchema(BaseModel):
    """基础 Schema"""
    model_config = ConfigDict(from_attributes=True)


class BaseResponse(BaseSchema):
    """基础响应"""
    success: bool = True
    message: Optional[str] = None


class PaginationParams(BaseSchema):
    """分页参数"""
    page: int = 1
    page_size: int = 20


class PaginationResponse(BaseSchema):
    """分页响应"""
    total: int
    page: int
    page_size: int
    total_pages: int
