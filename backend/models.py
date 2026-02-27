"""
数据库模型定义
"""
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text, JSON, Index
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
from datetime import datetime
import hashlib
import secrets
from passlib.context import CryptContext

# 密码加密上下文（使用bcrypt）
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

Base = declarative_base()

class User(Base):
    """用户模型"""
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, nullable=False, index=True)
    hashed_password = Column(String(200), nullable=False)
    local_balance = Column(Integer, default=1000)  # 本地积分（每月重置）
    company_balance = Column(Integer, default=0)   # 公司积分（LibLib官方余额）
    last_reset_month = Column(String(7), default="")  # 上次重置月份 "YYYY-MM"
    is_admin = Column(Boolean, default=False)  # 是否管理员
    is_unlimited = Column(Boolean, default=False)  # 是否无限积分
    created_at = Column(DateTime, default=datetime.now)
    
    # 关系
    usage_logs = relationship("UsageLog", back_populates="user")
    
    def verify_password(self, password: str) -> bool:
        """验证密码（兼容旧密码格式）"""
        try:
            # 优先尝试新格式（bcrypt）
            if self.hashed_password.startswith('$2b$') or self.hashed_password.startswith('$2a$'):
                return pwd_context.verify(password, self.hashed_password)
            
            # 兼容旧格式（SHA256 + salt）
            if '$' in self.hashed_password:
                salt, stored_hash = self.hashed_password.split('$', 1)
                password_hash = hashlib.sha256((password + salt).encode()).hexdigest()
                return password_hash == stored_hash
            
            return False
        except Exception:
            return False
    
    @staticmethod
    def get_password_hash(password: str) -> str:
        """生成密码哈希（使用bcrypt）"""
        return pwd_context.hash(password)
    
    def upgrade_password(self, password: str) -> bool:
        """升级旧密码格式到新格式（bcrypt）"""
        try:
            # 检查是否为旧格式
            if not (self.hashed_password.startswith('$2b$') or self.hashed_password.startswith('$2a$')):
                # 升级为新格式
                self.hashed_password = self.get_password_hash(password)
                return True
            return False
        except Exception:
            return False
    
    def to_dict(self):
        """转换为字典"""
        return {
            "id": self.id,
            "username": self.username,
            "local_balance": "不限制" if (self.is_admin or self.is_unlimited) else self.local_balance,
            "company_balance": self.company_balance,
            "is_admin": self.is_admin,
            "is_unlimited": self.is_unlimited,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }


class UsageLog(Base):
    """使用记录模型"""
    __tablename__ = "usage_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    action = Column(String(50), nullable=False)  # submit, complete, failed
    local_cost = Column(Integer, default=0)  # 本地积分消耗
    company_cost = Column(Integer, default=0)  # 公司积分消耗
    task_id = Column(String(100))  # LibLib任务ID
    model_type = Column(String(50), default="nano-banana")  # 使用的模型类型
    timestamp = Column(DateTime, default=datetime.now, index=True)
    
    # 复合索引：提升按用户查询使用记录的性能
    __table_args__ = (
        Index('idx_user_timestamp', 'user_id', 'timestamp'),
    )
    
    # 关系
    user = relationship("User", back_populates="usage_logs")
    
    def to_dict(self):
        """转换为字典"""
        return {
            "id": self.id,
            "user_id": self.user_id,
            "username": self.user.username if self.user else None,
            "action": self.action,
            "local_cost": self.local_cost,
            "company_cost": self.company_cost,
            "task_id": self.task_id,
            "model_type": self.model_type,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None
        }


class Conversation(Base):
    """对话模型"""
    __tablename__ = "conversations"
    
    id = Column(String(100), primary_key=True, index=True)  # 对话ID
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(200), nullable=False)  # 对话标题
    messages = Column(Text, nullable=False)  # JSON格式的消息列表
    created_at = Column(DateTime, default=datetime.now, index=True)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)
    
    # 复合索引：提升按用户查询对话列表的性能
    __table_args__ = (
        Index('idx_user_created', 'user_id', 'created_at'),
    )
    
    # 关系
    user = relationship("User")
    
    def to_dict(self):
        """转换为字典"""
        import json
        return {
            "id": self.id,
            "user_id": self.user_id,
            "title": self.title,
            "messages": json.loads(self.messages) if self.messages else [],
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None
        }


class Project(Base):
    """项目模型 - 每个用户独立的Canvas项目"""
    __tablename__ = "projects"
    
    id = Column(String(100), primary_key=True, index=True)  # 项目ID
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    name = Column(String(200), nullable=False)  # 项目名称
    thumbnail_url = Column(String(500))  # 缩略图URL（MinIO）
    canvas_data_url = Column(String(500))  # 画布数据URL（MinIO）
    state_url = Column(String(500))  # 项目状态URL（MinIO）
    created_at = Column(DateTime, default=datetime.now, index=True)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)
    
    # 复合索引：提升按用户查询项目列表的性能
    __table_args__ = (
        Index('idx_user_created', 'user_id', 'created_at'),
        Index('idx_user_updated', 'user_id', 'updated_at'),
    )
    
    # 关系
    user = relationship("User")
    
    def to_dict(self):
        """转换为字典"""
        return {
            "id": self.id,
            "user_id": self.user_id,
            "name": self.name,
            "thumbnail": self.thumbnail_url,
            "canvasDataUrl": self.canvas_data_url,
            "stateUrl": self.state_url,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None
        }
