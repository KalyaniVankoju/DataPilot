import pytest
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app
from app.dependencies import get_db
from app.models import User
from app.routers import auth_router


@pytest.fixture
def mock_db():
    return MagicMock()


@pytest.fixture
def client(mock_db):
    app.dependency_overrides[get_db] = lambda: mock_db

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


@pytest.fixture
def mock_google_token(monkeypatch):
    def fake_verify(token, request, audience):
        return {
            "iss": "https://accounts.google.com",
            "sub": "google-user-123",
            "email": "newuser@gmail.com",
            "email_verified": True,
        }

    monkeypatch.setattr(
        auth_router.id_token,
        "verify_oauth2_token",
        fake_verify,
    )

    monkeypatch.setattr(
        auth_router,
        "GoogleRequest",
        lambda: object(),
    )


@pytest.fixture
def authenticated_user():
    return User(
        user_id=uuid4(),
        username="existinguser",
        email="newuser@gmail.com",
        hashed_password="existing-password-hash",
        is_active=True,
    )


# --------------------------------------------------
# GOOGLE LOGIN TESTS
# --------------------------------------------------

def test_google_login_creates_new_user(
    client,
    mock_db,
    mock_google_token,
    monkeypatch,
):
    monkeypatch.setenv(
        "GOOGLE_CLIENT_ID",
        "test-client-id",
    )

    mock_db.scalar.side_effect = [
        None,
        None,
        None,
    ]

    response = client.post(
        "/auth/google",
        json={"credential": "valid-google-token"},
    )

    assert response.status_code == 200

    data = response.json()

    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "newuser@gmail.com"

    assert mock_db.add.call_count == 2
    mock_db.commit.assert_called_once()


def test_google_login_existing_linked_account(
    client,
    mock_db,
    mock_google_token,
    monkeypatch,
):
    monkeypatch.setenv(
        "GOOGLE_CLIENT_ID",
        "test-client-id",
    )

    linked_account = SimpleNamespace(
        user_id=uuid4()
    )

    existing_user = User(
        username="existinguser",
        email="newuser@gmail.com",
        hashed_password=None,
        is_active=True,
    )

    mock_db.scalar.return_value = linked_account
    mock_db.get.return_value = existing_user

    response = client.post(
        "/auth/google",
        json={"credential": "valid-google-token"},
    )

    assert response.status_code == 200
    assert response.json()["user"]["email"] == "newuser@gmail.com"

    mock_db.add.assert_not_called()
    mock_db.commit.assert_not_called()


