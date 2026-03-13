"""Skill routes."""

import json
import os
import shutil
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import NotFoundException, PermissionDeniedException
from app.core.security import get_current_user, get_optional_user
from app.models import get_db
from app.schemas.base import BaseResponse
from app.schemas.skill import (
    FilterParams,
    FusionAnalysisRequest,
    FusionAnalysisResponse,
    FusionHistoryDetailResponse,
    FusionHistoryListResponse,
    GenerateSkillRequest,
    GenerateSkillResponse,
    ParseZipResponse,
    RegistrationBackflowRequest,
    RegistrationBackflowResponse,
    SkillReplacementListResponse,
    SkillReplacementRequest,
    SkillReplacementResponse,
    SkillReplacementRollbackRequest,
    SkillReplacementRollbackResponse,
    SkillCreate,
    SkillDetailResponse,
    SkillListResponse,
    SkillUpdate,
    VerificationRecordListResponse,
    VerificationRecordResponse,
    VerifySkillRequest,
    VerifySkillResponse,
)
from app.services.skill_service import skill_service

router = APIRouter(prefix='/skills', tags=['skills'])


@router.get('', response_model=SkillListResponse)
async def list_skills(
    ownership: Optional[str] = None,
    business_type: Optional[str] = None,
    delivery_type: Optional[str] = None,
    project_name: Optional[str] = None,
    search: Optional[str] = None,
    current_user: Optional[dict] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    filters = FilterParams(
        ownership=ownership,
        business_type=business_type,
        delivery_type=delivery_type,
        project_name=project_name,
        search=search,
    )
    return skill_service.list_skills(db, filters, current_user)


@router.get('/list-sandbox', response_model=SkillListResponse)
async def list_sandbox_skills(current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return skill_service.list_sandbox_skills(db, current_user)


@router.get('/fusion-analysis-history', response_model=FusionHistoryListResponse)
async def fusion_analysis_history(current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return skill_service.list_fusion_history(db, current_user)


@router.get('/fusion-analysis-history/{history_id}', response_model=FusionHistoryDetailResponse)
async def get_fusion_analysis_history_detail(history_id: int, current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return skill_service.get_fusion_history_detail(db, history_id, current_user)


@router.delete('/fusion-analysis-history/{history_id}', response_model=BaseResponse)
async def delete_fusion_history(history_id: int, current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return skill_service.delete_fusion_history(db, history_id, current_user)


@router.get('/verification-records', response_model=VerificationRecordListResponse)
async def list_verification_records(current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return skill_service.list_verification_records(db, current_user)


@router.get('/verification-records/{record_id}', response_model=VerificationRecordResponse)
async def get_verification_record(record_id: int, current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return skill_service.get_verification_record(db, record_id, current_user)


@router.delete('/verification-records/{record_id}', response_model=BaseResponse)
async def delete_verification_record(record_id: int, current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return skill_service.delete_verification_record(db, record_id, current_user)


@router.post('/replacement/execute', response_model=SkillReplacementResponse)
async def execute_replacement(
    request: SkillReplacementRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return skill_service.execute_replacement(
        db=db,
        organization_skill_id=request.organization_skill_id,
        project_skill_ids=request.project_skill_ids,
        replaced_by=request.replaced_by,
        current_user=current_user,
    )


@router.get('/replacement/mappings', response_model=SkillReplacementListResponse)
async def list_replacement_mappings(
    organization_skill_id: Optional[int] = None,
    project_name: Optional[str] = None,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return skill_service.list_replacement_mappings(
        db=db,
        current_user=current_user,
        organization_skill_id=organization_skill_id,
        project_name=project_name,
    )


@router.post('/replacement/mappings/{mapping_id}/rollback', response_model=SkillReplacementRollbackResponse)
async def rollback_replacement(
    mapping_id: int,
    request: SkillReplacementRollbackRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return skill_service.rollback_replacement(
        db=db,
        mapping_id=mapping_id,
        rollback_by=request.rollback_by,
        rollback_reason=request.rollback_reason,
        current_user=current_user,
    )


@router.get('/{skill_id}', response_model=SkillDetailResponse)
async def get_skill(skill_id: int, db: Session = Depends(get_db)):
    return skill_service.get_skill(db, skill_id)


@router.post('/parse-zip', response_model=ParseZipResponse)
async def parse_zip(file: UploadFile = File(...)):
    if not file.filename.endswith('.zip'):
        return {'success': False, 'message': 'Only .zip files are supported'}

    contents = await file.read()
    return skill_service.parse_zip(contents)


@router.post('', response_model=BaseResponse)
async def create_skill(
    title: str = Form(...),
    description: str = Form(''),
    tags: str = Form('[]'),
    ownership: str = Form(...),
    business_type: str = Form(...),
    delivery_type: str = Form(''),
    organization_name: Optional[str] = Form(None),
    project_name: Optional[str] = Form(None),
    uploader_id: str = Form(...),
    version: str = Form('1.0.0'),
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename.endswith('.zip'):
        raise PermissionDeniedException('Only .zip files are supported')
    if uploader_id != current_user['work_id']:
        raise PermissionDeniedException('Uploader mismatch')

    skill_data = SkillCreate(
        title=title,
        description=description,
        tags=json.loads(tags) if tags else [],
        ownership=ownership,
        business_type=business_type,
        delivery_type=delivery_type if delivery_type else None,
        organization_name=organization_name or None,
        project_name=project_name or None,
        uploader_id=uploader_id,
        version=version,
    )

    timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
    safe_filename = f'{timestamp}_{file.filename}'
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    file_path = os.path.join(settings.UPLOAD_DIR, safe_filename)

    with open(file_path, 'wb') as buffer:
        shutil.copyfileobj(file.file, buffer)

    file_size = os.path.getsize(file_path)
    return skill_service.create_skill(db, skill_data, safe_filename, file_size, current_user)


@router.put('/{skill_id}', response_model=BaseResponse)
async def update_skill(
    skill_id: int,
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    tags: Optional[str] = Form(None),
    ownership: Optional[str] = Form(None),
    business_type: Optional[str] = Form(None),
    delivery_type: Optional[str] = Form(None),
    organization_name: Optional[str] = Form(None),
    project_name: Optional[str] = Form(None),
    updater_id: str = Form(...),
    version: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    skill_data = SkillUpdate(
        title=title,
        description=description,
        tags=json.loads(tags) if tags else None,
        ownership=ownership,
        business_type=business_type,
        delivery_type=delivery_type,
        organization_name=organization_name,
        project_name=project_name,
        version=version,
        updater_id=updater_id,
    )

    new_filename = None
    new_file_size = None

    if file and file.filename:
        if not file.filename.endswith('.zip'):
            raise PermissionDeniedException('Only .zip files are supported')

        timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
        new_filename = f'{timestamp}_{file.filename}'
        file_path = os.path.join(settings.UPLOAD_DIR, new_filename)

        with open(file_path, 'wb') as buffer:
            shutil.copyfileobj(file.file, buffer)

        new_file_size = os.path.getsize(file_path)

    return skill_service.update_skill(db, skill_id, skill_data, current_user, new_filename, new_file_size)


@router.delete('/{skill_id}', response_model=BaseResponse)
async def delete_skill(skill_id: int, current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return skill_service.delete_skill(db, skill_id, current_user)


@router.get('/{skill_id}/download')
async def download_skill(skill_id: int, target: str = Query(..., description='Target environment'), user_id: str = Query(..., description='User id'), db: Session = Depends(get_db)):
    skill = skill_service.get_skill(db, skill_id)
    file_path = skill_service.resolve_skill_file_path(skill['filename'])
    download_name = os.path.basename(file_path)

    if not os.path.exists(file_path):
        raise NotFoundException('File')

    skill_service.increment_download(db, skill_id)

    if target == 'openclaw':
        return {
            'success': True,
            'target': 'openclaw',
            'user_id': user_id,
            'local_path': settings.OPENCLAW_SKILLS_DIR,
            'filename': download_name,
            'download_url': f'/api/v1/skills/{skill_id}/file',
        }

    return FileResponse(file_path, filename=download_name, media_type='application/zip')


@router.get('/{skill_id}/file')
async def get_skill_file(skill_id: int, db: Session = Depends(get_db)):
    skill = skill_service.get_skill(db, skill_id)
    file_path = skill_service.resolve_skill_file_path(skill['filename'])
    download_name = os.path.basename(file_path)

    if not os.path.exists(file_path):
        raise NotFoundException('File')

    return FileResponse(file_path, filename=download_name, media_type='application/zip')


@router.post('/generate-from-fusion', response_model=GenerateSkillResponse)
async def generate_skill_from_fusion(request: GenerateSkillRequest, current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return skill_service.generate_skill_from_fusion(
        db,
        title=request.title,
        description=request.description,
        tags=request.tags,
        skill_ids=request.skill_ids,
        uploader_id=request.uploader_id,
        fusion_history_id=request.fusion_history_id,
        business_type=request.business_type,
    )


@router.post('/{skill_id}/verify', response_model=VerifySkillResponse)
async def verify_skill(skill_id: int, request: VerifySkillRequest, current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return skill_service.verify_skill(
        db,
        skill_id=skill_id,
        user_score=request.user_score,
        ai_score=request.ai_score,
        verified_by=request.verified_by,
        session_key=request.session_key,
        conversation_messages=[item.model_dump() for item in request.conversation_messages],
        current_user=current_user,
    )


@router.post('/{skill_id}/register-backflow', response_model=RegistrationBackflowResponse)
async def register_backflow(skill_id: int, request: RegistrationBackflowRequest, current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return skill_service.registration_backflow(db, skill_id, request.user_id, current_user)


@router.post('/fusion-analysis', response_model=FusionAnalysisResponse)
async def fusion_analysis(request: FusionAnalysisRequest, current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return await skill_service.fusion_analysis(db, request.skill_ids, created_by=current_user['work_id'])
