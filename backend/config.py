"""
应用配置管理
使用 pydantic-settings 进行类型安全的配置管理
"""
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List
import os

class Settings(BaseSettings):
    """应用配置类"""
    
    # Gemini 3 Pro Image Preview API配置
    gemini_api_key: str  # 必须在 .env 中设置
    gemini_base_url: str = "https://www.dmxapi.cn/v1beta/models/gemini-3-pro-image-preview:generateContent"
    gemini_model: str = "gemini-3-pro-image-preview"
    
    # LibLib API配置
    liblib_ak: str  # 必须在 .env 中设置
    liblib_sk: str  # 必须在 .env 中设置
    
    # JWT配置
    jwt_secret: str  # 必须在 .env 中设置，生产环境请使用强密码
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 10080  # 7天 (7 * 24 * 60)
    
    # 数据库配置
    # 开发环境示例: sqlite:///./nexai.db
    # 生产环境示例: postgresql://user:password@localhost:5432/nexai
    database_url: str = "sqlite:///./nexai.db"
    
    # 管理员配置
    admin_username: str = "admin"
    admin_password: str  # 必须在 .env 中设置
    admin_email: str = "admin@nexai.com"
    
    # CORS
    cors_origins: str = "http://localhost:5173,http://localhost:3000"
    
    # 积分系统
    monthly_quota: int = 1000
    default_quota: int = 1000
    cost_per_task: int = 100
    
    # 环境
    env: str = "development"
    
    # 限流配置
    rate_limit_generate: str = "10/minute"
    rate_limit_login: str = "5/minute"
    rate_limit_register: str = "3/minute"
    rate_limit_default: str = "100/minute"
    
    # MinIO/S3 对象存储配置
    storage_mode: str = "minio"  # "minio" 或 "s3" 或 "local"
    minio_endpoint: str = "localhost:9000"  # MinIO服务地址
    minio_access_key: str = "admin"  # MinIO访问密钥
    minio_secret_key: str = "password123"  # MinIO密钥
    minio_bucket: str = "nexai-images"  # 存储桶名称
    minio_secure: bool = False  # 是否使用HTTPS
    
    # 云存储配置（生产环境）
    s3_endpoint: str = ""  # S3/OSS端点
    s3_access_key: str = ""
    s3_secret_key: str = ""
    s3_bucket: str = ""
    s3_region: str = "us-east-1"
    
    @property
    def is_production(self) -> bool:
        """判断是否为生产环境"""
        return self.env == "production"
    
    @property
    def cors_origins_list(self) -> List[str]:
        """将CORS origins字符串转为列表"""
        return [origin.strip() for origin in self.cors_origins.split(",")]
    
    def validate_production_storage(self):
        """生产环境存储配置验证"""
        if self.env != "production":
            return
        
        # 生产环境禁止使用本地存储
        if self.storage_mode == "local":
            raise ValueError(
                "\n" + "="*60 + "\n"
                "⛔ 生产环境禁止使用本地存储！\n"
                "本地存储不支持多服务器部署和容器化，存在数据丢失风险。\n\n"
                "请配置 MinIO 或 S3：\n"
                "  方案1 - 使用MinIO：\n"
                "    storage_mode=minio\n"
                "    minio_endpoint=your-minio-server:9000\n"
                "    minio_access_key=your-access-key\n"
                "    minio_secret_key=your-secret-key\n\n"
                "  方案2 - 使用S3/OSS：\n"
                "    storage_mode=s3\n"
                "    s3_endpoint=your-s3-endpoint\n"
                "    s3_access_key=your-access-key\n"
                "    s3_secret_key=your-secret-key\n"
                "="*60
            )
        
        # MinIO配置验证
        if self.storage_mode == "minio":
            if not self.minio_endpoint or self.minio_endpoint == "localhost:9000":
                raise ValueError(
                    "⚠️ 生产环境不应使用 localhost 的 MinIO\n"
                    "请配置真实的 MinIO 服务器地址，例如：\n"
                    "  minio_endpoint=minio.yourdomain.com:9000"
                )
            
            if self.minio_access_key == "admin" or self.minio_secret_key == "password123":
                raise ValueError(
                    "⚠️ 生产环境不应使用默认的 MinIO 密钥\n"
                    "请修改为安全的访问密钥和密钥"
                )
        
        # S3配置验证
        if self.storage_mode == "s3":
            if not self.s3_endpoint or not self.s3_access_key or not self.s3_secret_key:
                raise ValueError(
                    "⚠️ S3 存储模式需要配置完整的连接信息：\n"
                    "  s3_endpoint, s3_access_key, s3_secret_key, s3_bucket"
                )
    
    model_config = SettingsConfigDict(
        env_file=os.path.join(os.path.dirname(__file__), ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore"
    )

# 全局配置实例
settings = Settings()

# 在启动时验证配置
def validate_config():
    """验证关键配置是否存在"""
    from logger import logger
    logger.info("✅ 配置加载成功")
    logger.info(f"   环境: {settings.env}")
    logger.info(f"   数据库: {settings.database_url}")
    logger.info(f"   Gemini 模型: {settings.gemini_model}")
    logger.info(f"   CORS源: {len(settings.cors_origins_list)} 个")
    logger.info(f"   存储模式: {settings.storage_mode}")
    
    # JWT密钥安全性检查
    if settings.env == "production":
        weak_secrets = [
            "your_jwt_secret_key_change_this_in_production",
            "nexai-secret-key-change-in-production-2026",
            "change_this_secret_key"
        ]
        if settings.jwt_secret in weak_secrets:
            raise ValueError(
                "\n" + "="*60 + "\n"
                "⛔ 生产环境禁止使用默认JWT密钥！\n"
                "这会导致严重的安全漏洞。\n\n"
                "请在 .env 中设置强随机密钥：\n"
                "  生成方法：python -c \"import secrets; print(secrets.token_urlsafe(32))\"\n"
                "  然后设置：JWT_SECRET=生成的密钥\n"
                "="*60
            )
        logger.info("✅ JWT密钥安全性验证通过")
    
    # 生产环境存储配置验证
    try:
        settings.validate_production_storage()
        if settings.env == "production":
            logger.info("✅ 生产环境存储配置验证通过")
    except ValueError as e:
        logger.error(str(e))
        raise

if __name__ == "__main__":
    validate_config()
