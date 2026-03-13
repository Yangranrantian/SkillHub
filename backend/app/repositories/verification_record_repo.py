from sqlalchemy.orm import Session

from app.models.skill import SkillVerificationRecord
from app.repositories.base import BaseRepository


class VerificationRecordRepository(BaseRepository[SkillVerificationRecord]):
    def __init__(self):
        super().__init__(SkillVerificationRecord)

    def list_recent(self, db: Session, limit: int = 50):
        return db.query(SkillVerificationRecord).order_by(SkillVerificationRecord.created_at.desc()).limit(limit).all()


verification_record_repo = VerificationRecordRepository()
