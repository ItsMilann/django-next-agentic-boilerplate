from rest_framework.response import Response


def success_response(data=None, message="Success", status=200, **kwargs):
    return Response(
        {"success": True, "message": message, "data": data}, status=status, **kwargs
    )


def error_response(message="An error occurred", errors=None, status=400, **kwargs):
    return Response(
        {"success": False, "message": message, "errors": errors or {}},
        status=status,
        **kwargs,
    )
