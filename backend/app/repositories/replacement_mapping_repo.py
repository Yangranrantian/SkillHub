from typing import List, Optional

from sqlalchemy.orm import Session

from app.models.skill import SkillReplacementMapping
from app.repositories.base import BaseRepository


class ReplacementMappingRepository(BaseRepository[SkillReplacementMapping]):
    def __init__(self):
        super().__init__(SkillReplacementMapping)

    def list_recent(
        self,
        db: Session,
        organization_skill_id: Optional[int] = None,
        project_name: Optional[str] = None,
        statuses: Optional[List[str]] = None,
        limit: int = 200,
    ) -> List[SkillReplacementMapping]:
        query = db.query(SkillReplacementMapping)
        if organization_skill_id is not None:
            query = query.filter(SkillReplacementMapping.organization_skill_id == organization_skill_id)
        if project_name:
            query = query.filter(SkillReplacementMapping.project_name == project_name)
        if statuses:
            query = query.filter(SkillReplacementMapping.status.in_(statuses))
        return query.order_by(SkillReplacementMapping.replaced_at.desc()).limit(limit).all()

    def get_active_by_project_skill(self, db: Session, project_skill_id: int) -> Optional[SkillReplacementMapping]:
        return (
            db.query(SkillReplacementMapping)
            .filter(
                SkillReplacementMapping.project_skill_id == project_skill_id,
                SkillReplacementMapping.status == 'active',
            )
            .order_by(SkillReplacementMapping.replaced_at.desc())
            .first()
        )


replacement_mapping_repo = ReplacementMappingRepository()
