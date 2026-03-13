"""
用户与组织仓储
"""
from typing import List, Optional
from sqlalchemy.orm import Session
from app.models.user import User, UserOrganization, Organization, OrganizationUnit
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    """用户仓储操作"""

    def __init__(self):
        super().__init__(User)

    def get_by_work_id(self, db: Session, work_id: str) -> Optional[User]:
        return db.query(User).filter(User.work_id == work_id).first()

    def get_by_work_ids(self, db: Session, work_ids: List[str]) -> List[User]:
        return db.query(User).filter(User.work_id.in_(work_ids)).all()

    def get_by_organization_name(self, db: Session, organization_name: str) -> List[User]:
        return db.query(User).filter(User.organization_name == organization_name).all()

    def get_users_with_orgs(self, db: Session, work_ids: Optional[List[str]] = None) -> List[dict]:
        query = db.query(User)
        if work_ids:
            query = query.filter(User.work_id.in_(work_ids))
        users = query.all()

        all_mappings = db.query(UserOrganization).all()
        project_map = {}
        for item in all_mappings:
            project_map.setdefault(item.work_id, []).append(item.organization_name)

        project_rows = db.query(Organization.name, Organization.organization_name).all()
        project_org_map = {name: org_name for (name, org_name) in project_rows if name}

        result = []
        for user in users:
            projects = list(dict.fromkeys(project_map.get(user.work_id, [])))
            org_names = [project_org_map.get(project) for project in projects if project_org_map.get(project)]
            if user.organization_name:
                org_names.append(user.organization_name)
            organizations = sorted(list(dict.fromkeys(org_names)))
            result.append({
                'work_id': user.work_id,
                'name': user.name,
                'role': user.role,
                'organization_name': user.organization_name,
                'created_at': user.created_at,
                'projects': projects,
                'organizations': organizations,
            })
        return result

    def exists(self, db: Session, work_id: str) -> bool:
        return db.query(User).filter(User.work_id == work_id).first() is not None


class UserOrgRepository(BaseRepository[UserOrganization]):
    """用户-组织关联仓储"""

    def __init__(self):
        super().__init__(UserOrganization)

    def get_by_work_id(self, db: Session, work_id: str) -> List[UserOrganization]:
        return db.query(UserOrganization).filter(UserOrganization.work_id == work_id).all()

    def get_by_work_ids(self, db: Session, work_ids: List[str]) -> List[UserOrganization]:
        return db.query(UserOrganization).filter(UserOrganization.work_id.in_(work_ids)).all()

    def get_by_organization(self, db: Session, organization: str) -> List[UserOrganization]:
        return db.query(UserOrganization).filter(UserOrganization.organization_name == organization).all()

    def get_mapping(self, db: Session, work_id: str, organization: str) -> Optional[UserOrganization]:
        return db.query(UserOrganization).filter(
            UserOrganization.work_id == work_id,
            UserOrganization.organization_name == organization,
        ).first()

    def delete_by_work_id(self, db: Session, work_id: str) -> None:
        db.query(UserOrganization).filter(UserOrganization.work_id == work_id).delete()
        db.commit()

    def replace_work_projects(self, db: Session, work_id: str, project_names: List[str]) -> None:
        db.query(UserOrganization).filter(UserOrganization.work_id == work_id).delete()
        for project_name in project_names:
            db.add(UserOrganization(work_id=work_id, organization_name=project_name))
        db.commit()


class OrganizationRepository(BaseRepository[Organization]):
    """项目仓储操作（历史命名沿用）"""

    def __init__(self):
        super().__init__(Organization)

    def get_by_name(self, db: Session, name: str) -> Optional[Organization]:
        return db.query(Organization).filter(Organization.name == name).first()

    def exists(self, db: Session, name: str) -> bool:
        return self.get_by_name(db, name) is not None

    def get_by_names(self, db: Session, names: List[str]) -> List[Organization]:
        if not names:
            return []
        return db.query(Organization).filter(Organization.name.in_(names)).all()

    def get_all_names(self, db: Session) -> List[str]:
        rows = db.query(Organization.name).all()
        return sorted([name for (name,) in rows if name])

    def get_all_by_organization_name(self, db: Session, organization_name: str) -> List[Organization]:
        return db.query(Organization).filter(Organization.organization_name == organization_name).all()

    def get_names_by_organization_name(self, db: Session, organization_name: str) -> List[str]:
        rows = db.query(Organization.name).filter(Organization.organization_name == organization_name).all()
        return sorted([name for (name,) in rows if name])

    def count_users(self, db: Session, organization: str) -> int:
        return db.query(UserOrganization).filter(UserOrganization.organization_name == organization).count()


class OrganizationUnitRepository(BaseRepository[OrganizationUnit]):
    """组织实体仓储操作"""

    def __init__(self):
        super().__init__(OrganizationUnit)

    def get_by_name(self, db: Session, name: str) -> Optional[OrganizationUnit]:
        return db.query(OrganizationUnit).filter(OrganizationUnit.name == name).first()

    def exists(self, db: Session, name: str) -> bool:
        return self.get_by_name(db, name) is not None

    def get_all_names(self, db: Session) -> List[str]:
        rows = db.query(OrganizationUnit.name).all()
        return sorted([name for (name,) in rows if name])


user_repo = UserRepository()
user_org_repo = UserOrgRepository()
org_repo = OrganizationRepository()
org_unit_repo = OrganizationUnitRepository()
