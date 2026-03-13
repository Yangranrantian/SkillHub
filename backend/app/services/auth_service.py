"""
认证服务
"""
from sqlalchemy.orm import Session
from app.core.security import verify_password, create_access_token, hash_password
from app.core.exceptions import (
    AuthenticationException,
    AlreadyExistsException,
    NotFoundException,
    PermissionDeniedException,
)
from app.repositories.user_repo import user_repo, org_repo, org_unit_repo, user_org_repo
from app.schemas.auth import LoginRequest, RegisterRequest


class AuthService:
    """认证业务服务"""

    @staticmethod
    def _normalize_projects(request: RegisterRequest) -> list[str]:
        if request.project_names:
            return list(dict.fromkeys([name.strip() for name in request.project_names if name.strip()]))
        return []

    @staticmethod
    def login(db: Session, request: LoginRequest) -> dict:
        user = user_repo.get_by_work_id(db, request.work_id)

        if not user:
            raise AuthenticationException('请检查用户名是否正确')

        if not verify_password(request.password, user.password_hash):
            raise AuthenticationException('密码不正确')

        token = create_access_token(user.work_id, user.role)
        projects = [row.organization_name for row in user_org_repo.get_by_work_id(db, user.work_id) if row.organization_name]

        return {
            'success': True,
            'token': token,
            'user': {
                'work_id': user.work_id,
                'name': user.name,
                'role': user.role,
                'organization_name': user.organization_name or '',
                'projects': projects,
            },
        }

    @staticmethod
    def register(db: Session, request: RegisterRequest) -> dict:
        if user_repo.exists(db, request.work_id):
            raise AlreadyExistsException('用户')

        role = request.role if request.role in ['normal', 'org_admin'] else 'normal'
        requested_org_name = (request.organization_name or '').strip()
        if not requested_org_name:
            raise ValueError('请选择所属组织')
        if not org_unit_repo.exists(db, requested_org_name):
            raise NotFoundException(f'组织 {requested_org_name}')

        projects = []
        normalized_projects = AuthService._normalize_projects(request)
        if role == 'org_admin':
            projects = org_repo.get_names_by_organization_name(db, requested_org_name)
        else:
            if len(normalized_projects) != 1:
                raise ValueError('普通用户必须且只能选择一个项目')
            selected_project = normalized_projects[0]
            project_record = org_repo.get_by_name(db, selected_project)
            if not project_record:
                raise NotFoundException(f'项目 {selected_project}')
            if (project_record.organization_name or '').strip() != requested_org_name:
                raise PermissionDeniedException(f'项目 {selected_project} 不属于组织 {requested_org_name}')
            projects = [selected_project]

        user_data = {
            'work_id': request.work_id,
            'name': request.name,
            'password_hash': hash_password(request.password),
            'role': role,
            'organization_name': requested_org_name or None,
        }
        user_repo.create(db, user_data)

        for project in projects:
            mapping = user_org_repo.get_mapping(db, request.work_id, project)
            if not mapping:
                user_org_repo.create(db, {
                    'work_id': request.work_id,
                    'organization_name': project,
                })

        return {'success': True, 'message': '注册成功'}


auth_service = AuthService()
