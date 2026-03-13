"""
认证相关路由
"""
from typing import Optional
from fastapi import APIRouter, Depends, Form, HTTPException
from sqlalchemy.orm import Session
from app.models import get_db
from app.core.security import get_current_user
from app.schemas.auth import LoginRequest, LoginResponse, RegisterRequest
from app.schemas.base import BaseResponse
from app.schemas.user import UserInfo, UserListResponse, UserUpdate
from app.schemas.organization import OrganizationListResponse, OrganizationUnitListResponse
from app.services.auth_service import auth_service
from app.services.organization_service import org_service
from app.services.user_service import user_service
from app.repositories.user_repo import user_repo, user_org_repo

router = APIRouter(prefix='/auth', tags=['认证'])


@router.post('/login', response_model=LoginResponse)
async def login(request: LoginRequest, db: Session = Depends(get_db)):
    return auth_service.login(db, request)


@router.post('/register', response_model=BaseResponse)
async def register(request: RegisterRequest, db: Session = Depends(get_db)):
    return auth_service.register(db, request)


@router.get('/users', response_model=UserListResponse)
async def get_users(current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    users = user_service.get_users(db, current_user)
    return {'users': users}


@router.put('/users/{work_id}', response_model=BaseResponse)
async def update_user(
    work_id: str,
    role: Optional[str] = Form(None),
    organization_name: Optional[str] = Form(None),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    update_data = UserUpdate(role=role, organization_name=organization_name)
    return user_service.update_user(
        db,
        work_id,
        update_data,
        current_user['role'],
        current_work_id=current_user['work_id'],
    )


@router.delete('/users/{work_id}', response_model=BaseResponse)
async def delete_user(
    work_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return user_service.delete_user(db, work_id, current_user['role'])


@router.get('/organizations', response_model=OrganizationListResponse)
@router.get('/projects', response_model=OrganizationListResponse)
async def get_projects(
    organization_name: str = '',
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    del current_user
    projects = org_service.get_all(db, organization_name=organization_name)
    return {'organizations': projects}


@router.get('/public/organizations', response_model=OrganizationListResponse)
@router.get('/public/projects', response_model=OrganizationListResponse)
async def get_public_projects(organization_name: str = '', db: Session = Depends(get_db)):
    projects = org_service.get_all(db, organization_name=organization_name)
    return {'organizations': projects}


@router.get('/organization-units', response_model=OrganizationUnitListResponse)
async def get_organization_units(current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    del current_user
    return {'organization_units': org_service.get_all_units(db)}


@router.get('/public/organization-units', response_model=OrganizationUnitListResponse)
async def get_public_organization_units(db: Session = Depends(get_db)):
    return {'organization_units': org_service.get_all_units(db)}


@router.get('/me', response_model=UserInfo)
async def get_current_user_info(current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    user = user_repo.get_by_work_id(db, current_user['work_id'])
    if not user:
        raise HTTPException(status_code=404, detail='用户不存在')

    projects = [row.organization_name for row in user_org_repo.get_by_work_id(db, user.work_id) if row.organization_name]
    return {
        'work_id': user.work_id,
        'name': user.name,
        'role': user.role,
        'organization_name': user.organization_name or '',
        'projects': projects,
    }
