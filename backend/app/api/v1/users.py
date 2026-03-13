"""
用户管理路由
"""
from typing import Optional
from fastapi import APIRouter, Depends, Form
from sqlalchemy.orm import Session
from app.models import get_db
from app.core.security import get_current_user, require_role
from app.schemas.base import BaseResponse
from app.schemas.user import (
    UserUpdate, UserListResponse,
    BatchAssignOrgRequest, BatchAssignOrgResponse,
    BatchAddRequest, BatchAddResponse,
    RemoveUserOrgRequest
)
from app.schemas.organization import (
    OrganizationCreate,
    OrganizationResponse,
    OrganizationDelete,
    OrganizationUnitCreate,
    OrganizationUnitDelete,
    OrganizationUnitResponse,
)
from app.services.user_service import user_service
from app.services.organization_service import org_service
from app.core.exceptions import PermissionDeniedException
from app.repositories.user_repo import user_repo

router = APIRouter(prefix="/users", tags=["用户管理"])


@router.get("", response_model=UserListResponse)
async def list_users(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """获取用户列表"""
    users = user_service.get_users(db, current_user)
    return {"users": users}


# 组织管理（放在 users 路由下，需在动态路由前定义以免冲突）
@router.post("/organizations", response_model=OrganizationResponse)
@router.post("/projects", response_model=OrganizationResponse)
async def create_organization(
    request: OrganizationCreate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """创建项目"""
    current_user_detail = user_repo.get_by_work_id(db, current_user["work_id"])
    return org_service.create(
        db,
        request,
        current_user["role"],
        current_user_org_name=getattr(current_user_detail, "organization_name", "") if current_user_detail else "",
    )


@router.delete("/organizations", response_model=OrganizationResponse)
@router.delete("/projects", response_model=OrganizationResponse)
async def delete_organization(
    request: OrganizationDelete,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """删除项目"""
    return org_service.delete(db, request, current_user["role"])


@router.post("/organization-units", response_model=OrganizationUnitResponse)
async def create_organization_unit(
    request: OrganizationUnitCreate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """创建组织实体"""
    return org_service.create_unit(db, request, current_user["role"])


@router.delete("/organization-units", response_model=OrganizationUnitResponse)
async def delete_organization_unit(
    request: OrganizationUnitDelete,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """删除组织实体"""
    return org_service.delete_unit(db, request, current_user["role"])


@router.post("/batch-assign-organization", response_model=BatchAssignOrgResponse)
async def batch_assign_organization(
    request: BatchAssignOrgRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """批量分配组织"""
    return user_service.batch_assign_organization(
        db,
        request,
        current_user["role"],
        current_work_id=current_user["work_id"],
    )


@router.post("/batch-add", response_model=BatchAddResponse)
async def batch_add(
    request: BatchAddRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """批量添加组织/项目"""
    return user_service.batch_add(
        db,
        request,
        current_user["role"],
        current_work_id=current_user["work_id"],
    )


@router.post("/remove-organization", response_model=BaseResponse)
async def remove_organization(
    request: RemoveUserOrgRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """移除用户组织"""
    return user_service.remove_organization(db, request.work_id, request.organization, current_user["role"])


@router.put("/{work_id}", response_model=BaseResponse)
async def update_user(
    work_id: str,
    role: Optional[str] = Form(None),
    organization_name: Optional[str] = Form(None),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """更新用户角色"""
    update_data = UserUpdate(role=role, organization_name=organization_name)
    return user_service.update_user(
        db,
        work_id,
        update_data,
        current_user["role"],
        current_work_id=current_user["work_id"],
    )


@router.delete("/{work_id}", response_model=BaseResponse)
async def delete_user(
    work_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """删除用户"""
    return user_service.delete_user(db, work_id, current_user["role"])
