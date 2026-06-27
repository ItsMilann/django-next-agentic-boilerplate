import logging

from rest_framework import status
from rest_framework.views import exception_handler

from .responses import error_response

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is not None:
        message = "Validation failed" if response.status_code == 400 else str(exc)
        return error_response(message=message, errors=response.data, status=response.status_code)

    logger.exception("Unhandled API exception", exc_info=exc)
    return error_response(
        message="Internal server error", status=status.HTTP_500_INTERNAL_SERVER_ERROR
    )
