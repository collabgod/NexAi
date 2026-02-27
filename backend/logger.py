"""
结构化日志系统
支持文件轮转、日志级别、格式化输出
"""
import logging
from logging.handlers import RotatingFileHandler
import sys
import os
from pathlib import Path
import time

# 创建logs目录
Path("logs").mkdir(exist_ok=True)

def setup_logger(name: str = "nexai", level: str = "INFO"):
    """
    设置应用日志
    
    Args:
        name: logger名称
        level: 日志级别 (DEBUG/INFO/WARNING/ERROR/CRITICAL)
    """
    logger = logging.getLogger(name)
    logger.setLevel(getattr(logging, level.upper()))
    
    # 避免重复添加handler
    if logger.handlers:
        return logger
    
    # 日志格式
    detailed_formatter = logging.Formatter(
        '[%(asctime)s] %(levelname)-8s %(name)s:%(lineno)d - %(message)s',
        datefmt='%Y-%m-%d %H:%M:%S'
    )
    
    simple_formatter = logging.Formatter(
        '%(levelname)s: %(message)s'
    )
    
    # 1. 文件处理器 - 所有日志
    file_handler = RotatingFileHandler(
        'logs/app.log',
        maxBytes=10*1024*1024,  # 10MB
        backupCount=5,
        encoding='utf-8'
    )
    file_handler.setLevel(logging.DEBUG)
    file_handler.setFormatter(detailed_formatter)
    logger.addHandler(file_handler)
    
    # 2. 文件处理器 - 仅错误日志
    error_handler = RotatingFileHandler(
        'logs/error.log',
        maxBytes=10*1024*1024,
        backupCount=10,
        encoding='utf-8'
    )
    error_handler.setLevel(logging.ERROR)
    error_handler.setFormatter(detailed_formatter)
    logger.addHandler(error_handler)
    
    # 3. 控制台处理器 - 开发环境
    if os.getenv("ENV", "development") == "development":
        console_handler = logging.StreamHandler(sys.stdout)
        console_handler.setLevel(logging.INFO)
        console_handler.setFormatter(simple_formatter)
        logger.addHandler(console_handler)
    
    return logger

# 全局logger实例
logger = setup_logger()

# 便捷函数
def log_request(method: str, path: str, status: int, duration: float, user_id: int = None):
    """记录HTTP请求"""
    logger.info(
        f"Request: {method} {path} | Status: {status} | "
        f"Duration: {duration:.3f}s | User: {user_id or 'Anonymous'}"
    )

def log_error(error: Exception, context: dict = None):
    """记录错误及上下文"""
    logger.error(
        f"Error: {type(error).__name__}: {str(error)}",
        extra={"context": context},
        exc_info=True
    )

def log_api_call(service: str, action: str, success: bool, duration: float = None):
    """记录外部API调用"""
    status = "✅ Success" if success else "❌ Failed"
    msg = f"API Call: {service}.{action} | {status}"
    if duration:
        msg += f" | Duration: {duration:.3f}s"
    
    if success:
        logger.info(msg)
    else:
        logger.warning(msg)
