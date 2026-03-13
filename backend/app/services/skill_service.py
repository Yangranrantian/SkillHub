import asyncio
import io
import json
import os
import re
import shutil
import threading
import zipfile
from datetime import datetime, timezone
from typing import List, Optional
from types import SimpleNamespace
from uuid import uuid4

import requests
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AlreadyExistsException, NotFoundException, PermissionDeniedException
from app.models.base import SessionLocal
from app.repositories.fusion_history_repo import fusion_history_repo
from app.repositories.replacement_mapping_repo import replacement_mapping_repo
from app.repositories.skill_repo import skill_repo
from app.repositories.user_repo import org_repo, org_unit_repo, user_org_repo, user_repo
from app.repositories.verification_record_repo import verification_record_repo
from app.services.openclaw_local_history_service import OpenClawLocalHistoryService
from app.schemas.skill import FilterParams, SkillCreate, SkillUpdate

BUSINESS_TYPE_ALIASES = {
    '闆嗙兢闆嗘垚浜や粯': '集群集成交付',
    '杩佺Щ璋冧紭': '迁移调优',
    '鍔炲叕鍗忓悓': '办公协同',
}

VALID_BUSINESS_TYPES = {
    'project': {'集群集成交付', '迁移调优'},
    'organization': {'集群集成交付', '迁移调优'},
    'public': {'办公协同'},
}
OWNERSHIP_ALIASES = {
    'personal': 'project',
    'project': 'project',
    'organization': 'organization',
    'public': 'public',
}

MIN_FUSION_SOURCE_SKILLS = 2
MAX_FUSION_SOURCE_SKILLS = 3


