from django.db import connection
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from .responses import error_response, success_response


class HealthCheckView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception:
            return error_response("Service unavailable", status=503)
        return success_response({"status": "healthy"})
