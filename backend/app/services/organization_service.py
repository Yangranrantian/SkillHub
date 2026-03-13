"""
组织服务
"""
from sqlalchemy.orm import Session
from app.core.exceptions import NotFoundException, AlreadyExistsException, PermissionDeniedException
from app.repositories.user_repo import org_repo, org_unit_repo, user_repo
from app.schemas.organization import (
    OrganizationCreate,
    OrganizationDelete,
    OrganizationUnitCreate,
    OrganizationUnitDelete,
)


class OrganizationService:
    """组织管理业务服务"""

    @staticmethod
    def get_all(db: Session, organization_name: str = '') -> list:
        org_name = (organization_name or '').strip()
        if org_name:
            return org_repo.get_names_by_organization_name(db, org_name)
        return org_repo.get_all_names(db)

    @staticmethod
    def get_all_units(db: Session) -> list:
        return org_unit_repo.get_all_names(db)

    @staticmethod
    def create(
        db: Session,
        request: OrganizationCreate,
        current_role: str,
        current_user_org_name: str = '',
    ) -> dict:
        if current_role not in {'super_admin', 'org_admin'}:
            raise PermissionDeniedException('仅超级管理员和组织管理员可执行该操作')

        project_name = (request.organization or '').strip()
        if not project_name:
            raise ValueError('项目名称不能为空')

        if org_repo.exists(db, project_name):
            raise AlreadyExistsException('项目')

        target_org_name = (request.organization_name or '').strip()
        if current_role == 'org_admin':
            admin_org = (current_user_org_name or '').strip()
            if not admin_org:
                raise PermissionDeniedException('组织管理员未绑定所属组织，无法创建项目')
            if target_org_name and target_org_name != admin_org:
                raise PermissionDeniedException('组织管理员仅可在所属组织下创建项目')
            target_org_name = admin_org
        elif not target_org_name:
            raise ValueError('请选择所属组织')

        if not org_unit_repo.exists(db, target_org_name):
            raise NotFoundException('组织')

        org_repo.create(db, {'name': project_name, 'organization_name': target_org_name})
        return {
            'success': True,
            'message': '项目创建成功',
            'organization': project_name,
            'organization_name': target_org_name,
        }

    @staticmethod
    def delete(db: Session, request: OrganizationDelete, current_role: str) -> dict:
        if current_role != 'super_admin':
            raise PermissionDeniedException('仅超级管理员可执行该操作')

        project_name = (request.organization or '').strip()
        if not project_name:
            raise ValueError('项目名称不能为空')

        if request.confirmation_text != '确认删除':
            raise ValueError('请输入“确认删除”以继续')

        if not org_repo.exists(db, project_name):
            raise NotFoundException('项目')

        count = org_repo.count_users(db, project_name)
        if count > 0:
            raise PermissionDeniedException(f'项目下仍有 {count} 名用户，无法删除，请先移除成员')

        project = org_repo.get_by_name(db, project_name)
        org_repo.delete(db, project.id)
        return {'success': True, 'message': '项目删除成功', 'organization': project_name, 'organization_name': project.organization_name or ''}

    @staticmethod
    def create_unit(db: Session, request: OrganizationUnitCreate, current_role: str) -> dict:
        if current_role != 'super_admin':
            raise PermissionDeniedException('仅超级管理员可执行该操作')

        organization_name = (request.organization_name or '').strip()
        if not organization_name:
            raise ValueError('组织名称不能为空')

        if org_unit_repo.exists(db, organization_name):
            raise AlreadyExistsException('组织')

        org_unit_repo.create(db, {'name': organization_name})
        return {'success': True, 'message': '组织创建成功', 'organization_name': organization_name}

    @staticmethod
    def delete_unit(db: Session, request: OrganizationUnitDelete, current_role: str) -> dict:
        if current_role != 'super_admin':
            raise PermissionDeniedException('仅超级管理员可执行该操作')

        organization_name = (request.organization_name or '').strip()
        if not organization_name:
            raise ValueError('组织名称不能为空')
        if request.confirmation_text != '确认删除':
            raise ValueError('请输入“确认删除”以继续')
        if not org_unit_repo.exists(db, organization_name):
            raise NotFoundException('组织')

        project_count = len(org_repo.get_all_by_organization_name(db, organization_name))
        if project_count > 0:
            raise PermissionDeniedException(f'组织下仍有 {project_count} 个项目，无法删除，请先删除项目')

        user_count = len(user_repo.get_by_organization_name(db, organization_name))
        if user_count > 0:
            raise PermissionDeniedException(f'组织下仍有 {user_count} 名用户，无法删除，请先迁移或删除用户')

        org_unit = org_unit_repo.get_by_name(db, organization_name)
        org_unit_repo.delete(db, org_unit.id)
        return {'success': True, 'message': '组织删除成功', 'organization_name': organization_name}


org_service = OrganizationService()