def test_google_login_invalid_token(
    client,
    monkeypatch,
):
    monkeypatch.setenv(
        "GOOGLE_CLIENT_ID",
        "test-client-id",
    )

    def invalid_token(*args, **kwargs):
        raise ValueError("Invalid token")

    monkeypatch.setattr(
        auth_router.id_token,
        "verify_oauth2_token",
        invalid_token,
    )

    response = client.post(
        "/auth/google",
        json={"credential": "invalid-token"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == (
        "Invalid Google authentication credential."
    )


def test_google_login_existing_email_conflict(
    client,
    mock_db,
    mock_google_token,
    monkeypatch,
):
    monkeypatch.setenv(
        "GOOGLE_CLIENT_ID",
        "test-client-id",
    )

    existing_user = User(
        username="existinguser",
        email="newuser@gmail.com",
        hashed_password="existing-password-hash",
        is_active=True,
    )

    mock_db.scalar.side_effect = [
        None,
        existing_user,
    ]

    response = client.post(
        "/auth/google",
        json={"credential": "valid-google-token"},
    )

    assert response.status_code == 409
    assert "existing login method" in response.json()["detail"]

    mock_db.add.assert_not_called()
    mock_db.commit.assert_not_called()


def test_google_login_inactive_linked_account(
    client,
    mock_db,
    mock_google_token,
    monkeypatch,
):
    monkeypatch.setenv(
        "GOOGLE_CLIENT_ID",
        "test-client-id",
    )

    linked_account = SimpleNamespace(
        user_id=uuid4()
    )

    inactive_user = User(
        username="inactiveuser",
        email="newuser@gmail.com",
        hashed_password=None,
        is_active=False,
    )

    mock_db.scalar.return_value = linked_account
    mock_db.get.return_value = inactive_user

    response = client.post(
        "/auth/google",
        json={"credential": "valid-google-token"},
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "This account is unavailable."


# --------------------------------------------------
# GOOGLE ACCOUNT LINKING TESTS
# --------------------------------------------------

def test_google_link_success(
    client,
    mock_db,
    mock_google_token,
    authenticated_user,
    monkeypatch,
):
    monkeypatch.setenv(
        "GOOGLE_CLIENT_ID",
        "test-client-id",
    )

    app.dependency_overrides[
        auth_router.get_current_user
    ] = lambda: authenticated_user

    mock_db.scalar.side_effect = [
        None,  # Google identity is not linked
        None,  # User has no existing Google account
    ]

    response = client.post(
        "/auth/google/link",
        json={"credential": "valid-google-token"},
    )

    assert response.status_code == 200
    assert response.json()["message"] == (
        "Google account linked successfully."
    )

    mock_db.add.assert_called_once()
    mock_db.commit.assert_called_once()

    linked_account = mock_db.add.call_args.args[0]

    assert linked_account.provider == "google"
    assert linked_account.provider_user_id == "google-user-123"
    assert linked_account.user_id == authenticated_user.user_id


def test_google_link_already_linked_same_user(
    client,
    mock_db,
    mock_google_token,
    authenticated_user,
    monkeypatch,
):
    monkeypatch.setenv(
        "GOOGLE_CLIENT_ID",
        "test-client-id",
    )

    app.dependency_overrides[
        auth_router.get_current_user
    ] = lambda: authenticated_user

    existing_link = SimpleNamespace(
        user_id=authenticated_user.user_id
    )

    mock_db.scalar.return_value = existing_link

    response = client.post(
        "/auth/google/link",
        json={"credential": "valid-google-token"},
    )

    assert response.status_code == 200
    assert response.json()["message"] == (
        "Google account is already linked."
    )

    mock_db.add.assert_not_called()
    mock_db.commit.assert_not_called()


def test_google_link_rejects_identity_linked_to_another_user(
    client,
    mock_db,
    mock_google_token,
    authenticated_user,
    monkeypatch,
):
    monkeypatch.setenv(
        "GOOGLE_CLIENT_ID",
        "test-client-id",
    )

    app.dependency_overrides[
        auth_router.get_current_user
    ] = lambda: authenticated_user

    existing_link = SimpleNamespace(
        user_id=uuid4()
    )

    mock_db.scalar.return_value = existing_link

    response = client.post(
        "/auth/google/link",
        json={"credential": "valid-google-token"},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "This Google account is already linked to another DataPilot account."
    )

    mock_db.add.assert_not_called()
    mock_db.commit.assert_not_called()


def test_google_link_rejects_second_google_account(
    client,
    mock_db,
    mock_google_token,
    authenticated_user,
    monkeypatch,
):
    monkeypatch.setenv(
        "GOOGLE_CLIENT_ID",
        "test-client-id",
    )

    app.dependency_overrides[
        auth_router.get_current_user
    ] = lambda: authenticated_user

    existing_user_google_account = SimpleNamespace(
        user_id=authenticated_user.user_id
    )

    mock_db.scalar.side_effect = [
        None,  # Requested Google identity is not linked
        existing_user_google_account,
    ]

    response = client.post(
        "/auth/google/link",
        json={"credential": "valid-google-token"},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "A Google account is already linked to this DataPilot account."
    )

    mock_db.add.assert_not_called()
    mock_db.commit.assert_not_called()


def test_google_link_rejects_different_email(
    client,
    mock_db,
    authenticated_user,
    monkeypatch,
):
    monkeypatch.setenv(
        "GOOGLE_CLIENT_ID",
        "test-client-id",
    )

    app.dependency_overrides[
        auth_router.get_current_user
    ] = lambda: authenticated_user

    def different_email_token(token, request, audience):
        return {
            "iss": "https://accounts.google.com",
            "sub": "different-google-user",
            "email": "anotheruser@gmail.com",
            "email_verified": True,
        }

    monkeypatch.setattr(
        auth_router.id_token,
        "verify_oauth2_token",
        different_email_token,
    )

    monkeypatch.setattr(
        auth_router,
        "GoogleRequest",
        lambda: object(),
    )

    response = client.post(
        "/auth/google/link",
        json={"credential": "valid-google-token"},
    )

    assert response.status_code == 403
    assert response.json()["detail"] == (
        "The Google email must match your DataPilot account email."
    )

    mock_db.add.assert_not_called()
    mock_db.commit.assert_not_called()