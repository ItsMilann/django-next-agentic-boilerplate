import pytest
from django.urls import reverse

from apps.users.models import User


@pytest.mark.django_db
def test_register_returns_access_and_httponly_refresh_cookie(api_client, monkeypatch):
    monkeypatch.setattr("apps.users.tasks.send_welcome_email.delay", lambda *_: None)
    response = api_client.post(
        reverse("register"),
        {"email": "ada@example.com", "password": "CorrectHorse9!", "first_name": "Ada", "last_name": "Lovelace"},
        format="json",
    )
    assert response.status_code == 201
    assert response.data["data"]["access"]
    assert response.cookies["refresh_token"]["httponly"]
    assert User.objects.filter(email="ada@example.com").exists()


@pytest.mark.django_db
def test_me_requires_authentication(api_client):
    response = api_client.get("/api/v1/users/me/")
    assert response.status_code == 401
    assert response.data["success"] is False
