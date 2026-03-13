"""Evolution routes."""

from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.models import get_db
from app.schemas.skill import (
    EvolutionActionDetailResponse,
    EvolutionGenerateSkillRequest,
    EvolutionInsightsResponse,
    EvolutionLogStreamResponse,
    EvolutionSkillByActionResponse,
    GenerateSkillResponse,
)
from app.services.evolution_service import evolution_service

router = APIRouter(prefix='/evolution', tags=['evolution'])


@router.get('/log-stream', response_model=EvolutionLogStreamResponse)
async def get_log_stream(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    del current_user, db
    return evolution_service.get_log_stream(start_date=start_date, end_date=end_date)


@router.get('/insights', response_model=EvolutionInsightsResponse)
async def get_insights(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    del current_user, db
    return evolution_service.get_insights(start_date=start_date, end_date=end_date)


@router.get('/skill-by-action', response_model=EvolutionSkillByActionResponse)
async def get_skill_by_action(
    action: str,
    date: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    del current_user, db
    return evolution_service.get_skill_by_action(action=action, date=date)


@router.get('/action-detail', response_model=EvolutionActionDetailResponse)
async def get_action_detail(
    action: str,
    date: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    del current_user, db
    return evolution_service.get_action_detail(action=action, date=date)


@router.post('/generate-skill', response_model=GenerateSkillResponse)
async def generate_skill(
    request: EvolutionGenerateSkillRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    del current_user
    return evolution_service.generate_skill(
        db=db,
        title=request.title,
        description=request.description,
        tags=request.tags,
        source_log_ids=request.source_log_ids,
        top_action=request.top_action,
        hit_count=request.hit_count,
        confidence=request.confidence,
        uploader_id=request.uploader_id,
    )
