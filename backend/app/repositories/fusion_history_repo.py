from sqlalchemy.orm import Session

from app.models.skill import FusionAnalysisHistory
from app.repositories.base import BaseRepository


class FusionHistoryRepository(BaseRepository[FusionAnalysisHistory]):
    def __init__(self):
        super().__init__(FusionAnalysisHistory)

    def list_recent(self, db: Session, limit: int = 50, created_by_work_ids=None):
        query = db.query(FusionAnalysisHistory)
        if created_by_work_ids is not None:
            query = query.filter(FusionAnalysisHistory.created_by.in_(created_by_work_ids))
        return query.order_by(FusionAnalysisHistory.created_at.desc()).limit(limit).all()


fusion_history_repo = FusionHistoryRepository()
