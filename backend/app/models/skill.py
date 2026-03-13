"""
Skill 相关数据模型
"""
from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, JSON, Float, Boolean
from app.models.base import Base


class Skill(Base):
    """Skill 数据模型"""
    __tablename__ = 'skills'

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text)
    tags = Column(String(500))

    ownership = Column(String(50))
    business_type = Column(String(100))
    delivery_type = Column(String(100))
    organization_name = Column(String(100), nullable=True, index=True)
    project_name = Column(String(100), nullable=True, index=True)

    uploader_id = Column(String(50), nullable=False)
    updater_id = Column(String(50))

    upload_time = Column(DateTime, default=datetime.utcnow)
    update_time = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    filename = Column(String(255), nullable=False)
    file_size = Column(Integer)
    version = Column(String(20), default='1.0.0')

    download_count = Column(Integer, default=0)
    verification_status = Column(String(50), default=None)
    registration_status = Column(String(50), default=None)
    verification_certificate = Column(JSON, default=None)
    source_skill_ids = Column(String(255), default=None)
    environment = Column(String(50), default='production')


class FusionAnalysisHistory(Base):
    __tablename__ = 'fusion_analysis_history'

    id = Column(Integer, primary_key=True, index=True)
    created_by = Column(String(50), nullable=False, index=True)
    source_skill_ids = Column(JSON, default=list)
    source_skill_titles = Column(JSON, default=list)
    analysis_result = Column(Text, default=None)
    analysis_status = Column(String(50), default='analyzing', index=True)
    analysis_trace = Column(JSON, default=list)
    generated_skill_id = Column(Integer, default=None)
    generated_skill_title = Column(String(255), default=None)
    error_message = Column(Text, default=None)
    analysis_started_at = Column(DateTime, default=None)
    analysis_completed_at = Column(DateTime, default=None)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class SkillVerificationRecord(Base):
    __tablename__ = 'skill_verification_records'

    id = Column(Integer, primary_key=True, index=True)
    skill_id = Column(Integer, nullable=False, index=True)
    snapshot_title = Column(String(255), nullable=False)
    snapshot_description = Column(Text, default=None)
    snapshot_tags = Column(JSON, default=list)
    snapshot_skill_md = Column(Text, default=None)
    source_skill_ids = Column(JSON, default=list)
    generation_source = Column(String(50), default=None)
    environment = Column(String(50), default='sandbox')
    session_key = Column(String(255), default=None, index=True)
    conversation_messages = Column(JSON, default=list)
    user_score = Column(Float, nullable=False)
    ai_score = Column(Float, nullable=False)
    weighted_score = Column(Float, nullable=False)
    passed = Column(Boolean, nullable=False)
    verified_by = Column(String(50), nullable=False, index=True)
    verified_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)


class SkillReplacementMapping(Base):
    __tablename__ = 'skill_replacement_mappings'

    id = Column(Integer, primary_key=True, index=True)
    organization_skill_id = Column(Integer, nullable=False, index=True)
    project_skill_id = Column(Integer, nullable=False, index=True)
    project_name = Column(String(100), nullable=False, index=True)
    replaced_by = Column(String(50), nullable=False, index=True)
    replaced_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    status = Column(String(30), nullable=False, default='active', index=True)
    rollback_by = Column(String(50), nullable=True, index=True)
    rollback_reason = Column(Text, nullable=True)
    rolled_back_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
