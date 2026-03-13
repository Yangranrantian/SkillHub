"""
自定义异常类
"""
from fastapi import HTTPException, status


class BusinessException(HTTPException):
    """业务异常基类"""
    def __init__(self, detail: str, status_code: int = status.HTTP_400_BAD_REQUEST):
        super().__init__(status_code=status_code, detail=detail)


class NotFoundException(BusinessException):
    """资源不存在异常"""
    def __init__(self, resource: str = "资源"):
        super().__init__(
            detail=f"{resource}不存在",
            status_code=status.HTTP_404_NOT_FOUND
        )


class AlreadyExistsException(BusinessException):
    """资源已存在异常"""
    def __init__(self, resource: str = "资源"):
        super().__init__(
            detail=f"{resource}已存在",
            status_code=status.HTTP_409_CONFLICT
        )


class PermissionDeniedException(BusinessException):
    """权限不足异常"""
    def __init__(self, detail: str = "权限不足"):
        super().__init__(
            detail=detail,
            status_code=status.HTTP_403_FORBIDDEN
        )


class ValidationException(BusinessException):
    """数据验证异常"""
    pass


class AuthenticationException(BusinessException):
    """认证异常"""
    def __init__(self, detail: str = "认证失败"):
        super().__init__(
            detail=detail,
            status_code=status.HTTP_401_UNAUTHORIZED
        )
