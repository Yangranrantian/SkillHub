"""
安全相关模块
包含密码哈希、JWT Token 生成和验证
"""
from datetime import datetime, timedelta
from typing import Optional, Dict, Any
import hashlib
import jwt
from fastapi import HTTPException, Header
from app.core.config import settings


def hash_password(password: str) -> str:
    """SHA256 密码哈希"""
    return hashlib.sha256(password.encode()).hexdigest()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """验证密码"""
    return hash_password(plain_password) == hashed_password


def create_access_token(user_id: str, role: str, expires_delta: Optional[timedelta] = None) -> str:
    """创建 JWT Token"""
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(days=settings.ACCESS_TOKEN_EXPIRE_DAYS)
    
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": expire
    }
    
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> Dict[str, Any]:
    """解码 JWT Token"""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token已过期")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="无效Token")


def get_current_user(authorization: Optional[str] = Header(None)) -> Dict[str, str]:
    """获取当前用户（必须登录）"""
    if not authorization:
        raise HTTPException(
            status_code=401, 
            detail="未授权", 
            headers={"WWW-Authenticate": "Bearer"}
        )
    
    try:
        scheme, token = authorization.split()
        if scheme.lower() != "bearer":
            raise HTTPException(
                status_code=401, 
                detail="无效认证方案", 
                headers={"WWW-Authenticate": "Bearer"}
            )
        
        payload = decode_token(token)
        return {"work_id": payload["user_id"], "role": payload["role"]}
    except ValueError:
        raise HTTPException(
            status_code=401, 
            detail="无效认证头", 
            headers={"WWW-Authenticate": "Bearer"}
        )


def get_optional_user(authorization: Optional[str] = Header(None)) -> Optional[Dict[str, str]]:
    """获取当前用户（可选登录）"""
    if not authorization:
        return None
    
    try:
        return get_current_user(authorization)
    except HTTPException:
        return None


def require_role(current_user: Dict[str, str], allowed_roles: list) -> None:
    """检查用户角色权限"""
    if current_user["role"] not in allowed_roles:
        raise HTTPException(status_code=403, detail="权限不足")
