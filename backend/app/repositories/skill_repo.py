"""
Skill 数据仓库
"""
from typing import List, Optional
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session
from app.models.skill import Skill
from app.repositories.base import BaseRepository


class SkillRepository(BaseRepository[Skill]):
    """Skill 仓储操作"""

    def __init__(self):
        super().__init__(Skill)

    def get_by_title(self, db: Session, title: str) -> Optional[Skill]:
        return db.query(Skill).filter(Skill.title == title).first()

    def exists_by_title(self, db: Session, title: str) -> bool:
        return self.get_by_title(db, title) is not None

    def search(
        self,
        db: Session,
        ownership: Optional[str] = None,
        business_type: Optional[str] = None,
        delivery_type: Optional[str] = None,
        project_name: Optional[str] = None,
        search: Optional[str] = None,
        uploader_ids: Optional[List[str]] = None,
        project_names: Optional[List[str]] = None,
        organization_names: Optional[List[str]] = None,
        skip: int = 0,
        limit: int = 100,
    ) -> List[Skill]:
        query = db.query(Skill)

        if ownership:
            if ownership in {'project', 'personal'}:
                query = query.filter(Skill.ownership.in_(['project', 'personal']))
            else:
                query = query.filter(Skill.ownership == ownership)
        if business_type:
            query = query.filter(Skill.business_type == business_type)
        if delivery_type:
            query = query.filter(Skill.delivery_type == delivery_type)
        if project_name:
            query = query.filter(Skill.project_name == project_name)
        if project_names is not None or organization_names is not None:
            visibility_filters = [Skill.ownership == 'public']
            if project_names:
                visibility_filters.append(
                    and_(
                        Skill.ownership.in_(['project', 'personal']),
                        Skill.project_name.in_(project_names),
                    )
                )
            if organization_names:
                visibility_filters.append(
                    and_(
                        Skill.ownership == 'organization',
                        Skill.organization_name.in_(organization_names),
                    )
                )
            query = query.filter(or_(*visibility_filters))
        if search:
            search_pattern = f'%{search}%'
            query = query.filter(or_(Skill.title.ilike(search_pattern), Skill.description.ilike(search_pattern), Skill.tags.ilike(search_pattern), Skill.project_name.ilike(search_pattern)))
        if uploader_ids is not None:
            query = query.filter(Skill.uploader_id.in_(uploader_ids))

        return query.order_by(Skill.update_time.desc()).offset(skip).limit(limit).all()

    def count_search(
        self,
        db: Session,
        ownership: Optional[str] = None,
        business_type: Optional[str] = None,
        delivery_type: Optional[str] = None,
        project_name: Optional[str] = None,
        search: Optional[str] = None,
        uploader_ids: Optional[List[str]] = None,
        project_names: Optional[List[str]] = None,
        organization_names: Optional[List[str]] = None,
    ) -> int:
        query = db.query(Skill)

        if ownership:
            if ownership in {'project', 'personal'}:
                query = query.filter(Skill.ownership.in_(['project', 'personal']))
            else:
                query = query.filter(Skill.ownership == ownership)
        if business_type:
            query = query.filter(Skill.business_type == business_type)
        if delivery_type:
            query = query.filter(Skill.delivery_type == delivery_type)
        if project_name:
            query = query.filter(Skill.project_name == project_name)
        if project_names is not None or organization_names is not None:
            visibility_filters = [Skill.ownership == 'public']
            if project_names:
                visibility_filters.append(
                    and_(
                        Skill.ownership.in_(['project', 'personal']),
                        Skill.project_name.in_(project_names),
                    )
                )
            if organization_names:
                visibility_filters.append(
                    and_(
                        Skill.ownership == 'organization',
                        Skill.organization_name.in_(organization_names),
                    )
                )
            query = query.filter(or_(*visibility_filters))
        if search:
            search_pattern = f'%{search}%'
            query = query.filter(or_(Skill.title.ilike(search_pattern), Skill.description.ilike(search_pattern), Skill.tags.ilike(search_pattern), Skill.project_name.ilike(search_pattern)))
        if uploader_ids is not None:
            query = query.filter(Skill.uploader_id.in_(uploader_ids))

        return query.count()

    def increment_download(self, db: Session, skill_id: int) -> None:
        skill = self.get_by_id(db, skill_id)
        if skill:
            skill.download_count = (skill.download_count or 0) + 1
            db.commit()

    def get_by_environment(self, db: Session, environment: str) -> List[Skill]:
        return db.query(Skill).filter(Skill.environment == environment).order_by(Skill.upload_time.desc()).all()

    def get_by_verification_status(self, db: Session, status: str) -> List[Skill]:
        return db.query(Skill).filter(Skill.verification_status == status).all()


skill_repo = SkillRepository()
