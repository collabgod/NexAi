"""
数据库连接和初始化
支持 SQLite / PostgreSQL 多数据库
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from models import Base, User
from datetime import datetime
from typing import Generator
from config import settings

# 从配置中获取数据库URL
DATABASE_URL = settings.database_url

# 根据数据库类型配置引擎参数
engine_kwargs = {
    "echo": False  # 生产环境设为False
}

# SQLite特有配置
if DATABASE_URL.startswith("sqlite"):
    engine_kwargs["connect_args"] = {"check_same_thread": False}
# PostgreSQL优化配置
elif DATABASE_URL.startswith("postgresql"):
    engine_kwargs["pool_size"] = 5  # 连接池大小
    engine_kwargs["max_overflow"] = 10  # 最大溢出连接数
    engine_kwargs["pool_pre_ping"] = True  # 连接健康检查
    engine_kwargs["pool_recycle"] = 3600  # 连接回收时间（1小时）

# 创建引擎
engine = create_engine(DATABASE_URL, **engine_kwargs)

# 创建会话工厂
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def init_db():
    """初始化数据库，创建所有表"""
    from logger import logger
    
    Base.metadata.create_all(bind=engine)
    
    # 创建默认管理员账号（如果不存在）
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.username == "admin").first()
        if not admin:
            admin = User(
                username="admin",
                hashed_password=User.get_password_hash("admin123"),
                local_balance=99999,
                company_balance=0,
                is_admin=True,
                is_unlimited=True,
                last_reset_month=datetime.now().strftime("%Y-%m")
            )
            db.add(admin)
            db.commit()
            logger.info("   ├─ 默认管理员: admin / admin123")
    finally:
        db.close()

def get_db() -> Generator[Session, None, None]:
    """获取数据库会话（依赖注入）"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def check_monthly_reset(db: Session, user: User):
    """检查并执行月度积分重置"""
    if user.is_admin or user.is_unlimited:
        return  # 管理员和无限用户不重置
    
    current_month = datetime.now().strftime("%Y-%m")
    if user.last_reset_month != current_month:
        user.local_balance = 1000  # MONTHLY_QUOTA
        user.last_reset_month = current_month
        db.commit()
