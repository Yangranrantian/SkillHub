from datetime import datetime, timezone
from typing import Any, List, Optional

from pydantic import Field, field_validator

from app.schemas.base import BaseResponse, BaseSchema


class SkillBase(BaseSchema):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = Field(default=None)
    tags: Optional[List[str]] = Field(default_factory=list)
    ownership: str = Field(...)
    business_type: str = Field(...)
    delivery_type: Optional[str] = Field(default=None)
    version: str = Field(default='1.0.0')
    organization_name: Optional[str] = Field(default=None)
    project_name: Optional[str] = Field(default=None)


class SkillCreate(SkillBase):
    uploader_id: str


class SkillUpdate(BaseSchema):
    title: Optional[str] = Field(default=None)
    description: Optional[str] = Field(default=None)
    tags: Optional[List[str]] = Field(default=None)
    ownership: Optional[str] = Field(default=None)
    business_type: Optional[str] = Field(default=None)
    delivery_type: Optional[str] = Field(default=None)
    version: Optional[str] = Field(default=None)
    updater_id: Optional[str] = Field(default=None)
    organization_name: Optional[str] = Field(default=None)
    project_name: Optional[str] = Field(default=None)


class SkillResponse(SkillBase):
    id: int
    uploader_id: str
    updater_id: Optional[str] = None
    upload_time: Optional[datetime] = None
    update_time: Optional[datetime] = None
    filename: str
    file_size: Optional[int] = None
    download_count: int = 0
    verification_status: Optional[str] = None
    registration_status: Optional[str] = None
    environment: Optional[str] = 'production'
    source_skill_ids: List[int] = Field(default_factory=list)
    source_skill_titles: List[str] = Field(default_factory=list)
    verification_certificate: Optional[dict] = None
    generation_source: Optional[str] = None
    generation_context: Optional[dict] = None


class SkillListResponse(BaseResponse):
    skills: List[SkillResponse]
    total: int


class SkillDetailResponse(SkillResponse):
    skill_md_content: Optional[str] = None


class GenerateSkillRequest(BaseSchema):
    title: str
    description: str
    tags: List[str]
    skill_ids: List[int]
    uploader_id: str
    fusion_history_id: Optional[int] = None
    business_type: Optional[str] = '集群集成交付'


class GenerateSkillResponse(BaseResponse):
    id: int
    skill: SkillResponse


class EvolutionDailyAction(BaseSchema):
    action: str
    domain: str
    target: str
    hit_count: int
    date: str
    confidence: float


class EvolutionDailyInsight(BaseSchema):
    date: str
    display_date: str
    actions: List[EvolutionDailyAction]
    has_actions: bool


class EvolutionWindowSchema(BaseSchema):
    start_date: str
    end_date: str


class EvolutionCandidateSkill(BaseSchema):
    title: str
    description: str
    tags: List[str]
    top_action: str
    hit_count: int
    confidence: float
    source_date: Optional[str] = None
    source_log_ids: List[int] = Field(default_factory=list)


class EvolutionTopAction(BaseSchema):
    action: str
    hit_count: int


class EvolutionLogStreamResponse(BaseResponse):
    daily_insights: List[EvolutionDailyInsight]
    logs: List[EvolutionDailyAction] = Field(default_factory=list)
    total_triggers: int
    window: EvolutionWindowSchema


class EvolutionInsightsResponse(BaseResponse):
    daily_insights: List[EvolutionDailyInsight]
    total_actions: int
    total_triggers: int
    top_actions: List[EvolutionTopAction] = Field(default_factory=list)
    candidate_skill: EvolutionCandidateSkill
    window: EvolutionWindowSchema


class EvolutionSkillByActionResponse(BaseResponse):
    candidate_skill: EvolutionCandidateSkill


class EvolutionActionDetailMessage(BaseSchema):
    timestamp: str
    agent: str
    role: str
    content: str


class EvolutionActionDetail(BaseSchema):
    date: str
    action: str
    business_topic: str
    timeline: List[EvolutionActionDetailMessage] = Field(default_factory=list)


class EvolutionActionDetailResponse(BaseResponse):
    detail: EvolutionActionDetail


class EvolutionGenerateSkillRequest(BaseSchema):
    title: str
    description: str
    tags: List[str]
    top_action: str
    hit_count: int
    confidence: float
    source_log_ids: List[int]
    uploader_id: str


