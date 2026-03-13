"""
用户服务
"""
from typing import List
from sqlalchemy.orm import Session
from app.core.security import hash_password
from app.core.exceptions import NotFoundException, PermissionDeniedException
from app.repositories.user_repo import user_repo, user_org_repo, org_repo, org_unit_repo
from app.schemas.user import UserUpdate, BatchAssignOrgRequest, BatchAddRequest


class UserService:
    """用户管理业务服务"""

    @staticmethod
    def _normalize_work_ids(work_ids: List[str]) -> List[str]:
        return list(dict.fromkeys([work_id.strip() for work_id in (work_ids or []) if work_id and work_id.strip()]))

    @staticmethod
    def _normalize_names(values: List[str]) -> List[str]:
        return list(dict.fromkeys([value.strip() for value in (values or []) if value and value.strip()]))

    @staticmethod
    def get_users(db: Session, current_user: dict) -> List[dict]:
        role = current_user.get('role')

        if role == 'super_admin':
            return user_repo.get_users_with_orgs(db)
        if role == 'org_admin':
            current = user_repo.get_by_work_id(db, current_user['work_id'])
            if not current or not current.organization_name:
                return []
            org_users = user_repo.get_by_organization_name(db, current.organization_name)
            work_ids = [item.work_id for item in org_users]
            return user_repo.get_users_with_orgs(db, work_ids)

        raise PermissionDeniedException()

    @staticmethod
    def update_user(
        db: Session,
        work_id: str,
        update_data: UserUpdate,
        current_role: str,
        current_work_id: str = '',
    ) -> dict:
        if current_role not in ['super_admin', 'org_admin']:
            raise PermissionDeniedException()

        user = user_repo.get_by_work_id(db, work_id)
        if not user:
            raise NotFoundException('用户')

        if user.role == 'super_admin':
            raise PermissionDeniedException('超级管理员账号不允许修改')

        if current_role == 'org_admin':
            admin_user = user_repo.get_by_work_id(db, current_work_id)
            admin_org_name = (admin_user.organization_name if admin_user else '') or ''
            if not admin_org_name:
                raise PermissionDeniedException('组织管理员未绑定所属组织，无法修改用户')
            if user.organization_name != admin_org_name:
                raise PermissionDeniedException('组织管理员仅可修改所属组织内用户')

        update_dict = update_data.model_dump(exclude_unset=True)
        if 'password' in update_dict and update_dict['password']:
            update_dict['password_hash'] = hash_password(update_dict.pop('password'))

        if current_role != 'super_admin' and 'role' in update_dict:
            update_dict.pop('role', None)

        requested_org_name = (update_dict.get('organization_name') or '').strip()
        if requested_org_name:
            if not org_unit_repo.exists(db, requested_org_name):
                raise NotFoundException('组织')
            if current_role == 'org_admin':
                admin_user = user_repo.get_by_work_id(db, current_work_id)
                admin_org_name = (admin_user.organization_name if admin_user else '') or ''
                if requested_org_name != admin_org_name:
                    raise PermissionDeniedException('组织管理员仅可设置为所属组织')
            update_dict['organization_name'] = requested_org_name
            project_names = org_repo.get_names_by_organization_name(db, requested_org_name)
            user_org_repo.replace_work_projects(db, work_id, project_names)
        elif 'organization_name' in update_dict:
            update_dict['organization_name'] = None

        user_repo.update(db, user, update_dict)
        return {'success': True, 'message': '用户更新成功'}

    @staticmethod
    def delete_user(db: Session, work_id: str, current_role: str) -> dict:
        if current_role != 'super_admin':
            raise PermissionDeniedException()

        user = user_repo.get_by_work_id(db, work_id)
        if not user:
            raise NotFoundException('用户')

        if user.role == 'super_admin':
            raise PermissionDeniedException('超级管理员账号不允许删除')

        user_org_repo.delete_by_work_id(db, work_id)
        db.delete(user)
        db.commit()
        return {'success': True, 'message': '用户删除成功'}

    @staticmethod
    def batch_assign_organization(
        db: Session,
        request: BatchAssignOrgRequest,
        current_role: str,
        current_work_id: str = '',
    ) -> dict:
        if current_role not in ['super_admin', 'org_admin']:
            raise PermissionDeniedException()

        organization = (request.organization or '').strip()
        if not organization:
            raise ValueError('项目名称不能为空')

        project = org_repo.get_by_name(db, organization)
        if not project:
            if current_role == 'super_admin':
                org_repo.create(db, {'name': organization, 'organization_name': None})
                project = org_repo.get_by_name(db, organization)
            else:
                raise NotFoundException('项目')

        normalized_work_ids = UserService._normalize_work_ids(request.work_ids)
        if not normalized_work_ids:
            raise ValueError('请至少选择一个用户')

        admin_org_name = ''
        if current_role == 'org_admin':
            admin_user = user_repo.get_by_work_id(db, current_work_id)
            admin_org_name = (admin_user.organization_name if admin_user else '') or ''
            if not admin_org_name:
                raise PermissionDeniedException('组织管理员未绑定所属组织，无法分配项目')
            if project.organization_name != admin_org_name:
                raise PermissionDeniedException('组织管理员仅可分配所属组织下的项目')

        existing_users = user_repo.get_by_work_ids(db, normalized_work_ids)
        existing_work_ids = {user.work_id for user in existing_users}
        missing = [work_id for work_id in normalized_work_ids if work_id not in existing_work_ids]
        if missing:
            raise NotFoundException(f"用户 {', '.join(missing)}")

        if project and project.organization_name:
            for user in existing_users:
                if not user.organization_name:
                    user_repo.update(db, user, {'organization_name': project.organization_name})
            cross_org_users = [
                user.work_id
                for user in existing_users
                if user.organization_name and user.organization_name != project.organization_name
            ]
            if cross_org_users:
                raise PermissionDeniedException(
                    f"用户 {', '.join(cross_org_users)} 不属于组织「{project.organization_name}」，无法添加到该项目"
                )

        existing_mappings = user_org_repo.get_by_organization(db, organization)
        already_assigned = {mapping.work_id for mapping in existing_mappings}

        added_count = 0
        for work_id in normalized_work_ids:
            if work_id not in already_assigned:
                user_org_repo.create(db, {
                    'work_id': work_id,
                    'organization_name': organization,
                })
                added_count += 1

        skipped = len(normalized_work_ids) - added_count
        message = f'成功将 {added_count} 个用户添加到项目「{organization}」'
        if skipped > 0:
            message += f'，{skipped} 个用户已在该项目中'

        return {
            'success': True,
            'message': message,
            'assigned_count': added_count,
            'organization': organization,
        }

    @staticmethod
    def batch_add(
        db: Session,
        request: BatchAddRequest,
        current_role: str,
        current_work_id: str = '',
    ) -> dict:
        if current_role not in ['super_admin', 'org_admin']:
            raise PermissionDeniedException()

        work_ids = UserService._normalize_work_ids(request.work_ids)
        organization_names = UserService._normalize_names(request.organization_names)
        project_names = UserService._normalize_names(request.project_names)
        if not work_ids:
            raise ValueError('请至少选择一个用户')
        if not organization_names and not project_names:
            raise ValueError('请至少选择一个组织或项目')

        users = user_repo.get_by_work_ids(db, work_ids)
        existing_work_ids = {user.work_id for user in users}
        missing = [work_id for work_id in work_ids if work_id not in existing_work_ids]
        if missing:
            raise NotFoundException(f"用户 {', '.join(missing)}")
        if any(user.role == 'super_admin' for user in users):
            raise PermissionDeniedException('超级管理员账号不允许参与批量添加')

        admin_org_name = ''
        if current_role == 'org_admin':
            admin_user = user_repo.get_by_work_id(db, current_work_id)
            admin_org_name = (admin_user.organization_name if admin_user else '') or ''
            if not admin_org_name:
                raise PermissionDeniedException('组织管理员未绑定所属组织，无法批量添加')
            if organization_names and any(org_name != admin_org_name for org_name in organization_names):
                raise PermissionDeniedException('组织管理员仅可选择所属组织')
            if not organization_names:
                organization_names = [admin_org_name]

        for org_name in organization_names:
            if not org_unit_repo.exists(db, org_name):
                raise NotFoundException(f'组织 {org_name}')

        all_project_names = list(project_names)
        for org_name in organization_names:
            for project_name in org_repo.get_names_by_organization_name(db, org_name):
                if project_name not in all_project_names:
                    all_project_names.append(project_name)

        project_rows = org_repo.get_by_names(db, all_project_names)
        project_map = {item.name: item for item in project_rows}
        missing_projects = [name for name in all_project_names if name not in project_map]
        if missing_projects:
            raise NotFoundException(f"项目 {', '.join(missing_projects)}")

        if current_role == 'org_admin':
            invalid_projects = [
                item.name
                for item in project_rows
                if (item.organization_name or '') != admin_org_name
            ]
            if invalid_projects:
                raise PermissionDeniedException(
                    f"组织管理员仅可添加所属组织项目，以下项目不允许：{', '.join(invalid_projects)}"
                )

        if organization_names:
            primary_org_name = organization_names[0]
        else:
            related_org_names = [item.organization_name for item in project_rows if item.organization_name]
            primary_org_name = related_org_names[0] if related_org_names else ''

        for user in users:
            if primary_org_name and user.organization_name != primary_org_name:
                user_repo.update(db, user, {'organization_name': primary_org_name})

        existing_mappings = user_org_repo.get_by_work_ids(db, work_ids)
        mapping_key_set = {(item.work_id, item.organization_name) for item in existing_mappings}

        added_count = 0
        for work_id in work_ids:
            for project_name in all_project_names:
                key = (work_id, project_name)
                if key in mapping_key_set:
                    continue
                user_org_repo.create(db, {'work_id': work_id, 'organization_name': project_name})
                mapping_key_set.add(key)
                added_count += 1

        return {
            'success': True,
            'message': f'批量添加完成，新增 {added_count} 条用户-项目关系',
            'assigned_count': added_count,
            'organization_count': len(organization_names),
            'project_count': len(all_project_names),
        }

    @staticmethod
    def remove_organization(db: Session, work_id: str, organization: str, current_role: str) -> dict:
        if current_role not in ['super_admin', 'org_admin']:
            raise PermissionDeniedException()

        mapping = user_org_repo.get_mapping(db, work_id, organization)
        if not mapping:
            raise NotFoundException('用户项目映射')

        db.delete(mapping)
        db.commit()
        return {'success': True, 'message': f'已将用户 {work_id} 从项目「{organization}」移除'}


user_service = UserService()