class SkillService:
    @staticmethod
    def resolve_skill_file_path(filename: Optional[str]) -> Optional[str]:
        if not filename:
            return filename
        if os.path.isabs(filename):
            return os.path.normpath(filename)
        return os.path.join(settings.UPLOAD_DIR, filename)

    @staticmethod
    def _resolve_storage_config(environment: str) -> tuple[str, Optional[str]]:
        if environment == 'sandbox':
            configured = settings.SANDBOX_SKILL_DIR
            default_name = 'sandbox'
        else:
            configured = settings.PRODUCTION_SKILL_DIR
            default_name = 'production'

        raw_value = (configured or '').strip()
        if not raw_value:
            raw_value = default_name

        if os.path.isabs(raw_value):
            return os.path.normpath(raw_value), None

        relative_prefix = raw_value.strip('/\\') or default_name
        return os.path.join(settings.UPLOAD_DIR, relative_prefix), relative_prefix

    @staticmethod
    def get_environment_storage_dir(environment: str) -> str:
        storage_dir, _relative_prefix = SkillService._resolve_storage_config(environment)
        return storage_dir

    @staticmethod
    def build_environment_filename(environment: str, safe_filename: str) -> str:
        storage_dir, relative_prefix = SkillService._resolve_storage_config(environment)
        if relative_prefix:
            return os.path.join(relative_prefix, safe_filename)
        return os.path.join(storage_dir, safe_filename)

    @staticmethod
    def get_openclaw_skills_dir() -> str:
        raw_value = (settings.OPENCLAW_SKILLS_DIR or '').strip()
        if not raw_value:
            raw_value = 'C:/Users/li/.openclaw/workspace/skills'
        if os.path.isabs(raw_value):
            return os.path.normpath(raw_value)
        return os.path.normpath(os.path.join(settings.UPLOAD_DIR, raw_value.strip('/\\')))

    @staticmethod
    def _sanitize_openclaw_folder_name(name: Optional[str], zip_path: str) -> str:
        candidate = (name or '').strip() or os.path.splitext(os.path.basename(zip_path))[0]
        candidate = re.sub(r'[<>:"/\\\\|?*]+', '-', candidate).strip().strip('.')
        candidate = re.sub(r'\s+', ' ', candidate)
        return candidate or f'skill-{datetime.now().strftime("%Y%m%d%H%M%S")}'

    @staticmethod
    def sync_zip_to_openclaw_workspace(zip_path: str, skill_title: Optional[str] = None) -> Optional[str]:
        if not zip_path:
            return None
        normalized_zip_path = os.path.normpath(zip_path)
        if not os.path.exists(normalized_zip_path):
            return None

        openclaw_root = SkillService.get_openclaw_skills_dir()
        os.makedirs(openclaw_root, exist_ok=True)
        folder_name = SkillService._sanitize_openclaw_folder_name(skill_title, normalized_zip_path)
        target_dir = os.path.join(openclaw_root, folder_name)
        staging_dir = f'{target_dir}.staging'
        if os.path.exists(staging_dir):
            shutil.rmtree(staging_dir)
        os.makedirs(staging_dir, exist_ok=True)

        normalized_staging_root = os.path.normcase(os.path.normpath(staging_dir))
        try:
            with zipfile.ZipFile(normalized_zip_path, 'r') as archive:
                for member in archive.infolist():
                    member_name = (member.filename or '').replace('\\', '/').lstrip('/')
                    if not member_name:
                        continue
                    member_parts = [part for part in member_name.split('/') if part]
                    if any(part == '..' for part in member_parts):
                        raise PermissionDeniedException('Unsafe zip content path')

                    destination = os.path.normpath(os.path.join(staging_dir, *member_parts))
                    normalized_destination = os.path.normcase(destination)
                    if not normalized_destination.startswith(normalized_staging_root + os.sep) and normalized_destination != normalized_staging_root:
                        raise PermissionDeniedException('Unsafe zip content path')

                    if member.is_dir():
                        os.makedirs(destination, exist_ok=True)
                        continue

                    os.makedirs(os.path.dirname(destination), exist_ok=True)
                    with archive.open(member, 'r') as source, open(destination, 'wb') as target:
                        shutil.copyfileobj(source, target)
        except zipfile.BadZipFile as exc:
            raise PermissionDeniedException(f'Invalid zip file: {exc}') from exc
        except OSError as exc:
            raise PermissionDeniedException(f'Sync zip to OpenClaw workspace failed: {exc}') from exc

        if os.path.exists(target_dir):
            shutil.rmtree(target_dir)
        os.replace(staging_dir, target_dir)
        return target_dir

    @staticmethod
    def remove_openclaw_workspace_folder(skill_title: Optional[str], zip_path: Optional[str] = None) -> None:
        openclaw_root = SkillService.get_openclaw_skills_dir()
        folder_name = SkillService._sanitize_openclaw_folder_name(skill_title, zip_path or 'skill.zip')
        target_dir = os.path.join(openclaw_root, folder_name)
        staging_dir = f'{target_dir}.staging'

        for candidate_path in (target_dir, staging_dir):
            try:
                if os.path.isdir(candidate_path):
                    shutil.rmtree(candidate_path)
                elif os.path.exists(candidate_path):
                    os.remove(candidate_path)
            except FileNotFoundError:
                continue
            except OSError as exc:
                raise PermissionDeniedException(f'Remove OpenClaw workspace folder failed: {exc}') from exc

    @staticmethod
    def serialize_datetime(value):
        if hasattr(value, 'isoformat'):
            normalized = value
            if isinstance(value, datetime):
                normalized = value.astimezone(timezone.utc) if value.tzinfo else value.replace(tzinfo=timezone.utc)
            return normalized.isoformat().replace('+00:00', 'Z')
        return value

    @staticmethod
    def parse_skill_frontmatter(content: Optional[str]) -> dict:
        if not content or not content.startswith('---'):
            return {}
        metadata = {}
        lines = content.splitlines()
        for line in lines[1:]:
            if line.strip() == '---':
                break
            if ':' not in line:
                continue
            key, value = line.split(':', 1)
            key = key.strip()
            value = value.strip()
            if not key:
                continue
            if value.startswith('[') and value.endswith(']'):
                try:
                    metadata[key] = json.loads(value)
                    continue
                except json.JSONDecodeError:
                    pass
            if re.fullmatch(r'-?\d+', value):
                metadata[key] = int(value)
                continue
            if re.fullmatch(r'-?\d+\.\d+', value):
                metadata[key] = float(value)
                continue
            metadata[key] = value
        return metadata

    @staticmethod
    def detect_generation_source(skill, skill_md_content: Optional[str] = None) -> Optional[str]:
        filename = (skill.filename or '').lower()
        tags = json.loads(skill.tags) if getattr(skill, 'tags', None) else []
        if '_evolution_' in filename or '自我演进' in tags:
            return 'evolution'
        metadata = SkillService.parse_skill_frontmatter(skill_md_content)
        if metadata.get('generation_source'):
            return metadata.get('generation_source')
        if SkillService.parse_source_skill_ids(getattr(skill, 'source_skill_ids', None)):
            return 'fusion'
        return None

    @staticmethod
    def parse_generation_context(skill, skill_md_content: Optional[str] = None) -> Optional[dict]:
        generation_source = SkillService.detect_generation_source(skill, skill_md_content)
        metadata = SkillService.parse_skill_frontmatter(skill_md_content)
        if generation_source != 'evolution':
            if generation_source == 'fusion':
                source_projects = metadata.get('source_projects', [])
                if isinstance(source_projects, str):
                    source_projects = [item.strip() for item in source_projects.split(',') if item.strip()]
                return {
                    'source_skill_ids': SkillService.parse_source_skill_ids(skill.source_skill_ids),
                    'source_projects': source_projects if isinstance(source_projects, list) else [],
                }
            return None
        source_log_ids = metadata.get('source_log_ids')
        if not source_log_ids:
            source_log_ids = SkillService.parse_source_skill_ids(getattr(skill, 'source_skill_ids', None))
        return {
            'top_action': metadata.get('top_action'),
            'hit_count': metadata.get('hit_count'),
            'confidence': metadata.get('confidence'),
            'source_log_ids': source_log_ids,
        }

    @staticmethod
    def normalize_business_type(value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return BUSINESS_TYPE_ALIASES.get(value, value)

    @staticmethod
    def normalize_ownership(value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return OWNERSHIP_ALIASES.get(value, value)

    @staticmethod
    def validate_ownership_business_type(ownership: str, business_type: str) -> None:
        ownership = SkillService.normalize_ownership(ownership)
        business_type = SkillService.normalize_business_type(business_type)
        allowed = VALID_BUSINESS_TYPES.get(ownership)
        if not allowed:
            raise ValueError('Invalid ownership type')
        if business_type not in allowed:
            raise ValueError(f'Unsupported business type for ownership {ownership}: {business_type}')

    @staticmethod
    def get_user_project_names(db: Session, work_id: str) -> set[str]:
        rows = user_org_repo.get_by_work_id(db, work_id)
        return {row.organization_name for row in rows if row.organization_name}

    @staticmethod
    def get_user_organization_names(db: Session, work_id: str) -> set[str]:
        organization_names = set()
        user = user_repo.get_by_work_id(db, work_id)
        if user and user.organization_name:
            organization_names.add(user.organization_name)

        project_names = list(SkillService.get_user_project_names(db, work_id))
        if project_names:
            for project in org_repo.get_by_names(db, project_names):
                if project.organization_name:
                    organization_names.add(project.organization_name)
        return organization_names

    @staticmethod
    def validate_ownership_permission(current_user: dict, ownership: str) -> None:
        role = (current_user or {}).get('role')
        normalized_ownership = SkillService.normalize_ownership(ownership)
        if role == 'super_admin':
            return
        if role == 'org_admin':
            if normalized_ownership == 'public':
                raise PermissionDeniedException('组织管理员不可上传公共 Skill')
            return
        if role == 'normal':
            if normalized_ownership != 'project':
                raise PermissionDeniedException('普通用户仅可上传项目级 Skill')
            return
        raise PermissionDeniedException('No permission to create skill')

    @staticmethod
    def is_skill_visible_to_user(db: Session, current_user: Optional[dict], skill) -> bool:
        if current_user is None:
            return True
        role = current_user.get('role')
        if role == 'super_admin':
            return True
        if skill.ownership == 'public':
            return True

        if skill.uploader_id == current_user['work_id']:
            return True

        user_projects = SkillService.get_user_project_names(db, current_user['work_id'])
        user_organizations = SkillService.get_user_organization_names(db, current_user['work_id'])
        ownership = SkillService.normalize_ownership(skill.ownership)

        if ownership in {'project', 'personal'} and skill.project_name and skill.project_name in user_projects:
            return True
        if ownership == 'organization' and getattr(skill, 'organization_name', None) in user_organizations:
            return True
        return False

    @staticmethod
    def ensure_skill_manage_permission(db: Session, current_user: dict, skill) -> None:
        role = current_user.get('role')
        if role == 'super_admin':
            return
        if role not in {'org_admin', 'normal'}:
            raise PermissionDeniedException('No permission to manage this skill')

        if skill.uploader_id == current_user['work_id']:
            if role == 'normal':
                return
            if skill.project_name is None:
                return

        if role == 'normal':
            raise PermissionDeniedException('No permission to manage this skill')

        user_projects = SkillService.get_user_project_names(db, current_user['work_id'])
        user_organizations = SkillService.get_user_organization_names(db, current_user['work_id'])
        if getattr(skill, 'organization_name', None) in user_organizations:
            return
        if skill.project_name and skill.project_name in user_projects:
            return
        uploader_projects = SkillService.get_user_project_names(db, skill.uploader_id)
        if user_projects.intersection(uploader_projects):
            return
        raise PermissionDeniedException('No permission to manage this skill')

    @staticmethod
    def resolve_default_organization_name(db: Session, work_id: str) -> Optional[str]:
        user = user_repo.get_by_work_id(db, work_id)
        if user and user.organization_name:
            return user.organization_name
        return None

    @staticmethod
    def infer_organization_name_from_projects(db: Session, project_names: List[str]) -> Optional[str]:
        if not db or not project_names:
            return None
        rows = org_repo.get_by_names(db, list(dict.fromkeys(project_names)))
        organization_names = {
            (row.organization_name or '').strip()
            for row in rows
            if (row.organization_name or '').strip()
        }
        if len(organization_names) == 1:
            return next(iter(organization_names))
        return None

    @staticmethod
    def validate_scope_binding(
        db: Session,
        current_user: dict,
        ownership: str,
        organization_name: Optional[str],
        project_name: Optional[str],
    ) -> tuple[Optional[str], Optional[str]]:
        normalized_ownership = SkillService.normalize_ownership(ownership)
        role = current_user.get('role')
        target_org = (organization_name or '').strip()
        target_project = (project_name or '').strip()

        if normalized_ownership == 'public':
            return (None, None)

        if not target_org:
            raise ValueError('organization_name is required for non-public skills')
        if not org_unit_repo.exists(db, target_org):
            raise NotFoundException(f'组织 {target_org}')

        if role in {'org_admin', 'normal'}:
            allowed_orgs = SkillService.get_user_organization_names(db, current_user['work_id'])
            if target_org not in allowed_orgs:
                raise PermissionDeniedException('No permission to bind this organization')

        if normalized_ownership == 'organization':
            if target_project:
                raise ValueError('organization ownership must not bind project_name')
            return (target_org, None)

        if not target_project:
            raise ValueError('project_name is required for project ownership')

        project_record = org_repo.get_by_name(db, target_project)
        if not project_record:
            raise NotFoundException(f'项目 {target_project}')
        if (project_record.organization_name or '').strip() != target_org:
            raise PermissionDeniedException(f'项目 {target_project} 不属于组织 {target_org}')

        if role != 'super_admin':
            user_projects = SkillService.get_user_project_names(db, current_user['work_id'])
            if target_project not in user_projects:
                raise PermissionDeniedException('No permission to bind this project')
        return (target_org, target_project)

    @staticmethod
    def estimate_ai_score(skill, conversation_messages: Optional[List[dict]] = None) -> float:
        skill_md = SkillService.load_skill_md_content(skill.filename) or ''
        tags = json.loads(skill.tags) if skill.tags else []
        conversation_messages = conversation_messages or []

        score = 6.0
        if len(skill_md) >= 120:
            score += 0.8
        if '## ' in skill_md:
            score += 0.5
        if len(tags) >= 2:
            score += 0.4
        if skill.description and len(skill.description) >= 24:
            score += 0.4
        score += min(len(conversation_messages) * 0.12, 1.4)
        return float(max(0.0, min(10.0, round(score, 1))))

    @staticmethod
    def serialize_replacement_mapping(record) -> dict:
        return {
            'id': record.id,
            'organization_skill_id': record.organization_skill_id,
            'project_skill_id': record.project_skill_id,
            'project_name': record.project_name,
            'replaced_by': record.replaced_by,
            'replaced_at': SkillService.serialize_datetime(record.replaced_at),
            'status': record.status,
            'rollback_by': record.rollback_by,
            'rollback_reason': record.rollback_reason,
            'rolled_back_at': SkillService.serialize_datetime(record.rolled_back_at),
        }

    @staticmethod
    def get_visible_uploader_ids(db: Session, current_user: Optional[dict]) -> Optional[List[str]]:
        if not current_user:
            return None
        if current_user.get('role') == 'normal':
            org_rows = user_org_repo.get_by_work_id(db, current_user['work_id'])
            org_names = [row.organization_name for row in org_rows if row.organization_name]
            if org_names:
                member_rows = []
                for org_name in org_names:
                    member_rows.extend(user_org_repo.get_by_organization(db, org_name))
                return list({row.work_id for row in member_rows if row.work_id})
            return [current_user['work_id']]
        return None

    @staticmethod
    def parse_source_skill_ids(raw_value: Optional[str]) -> List[int]:
        if not raw_value:
            return []
        try:
            return json.loads(raw_value)
        except (TypeError, json.JSONDecodeError):
            return []

    @staticmethod
    def resolve_source_skill_titles(
        db: Optional[Session],
        source_skill_ids: List[int],
        generation_source: Optional[str],
    ) -> List[str]:
        if generation_source != 'fusion' or not source_skill_ids or db is None:
            return []
        source_titles: List[str] = []
        for source_skill_id in source_skill_ids:
            source_skill = skill_repo.get_by_id(db, source_skill_id)
            if source_skill and source_skill.title:
                source_titles.append(source_skill.title)
        return source_titles

    @staticmethod
    def serialize_skill(skill, include_skill_md: bool = False, db: Optional[Session] = None) -> dict:
        skill_md_content = SkillService.load_skill_md_content(skill.filename) if include_skill_md else None
        source_skill_ids = SkillService.parse_source_skill_ids(getattr(skill, 'source_skill_ids', None))
        generation_source = SkillService.detect_generation_source(skill, skill_md_content)
        payload = {
            'id': skill.id,
            'title': skill.title,
            'description': skill.description,
            'tags': json.loads(skill.tags) if skill.tags else [],
            'ownership': SkillService.normalize_ownership(skill.ownership),
            'business_type': SkillService.normalize_business_type(skill.business_type),
            'delivery_type': skill.delivery_type,
            'organization_name': getattr(skill, 'organization_name', None),
            'project_name': getattr(skill, 'project_name', None),
            'uploader_id': skill.uploader_id,
            'updater_id': skill.updater_id,
            'upload_time': skill.upload_time.isoformat() if skill.upload_time else None,
            'update_time': skill.update_time.isoformat() if skill.update_time else None,
            'filename': skill.filename,
            'file_size': skill.file_size,
            'version': skill.version,
            'download_count': skill.download_count or 0,
            'verification_status': skill.verification_status,
            'registration_status': skill.registration_status,
            'verification_certificate': skill.verification_certificate,
            'environment': skill.environment,
            'source_skill_ids': source_skill_ids,
            'source_skill_titles': SkillService.resolve_source_skill_titles(db, source_skill_ids, generation_source),
            'generation_source': generation_source,
            'generation_context': SkillService.parse_generation_context(skill, skill_md_content),
        }
        if include_skill_md:
            payload['skill_md_content'] = skill_md_content
        return payload

    @staticmethod
    def serialize_fusion_history(record) -> dict:
        return {
            'id': record.id,
            'created_by': record.created_by,
            'source_skill_ids': record.source_skill_ids or [],
            'source_skill_titles': record.source_skill_titles or [],
            'analysis_result': record.analysis_result,
            'analysis_status': record.analysis_status,
            'analysis_trace': record.analysis_trace or [],
            'generated_skill_id': record.generated_skill_id,
            'generated_skill_title': record.generated_skill_title,
            'error_message': record.error_message,
            'analysis_started_at': SkillService.serialize_datetime(getattr(record, 'analysis_started_at', None)),
            'analysis_completed_at': SkillService.serialize_datetime(getattr(record, 'analysis_completed_at', None)),
            'created_at': SkillService.serialize_datetime(record.created_at),
            'updated_at': SkillService.serialize_datetime(record.updated_at),
        }

    @staticmethod
    def serialize_verification_record(record, db: Optional[Session] = None, include_local_history: bool = False) -> dict:
        source_skill_ids = record.source_skill_ids or []
        generation_source = record.generation_source
        session_key = getattr(record, 'session_key', None)
        local_session_messages = []
        history_source = 'snapshot'

        if include_local_history and session_key:
            resolved_local_history = SkillService.load_openclaw_session_history(session_key)
            if resolved_local_history is not None:
                local_session_messages = resolved_local_history
                history_source = 'openclaw_local'

        return {
            'id': record.id,
            'skill_id': record.skill_id,
            'snapshot_title': record.snapshot_title,
            'snapshot_description': record.snapshot_description,
            'snapshot_tags': record.snapshot_tags or [],
            'snapshot_skill_md': record.snapshot_skill_md,
            'source_skill_ids': source_skill_ids,
            'source_skill_titles': SkillService.resolve_source_skill_titles(db, source_skill_ids, generation_source),
            'generation_source': generation_source,
            'environment': record.environment,
            'session_key': session_key,
            'history_source': history_source,
            'local_session_messages': local_session_messages,
            'conversation_messages': record.conversation_messages or [],
            'user_score': record.user_score,
            'ai_score': record.ai_score,
            'weighted_score': record.weighted_score,
            'passed': record.passed,
            'verified_by': record.verified_by,
            'verified_at': SkillService.serialize_datetime(record.verified_at),
            'created_at': SkillService.serialize_datetime(record.created_at),
        }

    @staticmethod
    def load_openclaw_session_history(session_key: Optional[str], limit: int = 200) -> Optional[List[dict]]:
        if not session_key:
            return None
        service = OpenClawLocalHistoryService(settings.OPENCLAW_SESSIONS_DIR)
        try:
            return service.get_history(session_key, limit)
        except (KeyError, FileNotFoundError, NotADirectoryError, ValueError):
            return None

    @staticmethod
    def ensure_verification_history_access(db: Session, current_user: dict, skill=None) -> None:
        role = (current_user or {}).get('role')
        if role == 'super_admin':
            return
        if role != 'org_admin':
            raise PermissionDeniedException('No permission to view verification history')
        if skill is None:
            return
        org_rows = user_org_repo.get_by_work_id(db, current_user['work_id'])
        org_names = {row.organization_name for row in org_rows if row.organization_name}
        if not org_names:
            raise PermissionDeniedException('No permission to view verification history')
        uploader_rows = user_org_repo.get_by_work_id(db, skill.uploader_id)
        uploader_org_names = {row.organization_name for row in uploader_rows if row.organization_name}
        if not org_names.intersection(uploader_org_names):
            raise PermissionDeniedException('No permission to view verification history')

    @staticmethod
    def ensure_fusion_history_access(db: Session, current_user: dict, history=None) -> None:
        role = (current_user or {}).get('role')
        if role == 'super_admin':
            return
        if role != 'org_admin':
            raise PermissionDeniedException('No permission to manage fusion history')
        if history is None:
            return
        org_rows = user_org_repo.get_by_work_id(db, current_user['work_id'])
        org_names = {row.organization_name for row in org_rows if row.organization_name}
        if not org_names:
            raise PermissionDeniedException('No permission to manage fusion history')
        creator_rows = user_org_repo.get_by_work_id(db, history.created_by)
        creator_org_names = {row.organization_name for row in creator_rows if row.organization_name}
        if not org_names.intersection(creator_org_names):
            raise PermissionDeniedException('No permission to manage fusion history')

    @staticmethod
    def list_skills(db: Session, filters: FilterParams, current_user: Optional[dict] = None) -> dict:
        visible_projects = None
        visible_organizations = None
        normalized_ownership = SkillService.normalize_ownership(filters.ownership)
        if current_user and current_user.get('role') in {'normal', 'org_admin'}:
            visible_projects = list(SkillService.get_user_project_names(db, current_user['work_id']))
            visible_organizations = list(SkillService.get_user_organization_names(db, current_user['work_id']))
        skills = skill_repo.search(
            db,
            ownership=normalized_ownership,
            business_type=filters.business_type,
            delivery_type=filters.delivery_type,
            project_name=getattr(filters, 'project_name', None),
            search=filters.search,
            uploader_ids=None,
            project_names=visible_projects,
            organization_names=visible_organizations,
        )
        total = skill_repo.count_search(
            db,
            ownership=normalized_ownership,
            business_type=filters.business_type,
            delivery_type=filters.delivery_type,
            project_name=getattr(filters, 'project_name', None),
            search=filters.search,
            uploader_ids=None,
            project_names=visible_projects,
            organization_names=visible_organizations,
        )
        return {'skills': [SkillService.serialize_skill(skill, db=db) for skill in skills], 'total': total}

    @staticmethod
    def get_skill(db: Session, skill_id: int, current_user: Optional[dict] = None) -> dict:
        skill = skill_repo.get_by_id(db, skill_id)
        if not skill:
            raise NotFoundException('Skill')
        if not SkillService.is_skill_visible_to_user(db, current_user, skill):
            raise PermissionDeniedException('No permission to view this skill')
        return SkillService.serialize_skill(skill, include_skill_md=True, db=db)

    @staticmethod
    def create_skill(db: Session, skill_data: SkillCreate, filename: str, file_size: int, current_user: dict) -> dict:
        normalized_ownership = SkillService.normalize_ownership(skill_data.ownership)
        SkillService.validate_ownership_permission(current_user, normalized_ownership)
        SkillService.validate_ownership_business_type(normalized_ownership, skill_data.business_type)
        organization_name, project_name = SkillService.validate_scope_binding(
            db=db,
            current_user=current_user,
            ownership=normalized_ownership,
            organization_name=skill_data.organization_name,
            project_name=skill_data.project_name,
        )
        if skill_repo.exists_by_title(db, skill_data.title):
            existing = skill_repo.get_by_title(db, skill_data.title)
            raise AlreadyExistsException(f'Duplicate title, existing id: {existing.id}')
        skill_dict = skill_data.model_dump()
        skill_dict['filename'] = filename
        skill_dict['file_size'] = file_size
        skill_dict['ownership'] = normalized_ownership
        skill_dict['business_type'] = SkillService.normalize_business_type(skill_data.business_type)
        skill_dict['organization_name'] = organization_name
        skill_dict['project_name'] = project_name
        skill_dict['tags'] = json.dumps(skill_data.tags) if skill_data.tags else '[]'
        # 直接上传 Skill 默认进入沙箱待验证流程
        skill_dict['verification_status'] = 'unverified'
        skill_dict['registration_status'] = 'unregistered'
        skill_dict['environment'] = 'sandbox'
        skill_file_path = SkillService.resolve_skill_file_path(filename)
        SkillService.sync_zip_to_openclaw_workspace(skill_file_path, skill_data.title)
        skill = skill_repo.create(db, skill_dict)
        return {'success': True, 'id': skill.id, 'message': 'Upload success'}

    @staticmethod
    def update_skill(
        db: Session,
        skill_id: int,
        skill_data: SkillUpdate,
        current_user: dict,
        new_filename: Optional[str] = None,
        new_file_size: Optional[int] = None,
    ) -> dict:
        skill = skill_repo.get_by_id(db, skill_id)
        if not skill:
            raise NotFoundException('Skill')
        SkillService.ensure_skill_manage_permission(db, current_user, skill)

        next_ownership = SkillService.normalize_ownership(skill_data.ownership or skill.ownership)
        next_business_type = SkillService.normalize_business_type(skill_data.business_type or skill.business_type)
        SkillService.validate_ownership_permission(current_user, next_ownership)
        SkillService.validate_ownership_business_type(next_ownership, next_business_type)

        update_dict = skill_data.model_dump(exclude_unset=True)
        if 'ownership' in update_dict and update_dict['ownership'] is not None:
            update_dict['ownership'] = SkillService.normalize_ownership(update_dict['ownership'])
        if 'business_type' in update_dict and update_dict['business_type'] is not None:
            update_dict['business_type'] = SkillService.normalize_business_type(update_dict['business_type'])
        if 'tags' in update_dict and update_dict['tags'] is not None:
            update_dict['tags'] = json.dumps(update_dict['tags'])
        if 'project_name' in update_dict and update_dict['project_name'] == '':
            update_dict['project_name'] = None
        if 'organization_name' in update_dict and update_dict['organization_name'] == '':
            update_dict['organization_name'] = None
        if 'ownership' in update_dict or 'project_name' in update_dict or 'organization_name' in update_dict:
            candidate_ownership = update_dict.get('ownership', skill.ownership)
            candidate_organization = update_dict.get('organization_name', getattr(skill, 'organization_name', None))
            candidate_project = update_dict.get('project_name', skill.project_name)
            organization_name, project_name = SkillService.validate_scope_binding(
                db=db,
                current_user=current_user,
                ownership=candidate_ownership,
                organization_name=candidate_organization,
                project_name=candidate_project,
            )
            update_dict['organization_name'] = organization_name
            update_dict['project_name'] = project_name

        if new_filename:
            new_file_path = SkillService.resolve_skill_file_path(new_filename)
            target_skill_title = update_dict.get('title') or skill.title
            SkillService.sync_zip_to_openclaw_workspace(new_file_path, target_skill_title)
            old_path = SkillService.resolve_skill_file_path(skill.filename)
            if os.path.exists(old_path):
                os.remove(old_path)
            update_dict['filename'] = new_filename
            update_dict['file_size'] = new_file_size

        update_dict['update_time'] = datetime.utcnow()
        skill_repo.update(db, skill, update_dict)
        return {'success': True, 'message': 'Update success'}

    @staticmethod
    def delete_skill(db: Session, skill_id: int, current_user: dict) -> dict:
        skill = skill_repo.get_by_id(db, skill_id)
        if not skill:
            raise NotFoundException('Skill')
        SkillService.ensure_skill_manage_permission(db, current_user, skill)
        file_path = SkillService.resolve_skill_file_path(skill.filename)
        SkillService.remove_openclaw_workspace_folder(skill.title, file_path)
        if os.path.exists(file_path):
            os.remove(file_path)
        skill_repo.delete(db, skill_id)
        return {'success': True, 'message': 'Delete success'}

    @staticmethod
    def increment_download(db: Session, skill_id: int) -> None:
        skill_repo.increment_download(db, skill_id)

    @staticmethod
    def parse_zip(file_content: bytes) -> dict:
        try:
            zip_file = zipfile.ZipFile(io.BytesIO(file_content))
            skill_md_content = None
            for name in zip_file.namelist():
                normalized = name.replace('\\', '/')
                if normalized.lower().endswith('skill.md'):
                    skill_md_content = zip_file.read(name).decode('utf-8')
                    break
            if not skill_md_content:
                return {'success': False, 'message': 'SKILL.md not found in zip'}

            skill_name = ''
            description = ''
            tags = []
            for line in skill_md_content.split('\n'):
                stripped = line.strip()
                name_match = re.match(r'^name\s*[:：]\s*(.+)$', stripped, re.IGNORECASE)
                if name_match:
                    skill_name = name_match.group(1).strip()
                    continue
                desc_match = re.match(r'^description\s*[:：]\s*(.+)$', stripped, re.IGNORECASE)
                if desc_match:
                    description = desc_match.group(1).strip()
                    continue
                tag_match = re.match(r'^tags?\s*[:：]\s*(.+)$', stripped, re.IGNORECASE)
                if tag_match:
                    tags = [tag.strip().strip('-').strip('*').strip() for tag in tag_match.group(1).split(',') if tag.strip()]

            if not skill_name:
                for line in skill_md_content.split('\n'):
                    title_match = re.match(r'^#\s+(.+)$', line.strip())
                    if title_match:
                        skill_name = title_match.group(1).strip()
                        break

            return {'success': True, 'data': {'name': skill_name, 'description': description, 'tags': tags}}
        except Exception as exc:
            return {'success': False, 'message': f'Parse failed: {exc}'}

    @staticmethod
    def extract_skill_md(file_path: str) -> Optional[str]:
        try:
            with zipfile.ZipFile(file_path, 'r') as archive:
                for name in archive.namelist():
                    if name.lower().endswith('skill.md'):
                        return archive.read(name).decode('utf-8')
        except Exception:
            return None
        return None

    @staticmethod
    def load_skill_md_content(filename: Optional[str]) -> Optional[str]:
        if not filename:
            return None
        file_path = SkillService.resolve_skill_file_path(filename)
        if not os.path.exists(file_path):
            return None
        return SkillService.extract_skill_md(file_path)

    @staticmethod
    def generate_skill_from_fusion(
        db: Session,
        title: str,
        description: str,
        tags: List[str],
        skill_ids: List[int],
        uploader_id: str,
        fusion_history_id: Optional[int] = None,
        business_type: str = '集群集成交付',
    ) -> dict:
        if skill_repo.exists_by_title(db, title):
            existing = skill_repo.get_by_title(db, title)
            raise AlreadyExistsException(f'Duplicate title, existing id: {existing.id}')
        history = None
        if fusion_history_id:
            history = fusion_history_repo.get_by_id(db, fusion_history_id)

        timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
        safe_filename = f'{timestamp}_generated_{title}.zip'
        sandbox_storage_dir = SkillService.get_environment_storage_dir('sandbox')
        os.makedirs(sandbox_storage_dir, exist_ok=True)
        storage_filename = SkillService.build_environment_filename('sandbox', safe_filename)
        file_path = SkillService.resolve_skill_file_path(storage_filename)

        source_projects = []
        resolved_org_name = SkillService.resolve_default_organization_name(db, uploader_id) if db is not None else None
        if db is not None:
            for source_skill_id in skill_ids:
                source_skill = skill_repo.get_by_id(db, source_skill_id)
                source_project = getattr(source_skill, 'project_name', None) if source_skill else None
                if source_project and source_project not in source_projects:
                    source_projects.append(source_project)
            inferred_org_name = SkillService.infer_organization_name_from_projects(db, source_projects)
            if inferred_org_name:
                resolved_org_name = inferred_org_name

        zip_buffer = io.BytesIO()
        with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as archive:
            default_skill_md_content = f"""---
name: {title}
description: {description}
tags: {', '.join(tags)}
generation_source: fusion
generated_from: [{', '.join(str(skill_id) for skill_id in skill_ids)}]
source_projects: {json.dumps(source_projects, ensure_ascii=False)}
generated_at: {datetime.now().isoformat()}
verification_status: unverified
registration_status: unregistered
---

# {title}

## Description
{description}

## Tags
{', '.join(tags)}

## Sources
{chr(10).join(f'- Skill ID: {skill_id}' for skill_id in skill_ids)}
- Source projects: {', '.join(source_projects) if source_projects else 'N/A'}
"""
            analyzed_skill_md_content = (getattr(history, 'analysis_result', None) or '').strip()
            if analyzed_skill_md_content:
                if not analyzed_skill_md_content.startswith('---'):
                    analyzed_skill_md_content = f"""---
name: {title}
description: {description}
tags: {', '.join(tags)}
generation_source: fusion
generated_from: [{', '.join(str(skill_id) for skill_id in skill_ids)}]
source_projects: {json.dumps(source_projects, ensure_ascii=False)}
generated_at: {datetime.now().isoformat()}
verification_status: unverified
registration_status: unregistered
---

{analyzed_skill_md_content}
"""
                skill_md_content = analyzed_skill_md_content
            else:
                skill_md_content = default_skill_md_content
            archive.writestr('SKILL.md', skill_md_content.encode('utf-8'))

        with open(file_path, 'wb') as handle:
            handle.write(zip_buffer.getvalue())
        SkillService.sync_zip_to_openclaw_workspace(file_path, title)

        skill_dict = {
            'title': title,
            'description': description,
            'tags': json.dumps(tags),
            'ownership': 'organization',
            'business_type': business_type,
            'delivery_type': None,
            'organization_name': resolved_org_name,
            'project_name': None,
            'uploader_id': uploader_id,
            'updater_id': None,
            'filename': storage_filename,
            'file_size': os.path.getsize(file_path),
            'version': '1.0.0',
            'verification_status': 'unverified',
            'registration_status': 'unregistered',
            'verification_certificate': None,
            'source_skill_ids': json.dumps(skill_ids),
            'environment': 'sandbox',
        }
        skill = skill_repo.create(db, skill_dict)
        if history:
            fusion_history_repo.update(
                db,
                history,
                {
                    'analysis_status': 'generated',
                    'generated_skill_id': skill.id,
                    'generated_skill_title': skill.title,
                    'updated_at': datetime.utcnow(),
                },
            )
        return {
            'success': True,
            'id': skill.id,
            'message': 'Skill generated successfully, please continue with sandbox verification',
            'skill': SkillService.serialize_skill(skill, db=db),
        }

    @staticmethod
    def generate_skill_from_evolution(
        db: Session,
        title: str,
        description: str,
        tags: List[str],
        source_log_ids: List[int],
        top_action: str,
        hit_count: int,
        confidence: float,
        uploader_id: str,
    ) -> dict:
        if skill_repo.exists_by_title(db, title):
            existing = skill_repo.get_by_title(db, title)
            raise AlreadyExistsException(f'Duplicate title, existing id: {existing.id}')

        timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
        safe_filename = f'{timestamp}_evolution_{title}.zip'
        sandbox_storage_dir = SkillService.get_environment_storage_dir('sandbox')
        os.makedirs(sandbox_storage_dir, exist_ok=True)
        storage_filename = SkillService.build_environment_filename('sandbox', safe_filename)
        file_path = SkillService.resolve_skill_file_path(storage_filename)

        normalized_tags = list(dict.fromkeys([*tags, '自我演进']))
        resolved_org_name = SkillService.resolve_default_organization_name(db, uploader_id) if db is not None else None
        zip_buffer = io.BytesIO()
        with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as archive:
            skill_md_content = f"""---
name: {title}
description: {description}
tags: {', '.join(normalized_tags)}
generation_source: evolution
top_action: {top_action}
hit_count: {hit_count}
confidence: {confidence}
source_log_ids: {json.dumps(source_log_ids)}
generated_at: {datetime.now().isoformat()}
verification_status: unverified
registration_status: unregistered
---

# {title}

## Description
{description}

## Evolution Insight
- High-frequency action: {top_action}
- Hit count: {hit_count}
- Confidence: {confidence}
- Source logs: {', '.join(str(log_id) for log_id in source_log_ids)}

## Suggested Workflow
- Review the repeated production operation pattern
- Validate the skill in sandbox
- Register backflow after verification passes
"""
            archive.writestr('SKILL.md', skill_md_content.encode('utf-8'))

        with open(file_path, 'wb') as handle:
            handle.write(zip_buffer.getvalue())

        skill_dict = {
            'title': title,
            'description': description,
            'tags': json.dumps(normalized_tags),
            'ownership': 'organization',
            'business_type': '集群集成交付',
            'delivery_type': None,
            'organization_name': resolved_org_name,
            'project_name': None,
            'uploader_id': uploader_id,
            'updater_id': None,
            'filename': storage_filename,
            'file_size': os.path.getsize(file_path),
            'version': '1.0.0',
            'verification_status': 'unverified',
            'registration_status': 'unregistered',
            'verification_certificate': None,
            'source_skill_ids': json.dumps(source_log_ids),
            'environment': 'sandbox',
        }
        skill = skill_repo.create(db, skill_dict)
        return {
            'success': True,
            'id': skill.id,
            'message': 'Evolution skill generated successfully, please continue with sandbox verification',
            'skill': SkillService.serialize_skill(skill, db=db),
        }

    @staticmethod
    def verify_skill(
        db: Session,
        skill_id: int,
        user_score: float,
        ai_score: Optional[float],
        verified_by: str,
        session_key: Optional[str] = None,
        conversation_messages: Optional[List[dict]] = None,
        current_user: Optional[dict] = None,
    ) -> dict:
        skill = skill_repo.get_by_id(db, skill_id)
        if not skill:
            raise NotFoundException('Skill')
        if skill.environment != 'sandbox':
            raise PermissionDeniedException('Only sandbox skills can be verified')
        if current_user:
            if current_user.get('role') not in {'super_admin', 'org_admin'}:
                raise PermissionDeniedException('No permission to verify sandbox skills')
            if verified_by != current_user.get('work_id'):
                raise PermissionDeniedException('verified_by must match current user')
            SkillService.ensure_skill_manage_permission(db, current_user, skill)

        model_scoring_status = 'provided'
        if ai_score is None:
            ai_score = SkillService.estimate_ai_score(skill, conversation_messages)
            model_scoring_status = 'computed'
        weighted_score = (user_score * 0.5) + (ai_score * 0.5)
        passed = weighted_score >= 7.0
        verification_status = 'verified' if passed else 'failed'
        verified_at = datetime.utcnow()
        certificate = {
            'generated_by': skill.uploader_id,
            'verified_by': verified_by,
            'verified_at': verified_at.isoformat(),
            'user_score': user_score,
            'ai_score': ai_score,
            'weighted_score': weighted_score,
            'passed': passed,
        }
        record = verification_record_repo.create(
            db,
            {
                'skill_id': skill.id,
                'snapshot_title': skill.title,
                'snapshot_description': skill.description,
                'snapshot_tags': json.loads(skill.tags) if skill.tags else [],
                'snapshot_skill_md': SkillService.load_skill_md_content(skill.filename),
                'source_skill_ids': SkillService.parse_source_skill_ids(skill.source_skill_ids),
                'generation_source': SkillService.detect_generation_source(skill),
                'environment': skill.environment,
                'session_key': session_key,
                'conversation_messages': conversation_messages or [],
                'user_score': user_score,
                'ai_score': ai_score,
                'weighted_score': weighted_score,
                'passed': passed,
                'verified_by': verified_by,
                'verified_at': verified_at,
                'created_at': verified_at,
            },
        )
        skill_repo.update(
            db,
            skill,
            {
                'verification_status': verification_status,
                'verification_certificate': certificate,
                'update_time': datetime.utcnow(),
            },
        )
        return {
            'success': True,
            'message': 'Verification passed' if passed else 'Verification failed',
            'user_score': user_score,
            'ai_score': ai_score,
            'weighted_score': weighted_score,
            'passed': passed,
            'model_scoring_status': model_scoring_status,
            'record_id': record.id,
            'skill': {
                **SkillService.serialize_skill(skill, db=db),
                'verification_status': verification_status,
                'verification_certificate': certificate,
                'certificate': certificate,
            },
        }

    @staticmethod
    def registration_backflow(db: Session, skill_id: int, user_id: str, current_user: Optional[dict] = None) -> dict:
        skill = skill_repo.get_by_id(db, skill_id)
        if not skill:
            raise NotFoundException('Skill')
        if skill.environment != 'sandbox':
            raise PermissionDeniedException('Only sandbox skills can be registered backflow')
        if skill.verification_status != 'verified':
            raise PermissionDeniedException('Only verified skills can be registered backflow')
        if current_user:
            if current_user.get('role') not in {'super_admin', 'org_admin'}:
                raise PermissionDeniedException('No permission to register backflow')
            if user_id != current_user.get('work_id'):
                raise PermissionDeniedException('user_id must match current user')
            SkillService.ensure_skill_manage_permission(db, current_user, skill)

        sandbox_file_path = SkillService.resolve_skill_file_path(skill.filename)
        timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
        new_filename = f'{timestamp}_registered_{skill.title}.zip'
        production_storage_dir = SkillService.get_environment_storage_dir('production')
        os.makedirs(production_storage_dir, exist_ok=True)
        production_storage_filename = SkillService.build_environment_filename('production', new_filename)
        production_file_path = SkillService.resolve_skill_file_path(production_storage_filename)
        shutil.copy2(sandbox_file_path, production_file_path)
        SkillService.sync_zip_to_openclaw_workspace(production_file_path, skill.title)

        skill_repo.update(
            db,
            skill,
            {
                'filename': production_storage_filename,
                'registration_status': 'registered',
                'environment': 'production',
                'updater_id': user_id,
                'update_time': datetime.utcnow(),
            },
        )
        return {
            'success': True,
            'message': 'Registration backflow success',
            'skill': {
                **SkillService.serialize_skill(skill, db=db),
                'filename': production_storage_filename,
                'registration_status': 'registered',
                'environment': 'production',
            },
        }

    @staticmethod
    def list_sandbox_skills(db: Session, current_user: Optional[dict] = None) -> dict:
        role = (current_user or {}).get('role')
        if role not in {'super_admin', 'org_admin'}:
            raise PermissionDeniedException('No permission to view sandbox skills')
        skills = skill_repo.get_by_environment(db, 'sandbox')
        visible_skills = [skill for skill in skills if SkillService.is_skill_visible_to_user(db, current_user, skill)]
        return {'success': True, 'skills': [SkillService.serialize_skill(skill, db=db) for skill in visible_skills], 'total': len(visible_skills)}

    @staticmethod
    def list_fusion_history(db: Session, current_user: dict) -> dict:
        role = (current_user or {}).get('role')
        if role == 'super_admin':
            histories = fusion_history_repo.list_recent(db)
            return {'success': True, 'histories': [SkillService.serialize_fusion_history(item) for item in histories]}
        if role != 'org_admin':
            raise PermissionDeniedException('No permission to view fusion history')

        org_rows = user_org_repo.get_by_work_id(db, current_user['work_id'])
        org_names = list(dict.fromkeys(row.organization_name for row in org_rows if row.organization_name))
        visible_work_ids = []
        for org_name in org_names:
            member_rows = user_org_repo.get_by_organization(db, org_name)
            for row in member_rows:
                if row.work_id and row.work_id not in visible_work_ids:
                    visible_work_ids.append(row.work_id)

        histories = fusion_history_repo.list_recent(db, created_by_work_ids=visible_work_ids)
        return {'success': True, 'histories': [SkillService.serialize_fusion_history(item) for item in histories]}

    @staticmethod
    def get_fusion_history_detail(db: Session, history_id: int, current_user: dict) -> dict:
        history = fusion_history_repo.get_by_id(db, history_id)
        if not history:
            raise NotFoundException('Fusion history')
        SkillService.ensure_fusion_history_access(db, current_user, history)
        return {'success': True, 'history': SkillService.serialize_fusion_history(history)}

    @staticmethod
    def delete_fusion_history(db: Session, history_id: int, current_user: dict) -> dict:
        history = fusion_history_repo.get_by_id(db, history_id)
        if not history:
            raise NotFoundException('Fusion history')
        SkillService.ensure_fusion_history_access(db, current_user, history)
        fusion_history_repo.delete(db, history_id)
        return {'success': True, 'message': 'Fusion history deleted'}

    @staticmethod
    def list_verification_records(db: Session, current_user: dict) -> dict:
        SkillService.ensure_verification_history_access(db, current_user)
        records = verification_record_repo.list_recent(db)
        if current_user.get('role') == 'super_admin':
            visible_records = records
        else:
            visible_records = []
            for record in records:
                skill = skill_repo.get_by_id(db, record.skill_id)
                if not skill:
                    continue
                try:
                    SkillService.ensure_verification_history_access(db, current_user, skill)
                    visible_records.append(record)
                except PermissionDeniedException:
                    continue
        return {'success': True, 'records': [SkillService.serialize_verification_record(item, db=db) for item in visible_records]}

    @staticmethod
    def get_verification_record(db: Session, record_id: int, current_user: dict) -> dict:
        record = verification_record_repo.get_by_id(db, record_id)
        if not record:
            raise NotFoundException('Verification record')
        skill = None if (current_user or {}).get('role') == 'super_admin' else skill_repo.get_by_id(db, record.skill_id)
        SkillService.ensure_verification_history_access(db, current_user, skill)
        return {'success': True, 'record': SkillService.serialize_verification_record(record, db=db, include_local_history=True)}

    @staticmethod
    def delete_verification_record(db: Session, record_id: int, current_user: dict) -> dict:
        record = verification_record_repo.get_by_id(db, record_id)
        if not record:
            raise NotFoundException('Verification record')
        skill = None if (current_user or {}).get('role') == 'super_admin' else skill_repo.get_by_id(db, record.skill_id)
        SkillService.ensure_verification_history_access(db, current_user, skill)
        verification_record_repo.delete(db, record_id)
        return {'success': True, 'message': 'Verification record deleted'}

    @staticmethod
    def execute_replacement(
        db: Session,
        organization_skill_id: int,
        project_skill_ids: List[int],
        replaced_by: str,
        current_user: dict,
    ) -> dict:
        if current_user.get('role') not in {'super_admin', 'org_admin'}:
            raise PermissionDeniedException('No permission to execute replacement')
        if replaced_by != current_user.get('work_id'):
            raise PermissionDeniedException('replaced_by must match current user')

        organization_skill = skill_repo.get_by_id(db, organization_skill_id)
        if not organization_skill:
            raise NotFoundException('Organization skill')
        if organization_skill.ownership != 'organization':
            raise PermissionDeniedException('Replacement target must be an organization skill')
        if organization_skill.environment != 'production':
            raise PermissionDeniedException('Organization skill must be in production before replacement')
        SkillService.ensure_skill_manage_permission(db, current_user, organization_skill)

        unique_project_skill_ids = list(dict.fromkeys(project_skill_ids))
        if not unique_project_skill_ids:
            raise ValueError('project_skill_ids is required')

        mappings = []
        for project_skill_id in unique_project_skill_ids:
            project_skill = skill_repo.get_by_id(db, project_skill_id)
            if not project_skill:
                raise NotFoundException(f'Project skill {project_skill_id}')
            if project_skill.project_name is None:
                raise PermissionDeniedException('Project skill must have project_name')
            if project_skill.id == organization_skill.id:
                raise PermissionDeniedException('Cannot replace skill with itself')
            SkillService.ensure_skill_manage_permission(db, current_user, project_skill)

            existing_active = replacement_mapping_repo.get_active_by_project_skill(db, project_skill.id)
            if existing_active:
                replacement_mapping_repo.update(
                    db,
                    existing_active,
                    {
                        'status': 'rolled_back',
                        'rollback_by': replaced_by,
                        'rollback_reason': 'Superseded by newer replacement mapping',
                        'rolled_back_at': datetime.utcnow(),
                        'updated_at': datetime.utcnow(),
                    },
                )

            mapping = replacement_mapping_repo.create(
                db,
                {
                    'organization_skill_id': organization_skill.id,
                    'project_skill_id': project_skill.id,
                    'project_name': project_skill.project_name,
                    'replaced_by': replaced_by,
                    'replaced_at': datetime.utcnow(),
                    'status': 'active',
                },
            )
            skill_repo.update(
                db,
                project_skill,
                {
                    'registration_status': 'replaced',
                    'updater_id': replaced_by,
                    'update_time': datetime.utcnow(),
                },
            )
            mappings.append(mapping)

        return {'success': True, 'mappings': [SkillService.serialize_replacement_mapping(item) for item in mappings]}

    @staticmethod
    def list_replacement_mappings(
        db: Session,
        current_user: dict,
        organization_skill_id: Optional[int] = None,
        project_name: Optional[str] = None,
    ) -> dict:
        role = (current_user or {}).get('role')
        if role not in {'super_admin', 'org_admin'}:
            raise PermissionDeniedException('No permission to view replacement mappings')

        mappings = replacement_mapping_repo.list_recent(
            db,
            organization_skill_id=organization_skill_id,
            project_name=project_name,
        )
        if role == 'super_admin':
            return {'success': True, 'mappings': [SkillService.serialize_replacement_mapping(item) for item in mappings]}

        user_projects = SkillService.get_user_project_names(db, current_user['work_id'])
        visible = [item for item in mappings if item.project_name in user_projects]
        return {'success': True, 'mappings': [SkillService.serialize_replacement_mapping(item) for item in visible]}

    @staticmethod
    def rollback_replacement(
        db: Session,
        mapping_id: int,
        rollback_by: str,
        rollback_reason: Optional[str],
        current_user: dict,
    ) -> dict:
        if current_user.get('role') not in {'super_admin', 'org_admin'}:
            raise PermissionDeniedException('No permission to rollback replacement')
        if rollback_by != current_user.get('work_id'):
            raise PermissionDeniedException('rollback_by must match current user')

        mapping = replacement_mapping_repo.get_by_id(db, mapping_id)
        if not mapping:
            raise NotFoundException('Replacement mapping')
        if mapping.status != 'active':
            raise PermissionDeniedException('Only active replacement mapping can be rolled back')

        if current_user.get('role') == 'org_admin':
            user_projects = SkillService.get_user_project_names(db, current_user['work_id'])
            if mapping.project_name not in user_projects:
                raise PermissionDeniedException('No permission to rollback replacement for this project')

        project_skill = skill_repo.get_by_id(db, mapping.project_skill_id)
        if project_skill:
            skill_repo.update(
                db,
                project_skill,
                {
                    'registration_status': 'registered',
                    'updater_id': rollback_by,
                    'update_time': datetime.utcnow(),
                },
            )

        replacement_mapping_repo.update(
            db,
            mapping,
            {
                'status': 'rolled_back',
                'rollback_by': rollback_by,
                'rollback_reason': (rollback_reason or '').strip() or 'Manual rollback',
                'rolled_back_at': datetime.utcnow(),
                'updated_at': datetime.utcnow(),
            },
        )
        return {'success': True, 'mapping': SkillService.serialize_replacement_mapping(mapping)}

    @staticmethod
    def build_local_fusion_analysis(skills: List) -> str:
        skill_names = ' + '.join(skill.title for skill in skills)
        summary_lines = []
        capability_lines = []
        for skill in skills:
            tags = ', '.join(json.loads(skill.tags) if skill.tags else []) or 'none'
            summary_lines.append(f"- {skill.title}: {skill.description or 'No description'} (tags: {tags})")
            capability_lines.append(f"- Reuse strengths from {skill.title}")

        return """# Fusion Analysis Summary

## Input Skills
{inputs}

## Relationship Analysis
These skills can be merged into a single organization-level skill that combines their strengths while preserving clear boundaries between search, orchestration, and execution guidance.

## Recommended Skill Name
{recommended_name}

## Integration Plan
{capabilities}

## Draft SKILL.md
`markdown
---
name: {recommended_name}
description: A sandbox-ready organization skill generated from fusion analysis.
---

## Core Capabilities
{capabilities}

## Suggested Usage
- Start from the user goal
- Choose the right source capability
- Produce a guided output that can be validated in sandbox
`
""".format(
            inputs='\n'.join(summary_lines),
            recommended_name=f'Fusion Skill - {skill_names}',
            capabilities='\n'.join(capability_lines),
        )

    @staticmethod
    def fusion_analysis(db: Session, skill_ids: List[int], created_by: str):
        """
        同时兼容两种调用方式：
        1) FastAPI 路由内 `await skill_service.fusion_analysis(...)`
        2) 单元测试内同步调用 `SkillService.fusion_analysis(...)`
        """
        coroutine = SkillService._fusion_analysis_async(db, skill_ids, created_by)
        try:
            asyncio.get_running_loop()
        except RuntimeError:
            return asyncio.run(coroutine)
        return coroutine

    @staticmethod
    async def _fusion_analysis_async(db: Session, skill_ids: List[int], created_by: str) -> dict:
        unique_skill_ids = list(dict.fromkeys(skill_ids))
        if len(unique_skill_ids) < MIN_FUSION_SOURCE_SKILLS:
            return {'success': False, 'message': 'Please select at least 2 skills for analysis'}
        if len(unique_skill_ids) > MAX_FUSION_SOURCE_SKILLS:
            return {'success': False, 'message': 'Please select at most 3 skills for analysis'}

        skills = SkillService._load_fusion_source_skills(db, unique_skill_ids)
        if len(skills) < MIN_FUSION_SOURCE_SKILLS:
            return {'success': False, 'message': 'Please select at least 2 skills for analysis'}

        initial_trace = [
            SkillService._make_fusion_trace_block(
                'status',
                '任务已创建',
                '已创建融合分析任务，正在准备来源 Skill。',
                phase='task_created',
            )
        ]
        history = fusion_history_repo.create(
            db,
            {
                'created_by': created_by,
                'source_skill_ids': [skill.id for skill in skills],
                'source_skill_titles': [skill.title for skill in skills],
                'analysis_status': 'analyzing',
                'analysis_trace': initial_trace,
                'analysis_started_at': datetime.utcnow(),
            },
        )
        if db is not None:
            SkillService._schedule_fusion_analysis(history.id, unique_skill_ids, created_by)

        return {
            'success': True,
            'status': 'analyzing',
            'result': None,
            'model': None,
            'usage': None,
            'history_id': history.id,
        }

    @staticmethod
    def _load_fusion_source_skills(db: Session, skill_ids: List[int]) -> List[SimpleNamespace]:
        skills = []
        for skill_id in skill_ids:
            skill = skill_repo.get_by_id(db, skill_id)
            if skill:
                skills.append(SimpleNamespace(
                    id=skill.id,
                    title=skill.title,
                    description=skill.description,
                    tags=skill.tags,
                    filename=skill.filename,
                ))
        return skills

    @staticmethod
    def _make_fusion_trace_block(block_type: str, title: str, content: str, phase: Optional[str] = None, **metadata) -> dict:
        block_metadata = {key: value for key, value in metadata.items() if value is not None}
        if phase:
            block_metadata['phase'] = phase
        return {
            'id': f'trace-{uuid4().hex[:12]}',
            'type': block_type,
            'title': title,
            'content': content,
            'timestamp': SkillService.serialize_datetime(datetime.utcnow()),
            'metadata': block_metadata,
        }

    @staticmethod
    def _append_fusion_trace(db: Session, history, block: dict):
        trace = list(getattr(history, 'analysis_trace', None) or [])
        trace.append(block)
        return fusion_history_repo.update(
            db,
            history,
            {
                'analysis_trace': trace,
                'updated_at': datetime.utcnow(),
            },
        )

    @staticmethod
    def _finalize_fusion_history(db: Session, history, *, analysis_result: Optional[str], analysis_status: str, error_message: Optional[str] = None):
        trace = list(getattr(history, 'analysis_trace', None) or [])
        if analysis_result:
            trace.append(
                SkillService._make_fusion_trace_block(
                    'result',
                    '分析完成',
                    '融合分析已完成，可查看最终结果。',
                    phase='analysis_completed',
                )
            )
        if error_message:
            trace.append(
                SkillService._make_fusion_trace_block(
                    'error',
                    '分析失败',
                    error_message,
                    phase='analysis_failed',
                )
            )
        return fusion_history_repo.update(
            db,
            history,
            {
                'analysis_result': analysis_result,
                'analysis_status': analysis_status,
                'analysis_trace': trace,
                'error_message': error_message,
                'analysis_completed_at': datetime.utcnow(),
                'updated_at': datetime.utcnow(),
            },
        )

    @staticmethod
    def _schedule_fusion_analysis(history_id: int, skill_ids: List[int], created_by: str) -> None:
        worker = threading.Thread(
            target=SkillService._run_fusion_analysis_background,
            args=(history_id, skill_ids, created_by),
            daemon=True,
        )
        worker.start()

    @staticmethod
    def _build_fusion_prompt_parts(skills: List[SimpleNamespace]) -> tuple[str, List[str]]:
        file_parts = []
        for index, skill in enumerate(skills, start=1):
            content = f"## 源技能 {index}: {skill.title}\n\n"
            content += f"**描述**: {skill.description or '无'}\n\n"
            content += f"**标签**: {', '.join(json.loads(skill.tags) if skill.tags else [])}\n\n"

            skill_md_path = SkillService.resolve_skill_file_path(skill.filename)
            skill_md_content = SkillService.extract_skill_md(skill_md_path)

            if skill_md_content:
                content += f"**原始 SKILL.md 内容**:\n```markdown\n{skill_md_content[:3000]}\n```\n"
            else:
                content += "**原始 SKILL.md 内容**: 未找到。\n"

            file_parts.append(content)

        system_instruction = """# 角色
你是一位资深技能架构师，擅长分析多个技能的文档，识别它们之间的重叠、互补和冲突，并将它们融合成一个全新的、更强大的技能。

# 任务
1. **分析**：阅读提供的多个源技能的 `SKILL.md` 文档，分析它们的核心功能、适用场景和方法论。
2. **融合**：
   - 找出可以合并的相似功能。
   - 解决潜在的方法冲突（选择最优解或创造混合方案）。
   - 互补不同技能的独特优势，形成一个完整的闭环。
3. **输出**：生成一个新的 `SKILL.md` 文档，必须严格遵循下方的【输出格式要求】。

# 输出格式要求 (严格强制执行)
- **禁止**输出任何开场白（如"好的，这是分析结果..."）或结束语。
- **只**输出最终的 Markdown 内容。
- 必须包含 YAML Front Matter (即 `---` 包裹的部分)。
- `name` 字段必须是简短的英文短横线命名（kebab-case），例如 `data-analysis-fusion`。
- `description` 字段用中文简明扼要地说明新技能的功能和适用场景。
- 正文必须且只能包含两个一级标题：`## 场景` 和 `## 方法`。

# 目标输出模板
---
name: <新生成的技能名称>
description: <中文描述：功能及适用场景>
---

# 具体使用方法

## 场景
<在此处详细描述融合后的技能适用于哪些具体场景。综合源技能的场景，去重并补充新的组合场景。>

## 方法
<在此处提供具体的操作步骤和方法论。
- 整合源技能中的最佳实践。
- 如果源技能有冲突，说明在新技能中如何解决。
- 步骤清晰，逻辑连贯，可直接执行。>
"""
        return system_instruction, file_parts

    @staticmethod
    def _extract_fusion_thinking_blocks(result: dict) -> List[dict]:
        blocks = []
        choices = result.get('choices') or []
        if not choices:
            return blocks
        message = choices[0].get('message') or {}
        reasoning = message.get('reasoning_content') or message.get('reasoning')
        if reasoning:
            blocks.append(
                SkillService._make_fusion_trace_block(
                    'thinking',
                    '模型分析',
                    str(reasoning),
                    phase='model_analysis',
                    streaming=False,
                )
            )
        return blocks

    @staticmethod
    def _run_fusion_analysis_background(history_id: int, skill_ids: List[int], created_by: str) -> None:
        db = SessionLocal()
        try:
            history = fusion_history_repo.get_by_id(db, history_id)
            if not history:
                return

            unique_skill_ids = list(dict.fromkeys(skill_ids))
            skills = SkillService._load_fusion_source_skills(db, unique_skill_ids)
            if len(skills) < MIN_FUSION_SOURCE_SKILLS:
                SkillService._finalize_fusion_history(
                    db,
                    history,
                    analysis_result=None,
                    analysis_status='failed',
                    error_message='Analysis failed: missing source skills',
                )
                return

            history = SkillService._append_fusion_trace(
                db,
                history,
                SkillService._make_fusion_trace_block(
                    'status',
                    '已加载来源 Skill',
                    f'已加载 {len(skills)} 个来源 Skill，准备读取 SKILL.md。',
                    phase='skills_loaded',
                ),
            )

            system_instruction, file_parts = SkillService._build_fusion_prompt_parts(skills)
            history = SkillService._append_fusion_trace(
                db,
                history,
                SkillService._make_fusion_trace_block(
                    'status',
                    '提示词已准备',
                    '已完成来源 Skill 汇总，正在构造融合分析请求。',
                    phase='prompt_ready',
                ),
            )

            prompt_content = system_instruction + "\n\n# 输入数据\n\n" + '\n\n---\n\n'.join(file_parts)

            api_url = 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
            api_headers = {
                'Content-Type': 'application/json',
                'Authorization': f'Bearer {settings.BIGMODEL_API_KEY}',
            }
            api_data = {
                'model': 'glm-5',
                'messages': [{'role': 'user', 'content': prompt_content}],
                'temperature': 0.7,
            }

            history = SkillService._append_fusion_trace(
                db,
                history,
                SkillService._make_fusion_trace_block(
                    'status',
                    '已发送模型请求',
                    '融合分析请求已发送，正在等待模型返回结果。',
                    phase='model_requested',
                ),
            )

            def _make_sync_request():
                if not settings.BIGMODEL_API_KEY:
                    raise requests.exceptions.RequestException('BIGMODEL_API_KEY is not configured')
                return requests.post(api_url, headers=api_headers, json=api_data, timeout=120)

            try:
                response = _make_sync_request()
                response.raise_for_status()
                result = response.json()
                for block in SkillService._extract_fusion_thinking_blocks(result):
                    history = SkillService._append_fusion_trace(db, history, block)
                if result.get('choices'):
                    analysis_result = result['choices'][0]['message']['content']
                    SkillService._finalize_fusion_history(
                        db,
                        history,
                        analysis_result=analysis_result,
                        analysis_status='completed',
                        error_message=None,
                    )
                    return
                raise ValueError('Unexpected API response')
            except (requests.exceptions.Timeout, requests.exceptions.RequestException, ValueError) as exc:
                history = SkillService._append_fusion_trace(
                    db,
                    history,
                    SkillService._make_fusion_trace_block(
                        'thinking',
                        '回退策略',
                        f'远程模型不可用，使用本地回退分析。原因：{exc}',
                        phase='fallback',
                        streaming=False,
                    ),
                )
                fallback_result = SkillService.build_local_fusion_analysis(skills)
                SkillService._finalize_fusion_history(
                    db,
                    history,
                    analysis_result=fallback_result,
                    analysis_status='completed',
                    error_message=None,
                )
            except Exception as exc:
                SkillService._finalize_fusion_history(
                    db,
                    history,
                    analysis_result=None,
                    analysis_status='failed',
                    error_message=f'Analysis failed: {exc}',
                )
        finally:
            db.close()

skill_service = SkillService()
