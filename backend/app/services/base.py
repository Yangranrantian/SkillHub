"""
基础服务类
"""
from typing import TypeVar, Generic, Type, List, Optional
from sqlalchemy.orm import Session
from app.repositories.base import BaseRepository

ModelType = TypeVar("ModelType")


class BaseService(Generic[ModelType]):
    """基础服务类"""
    
    def __init__(self, repository: BaseRepository):
        self.repository = repository
    
    def get(self, db: Session, id: int) -> Optional[ModelType]:
        """根据 ID 获取"""
        return self.repository.get_by_id(db, id)
    
    def get_all(self, db: Session, skip: int = 0, limit: int = 100) -> List[ModelType]:
        """获取所有"""
        return self.repository.get_all(db, skip, limit)
    
    def create(self, db: Session, obj_in: dict) -> ModelType:
        """创建"""
        return self.repository.create(db, obj_in)
    
    def update(self, db: Session, id: int, obj_in: dict) -> Optional[ModelType]:
        """更新"""
        db_obj = self.repository.get_by_id(db, id)
        if not db_obj:
            return None
        return self.repository.update(db, db_obj, obj_in)
    
    def delete(self, db: Session, id: int) -> bool:
        """删除"""
        return self.repository.delete(db, id)
    
    def count(self, db: Session) -> int:
        """统计"""
        return self.repository.count(db)
