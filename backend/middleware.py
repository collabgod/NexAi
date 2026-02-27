"""
FastAPI中间件
记录请求日志、性能监控
"""
import time
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from logger import log_request, logger

class LoggingMiddleware(BaseHTTPMiddleware):
    """记录所有HTTP请求"""
    
    async def dispatch(self, request: Request, call_next):
        # 记录开始时间
        start_time = time.time()
        
        # 获取用户ID（如果已登录）
        user_id = getattr(request.state, "user_id", None)
        
        # 处理请求
        try:
            response = await call_next(request)
            duration = time.time() - start_time
            
            # 记录请求日志
            log_request(
                method=request.method,
                path=request.url.path,
                status=response.status_code,
                duration=duration,
                user_id=user_id
            )
            
            # 添加响应头
            response.headers["X-Process-Time"] = f"{duration:.3f}"
            return response
            
        except Exception as e:
            duration = time.time() - start_time
            logger.error(
                f"Request failed: {request.method} {request.url.path} | "
                f"Duration: {duration:.3f}s | Error: {str(e)}",
                exc_info=True
            )
            raise
