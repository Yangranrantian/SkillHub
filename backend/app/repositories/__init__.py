from app.repositories.base import BaseRepository
from app.repositories.user_repo import user_repo, user_org_repo, org_repo
from app.repositories.skill_repo import skill_repo
from app.repositories.replacement_mapping_repo import replacement_mapping_repo
from app.repositories.verification_record_repo import verification_record_repo

__all__ = [
    "BaseRepository",
    "user_repo",
    "user_org_repo",
    "org_repo",
    "skill_repo",
    "replacement_mapping_repo",
    "verification_record_repo",
]