class VerificationMessageSchema(BaseSchema):
    role: str
    content: str
    timestamp: Optional[str] = None

    @field_validator('timestamp', mode='before')
    @classmethod
    def normalize_timestamp(cls, value):
        if value in (None, ''):
            return None
        if isinstance(value, str):
            return value
        if isinstance(value, datetime):
            normalized = value.astimezone(timezone.utc) if value.tzinfo else value.replace(tzinfo=timezone.utc)
            return normalized.isoformat().replace('+00:00', 'Z')
        if isinstance(value, (int, float)):
            timestamp = float(value)
            if timestamp > 10_000_000_000:
                timestamp /= 1000
            normalized = datetime.fromtimestamp(timestamp, tz=timezone.utc)
            return normalized.isoformat().replace('+00:00', 'Z')
        return str(value)


class VerificationRecordSchema(BaseSchema):
    id: int
    skill_id: int
    snapshot_title: str
    snapshot_description: Optional[str] = None
    snapshot_tags: List[str] = Field(default_factory=list)
    snapshot_skill_md: Optional[str] = None
    source_skill_ids: List[int] = Field(default_factory=list)
    source_skill_titles: List[str] = Field(default_factory=list)
    generation_source: Optional[str] = None
    environment: Optional[str] = None
    session_key: Optional[str] = None
    history_source: str = 'snapshot'
    local_session_messages: List[dict[str, Any]] = Field(default_factory=list)
    conversation_messages: List[VerificationMessageSchema] = Field(default_factory=list)
    user_score: float
    ai_score: float
    weighted_score: float
    passed: bool
    verified_by: str
    verified_at: Optional[datetime] = None
    created_at: Optional[datetime] = None


class VerifySkillRequest(BaseSchema):
    user_score: float
    ai_score: Optional[float] = None
    verified_by: str
    session_key: Optional[str] = None
    conversation_messages: List[VerificationMessageSchema] = Field(default_factory=list)


class VerifySkillResponse(BaseResponse):
    user_score: Optional[float] = None
    ai_score: Optional[float] = None
    weighted_score: float
    passed: bool
    model_scoring_status: Optional[str] = None
    record_id: Optional[int] = None
    skill: Optional[SkillResponse] = None


class VerificationRecordResponse(BaseResponse):
    record: Optional[VerificationRecordSchema] = None


class VerificationRecordListResponse(BaseResponse):
    records: List[VerificationRecordSchema]


class RegistrationBackflowRequest(BaseSchema):
    skill_id: int
    user_id: str


class RegistrationBackflowResponse(BaseResponse):
    skill: Optional[SkillResponse] = None


class SkillReplacementMappingSchema(BaseSchema):
    id: int
    organization_skill_id: int
    project_skill_id: int
    project_name: str
    replaced_by: str
    replaced_at: Optional[datetime] = None
    status: str
    rollback_by: Optional[str] = None
    rollback_reason: Optional[str] = None
    rolled_back_at: Optional[datetime] = None


class SkillReplacementRequest(BaseSchema):
    organization_skill_id: int
    project_skill_ids: List[int]
    replaced_by: str


class SkillReplacementResponse(BaseResponse):
    mappings: List[SkillReplacementMappingSchema] = Field(default_factory=list)


class SkillReplacementListResponse(BaseResponse):
    mappings: List[SkillReplacementMappingSchema] = Field(default_factory=list)


class SkillReplacementRollbackRequest(BaseSchema):
    rollback_by: str
    rollback_reason: Optional[str] = None


class SkillReplacementRollbackResponse(BaseResponse):
    mapping: Optional[SkillReplacementMappingSchema] = None


class FusionAnalysisRequest(BaseSchema):
    skill_ids: List[int]


class FusionAnalysisResponse(BaseResponse):
    result: Optional[str] = None
    model: Optional[str] = None
    usage: Optional[dict] = None
    history_id: Optional[int] = None
    status: Optional[str] = None


class FusionHistoryResponse(BaseSchema):
    id: int
    created_by: str
    source_skill_ids: List[int] = Field(default_factory=list)
    source_skill_titles: List[str] = Field(default_factory=list)
    analysis_result: Optional[str] = None
    analysis_status: str
    analysis_trace: List[dict[str, Any]] = Field(default_factory=list)
    generated_skill_id: Optional[int] = None
    generated_skill_title: Optional[str] = None
    error_message: Optional[str] = None
    analysis_started_at: Optional[datetime] = None
    analysis_completed_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class FusionHistoryListResponse(BaseResponse):
    histories: List[FusionHistoryResponse]


class FusionHistoryDetailResponse(BaseResponse):
    history: Optional[FusionHistoryResponse] = None


class ParseZipResponse(BaseResponse):
    data: Optional[dict] = None


class FilterParams(BaseSchema):
    ownership: Optional[str] = None
    business_type: Optional[str] = None
    delivery_type: Optional[str] = None
    project_name: Optional[str] = None
    search: Optional[str] = None
