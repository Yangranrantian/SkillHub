"""
Application configuration loaded from environment variables.
"""
import os
from typing import List, Optional

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings

# backend project root
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def str_to_bool(value) -> bool:
    """Normalize common string values into booleans."""
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        value = value.strip().lower()
        if value in ('true', '1', 'yes', 'on'):
            return True
        if value in ('false', '0', 'no', 'off', ''):
            return False
        return False
    return bool(value)


class Settings(BaseSettings):
    """Application settings."""

    APP_NAME: str = 'SkillHub API'
    APP_DESCRIPTION: str = 'Skill knowledge base management platform API'
    APP_VERSION: str = '1.0.0'
    DEBUG: bool = False

    @field_validator('DEBUG', mode='before')
    @classmethod
    def parse_debug(cls, value):
        return str_to_bool(value)

    HOST: str = '0.0.0.0'
    PORT: int = 8000

    DATABASE_HOST: str = Field(default='127.0.0.1')
    DATABASE_PORT: int = Field(default=3306)
    DATABASE_USER: str = Field(default='root')
    DATABASE_PASSWORD: str = Field(default='')
    DATABASE_NAME: str = Field(default='skills_repository')
    DATABASE_URL: Optional[str] = None

    SECRET_KEY: str = Field(default='skills-repository-secret-key-2024')
    ALGORITHM: str = 'HS256'
    ACCESS_TOKEN_EXPIRE_DAYS: int = 7

    CORS_ORIGINS: List[str] = ['*']
    CORS_ALLOW_CREDENTIALS: bool = True
    CORS_ALLOW_METHODS: List[str] = ['*']
    CORS_ALLOW_HEADERS: List[str] = ['*']

    UPLOAD_DIR: str = os.path.join(PROJECT_ROOT, 'uploads')
    SANDBOX_SKILL_DIR: str = 'sandbox'
    PRODUCTION_SKILL_DIR: str = 'production'
    MAX_FILE_SIZE: int = 100 * 1024 * 1024
    ALLOWED_EXTENSIONS: List[str] = ['.zip']

    ADMIN_WORK_ID: str = 'admin'
    ADMIN_NAME: str = 'Super Admin'
    ADMIN_PASSWORD: str = 'admin'

    OPENCLAW_GATEWAY_URL: str = 'ws://localhost:18789'
    OPENCLAW_GATEWAY_TOKEN: str = ''
    OPENCLAW_AUTH_MODE: str = 'token'
    OPENCLAW_SKILLS_DIR: str = os.path.join(PROJECT_ROOT, 'openclaw-workspace', 'skills')
    OPENCLAW_SESSIONS_DIR: str = os.path.join(PROJECT_ROOT, 'openclaw-workspace', 'sessions')
    BIGMODEL_API_KEY: str = ''

    class Config:
        env_file = '.env'
        env_file_encoding = 'utf-8'
        case_sensitive = True

    def get_database_url(self) -> str:
        """Build the SQLAlchemy database URL from discrete fields."""
        if self.DATABASE_URL:
            return self.DATABASE_URL

        from urllib.parse import quote_plus

        return (
            f'mysql+pymysql://{self.DATABASE_USER}:{quote_plus(self.DATABASE_PASSWORD)}'
            f'@{self.DATABASE_HOST}:{self.DATABASE_PORT}/{self.DATABASE_NAME}?charset=utf8mb4'
        )


settings = Settings()
