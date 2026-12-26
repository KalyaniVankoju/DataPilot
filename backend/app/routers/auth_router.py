import logging
import os
import re
from datetime import datetime, timedelta, timezone
import hashlib
import secrets
from sqlalchemy import update
from fastapi import APIRouter, Depends, HTTPException, status
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import id_token
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import create_access_token, hash_password, verify_password
from app.dependencies import get_current_user, get_db
from app.models import OAuthAccount, PendingEmailVerification, User,PasswordResetToken
from app.schemas import (
    AuthResponse,
    GoogleOAuthRequest,
    LoginRequest,
    RegisterRequest,
    RegistrationStartResponse,
    ResendVerificationRequest,
    UserResponse,
    VerifyEmailRequest,
    ForgotPasswordRequest,
    MessageResponse,
    ResetPasswordRequest,
)
from app.services.email_service import (
    send_password_reset_email,
    send_verification_email,
)
from app.services.otp_service import (
    OTP_EXPIRY_MINUTES,
    OTP_MAX_ATTEMPTS,
    OTP_RESEND_COOLDOWN_SECONDS,
    generate_otp,
    hash_otp,
    verify_otp,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def build_auth_response(user: User) -> AuthResponse:
    return AuthResponse(
        access_token=create_access_token(str(user.user_id)),
        token_type="bearer",
        user=UserResponse(
            user_id=str(user.user_id),
            username=user.username,
            email=user.email,
        ),
    )


def generate_google_username(email: str, google_sub: str, db: Session) -> str:
    local_part = email.split("@")[0].lower()

    base_username = re.sub(
        r"[^a-z0-9_.-]",
        "_",
        local_part,
    ).strip("._-")

    if len(base_username) < 3:
        base_username = f"user_{google_sub[:8]}"

    base_username = base_username[:80]

    username = base_username
    suffix = 1

    while db.scalar(
        select(User.user_id).where(User.username == username)
    ):
        username = f"{base_username[:90]}_{suffix}"
        suffix += 1

    return username


@router.post(
    "/register",
    response_model=RegistrationStartResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def register(
    request: RegisterRequest,
    db: Session = Depends(get_db),
):
    existing_user = db.scalar(
        select(User).where(
            or_(
                User.email == request.email,
                User.username == request.username,
            )
        )
    )

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="An account with this email or username already exists.",
        )

    pending_email = db.scalar(
        select(PendingEmailVerification).where(
            PendingEmailVerification.email == request.email
        )
    )

    pending_username = db.scalar(
        select(PendingEmailVerification).where(
            PendingEmailVerification.username == request.username
        )
    )

    if (
        pending_email
        and pending_username
        and pending_email.verification_id != pending_username.verification_id
    ):
        raise HTTPException(
            status_code=409,
            detail="This username or email is already being registered.",
        )

    pending = pending_email or pending_username
    now = datetime.now(timezone.utc)

    if pending:
        if pending.email != request.email:
            raise HTTPException(
                status_code=409,
                detail="This username is already being registered.",
            )

        elapsed = (now - pending.last_sent_at).total_seconds()

        if elapsed < OTP_RESEND_COOLDOWN_SECONDS:
            raise HTTPException(
                status_code=429,
                detail="Please wait before requesting another verification code.",
            )

    otp = generate_otp()

    try:
        if pending is None:
            pending = PendingEmailVerification(
                username=request.username,
                email=request.email,
                hashed_password=hash_password(request.password),
                otp_hash=hash_otp(otp, request.email),
                expires_at=now + timedelta(minutes=OTP_EXPIRY_MINUTES),
                attempts=0,
                last_sent_at=now,
            )
            db.add(pending)
        else:
            pending.username = request.username
            pending.hashed_password = hash_password(request.password)
            pending.otp_hash = hash_otp(otp, request.email)
            pending.expires_at = now + timedelta(minutes=OTP_EXPIRY_MINUTES)
            pending.attempts = 0
            pending.last_sent_at = now

        db.flush()

        send_verification_email(
            email=request.email,
            username=request.username,
            otp=otp,
        )

        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="This username or email is already registered.",
        )

    except Exception:
        logger.exception("Registration failed while sending verification email")
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail="Unable to send the verification email. Please try again later.",
        )

    return RegistrationStartResponse(
        message="Verification code sent to your email.",
        email=request.email,
    )


@router.post(
    "/verify-email",
    response_model=AuthResponse,
)
def verify_email(
    request: VerifyEmailRequest,
    db: Session = Depends(get_db),
):
    pending = db.scalar(
        select(PendingEmailVerification).where(
            PendingEmailVerification.email == request.email
        )
    )

    if pending is None:
        raise HTTPException(
            status_code=404,
            detail="No pending registration found for this email.",
        )

    now = datetime.now(timezone.utc)

    if pending.expires_at <= now:
        db.delete(pending)
        db.commit()

        raise HTTPException(
            status_code=400,
            detail="Verification code expired. Please register again.",
        )

    if pending.attempts >= OTP_MAX_ATTEMPTS:
        db.delete(pending)
        db.commit()

        raise HTTPException(
            status_code=429,
            detail="Too many incorrect attempts. Please register again.",
        )

    if not verify_otp(
        request.otp,
        request.email,
        pending.otp_hash,
    ):
        pending.attempts += 1
        db.commit()

        raise HTTPException(
            status_code=400,
            detail="Invalid verification code.",
        )

    user = User(
        username=pending.username,
        email=pending.email,
        hashed_password=pending.hashed_password,
        is_active=True,
    )

    try:
        db.add(user)
        db.delete(pending)
        db.commit()
        db.refresh(user)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="This username or email is already registered.",
        )

    return build_auth_response(user)


@router.post(
    "/resend-verification",
    response_model=RegistrationStartResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def resend_verification(
    request: ResendVerificationRequest,
    db: Session = Depends(get_db),
):
    pending = db.scalar(
        select(PendingEmailVerification).where(
            PendingEmailVerification.email == request.email
        )
    )

    if pending is None:
        raise HTTPException(
            status_code=404,
            detail="No pending registration found for this email.",
        )

    now = datetime.now(timezone.utc)
    elapsed = (now - pending.last_sent_at).total_seconds()

    if elapsed < OTP_RESEND_COOLDOWN_SECONDS:
        raise HTTPException(
            status_code=429,
            detail="Please wait before requesting another verification code.",
        )

    otp = generate_otp()

    try:
        pending.otp_hash = hash_otp(otp, request.email)
        pending.expires_at = now + timedelta(minutes=OTP_EXPIRY_MINUTES)
        pending.attempts = 0
        pending.last_sent_at = now

        db.flush()

        send_verification_email(
            email=pending.email,
            username=pending.username,
            otp=otp,
        )

        db.commit()

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail="Unable to send the verification email. Please try again later.",
        )

    return RegistrationStartResponse(
        message="A new verification code has been sent.",
        email=pending.email,
    )


@router.post("/login", response_model=AuthResponse)
def login(
    request: LoginRequest,
    db: Session = Depends(get_db),
):
    user = db.scalar(
        select(User).where(User.email == request.email)
    )

    if (
        user is None
        or user.hashed_password is None
        or not verify_password(request.password, user.hashed_password)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is inactive.",
        )

    return build_auth_response(user)


@router.post("/google", response_model=AuthResponse)
def google_login(
    request: GoogleOAuthRequest,
    db: Session = Depends(get_db),
):
    client_id = os.getenv("GOOGLE_CLIENT_ID")

    if not client_id:
        logger.error("GOOGLE_CLIENT_ID is not configured")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google sign-in is currently unavailable.",
        )

    # Verify Google's ID token, including its signature and audience.
    try:
        google_user = id_token.verify_oauth2_token(
            request.credential,
            GoogleRequest(),
            client_id,
        )

    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Google authentication credential.",
        )

    except GoogleAuthError:
        logger.exception("Google token verification service failed")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to verify Google credentials right now.",
        )

    # Explicitly validate the claims used by DataPilot.
    issuer = google_user.get("iss")
    google_sub = google_user.get("sub")
    email = google_user.get("email")
    email_verified = google_user.get("email_verified")

    if (
        issuer not in (
            "accounts.google.com",
            "https://accounts.google.com",
        )
        or not google_sub
        or not email
        or email_verified is not True
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google account information could not be verified.",
        )

    email = email.strip().lower()

    # Check whether this Google identity is already linked.
    oauth_account = db.scalar(
        select(OAuthAccount).where(
            OAuthAccount.provider == "google",
            OAuthAccount.provider_user_id == google_sub,
        )
    )

    if oauth_account:
        user = db.get(User, oauth_account.user_id)

        if user is None or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account is unavailable.",
            )

        return build_auth_response(user)

    # Do not automatically link an existing password account by email.
    existing_user = db.scalar(
        select(User).where(User.email == email)
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "An account with this email already exists. "
                "Please sign in using your existing login method."
            ),
        )

    username = generate_google_username(
        email=email,
        google_sub=google_sub,
        db=db,
    )

    new_user = User(
        username=username,
        email=email,
        hashed_password=None,
        is_active=True,
    )

    new_oauth_account = OAuthAccount(
    provider="google",
    provider_user_id=google_sub,
    user_id=new_user.user_id,
)

    try:
        db.add(new_user)
        db.add(new_oauth_account)
        db.commit()
        db.refresh(new_user)

    except IntegrityError:
        db.rollback()

        # Another request may have created the same Google account.
        existing_oauth = db.scalar(
            select(OAuthAccount).where(
                OAuthAccount.provider == "google",
                OAuthAccount.provider_user_id == google_sub,
            )
        )

        if existing_oauth:
            existing_linked_user = db.get(
                User,
                existing_oauth.user_id,
            )

            if existing_linked_user and existing_linked_user.is_active:
                return build_auth_response(existing_linked_user)

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to create the Google account. Please try again.",
        )

    return build_auth_response(new_user)


@router.post("/google/link")
def link_google_account(
    request: GoogleOAuthRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    client_id = os.getenv("GOOGLE_CLIENT_ID")

    if not client_id:
        logger.error("GOOGLE_CLIENT_ID is not configured")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google account linking is currently unavailable.",
        )

    # Verify Google's ID token.
    try:
        google_user = id_token.verify_oauth2_token(
            request.credential,
            GoogleRequest(),
            client_id,
        )

    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Google authentication credential.",
        )

    except GoogleAuthError:
        logger.exception("Google token verification service failed")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to verify Google credentials right now.",
        )

    # Validate Google identity claims.
    issuer = google_user.get("iss")
    google_sub = google_user.get("sub")
    google_email = google_user.get("email")
    email_verified = google_user.get("email_verified")

    if (
        issuer not in (
            "accounts.google.com",
            "https://accounts.google.com",
        )
        or not google_sub
        or not google_email
        or email_verified is not True
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google account information could not be verified.",
        )

    google_email = google_email.strip().lower()

    # Require the Google identity to match the authenticated DataPilot user.
    if google_email != current_user.email.strip().lower():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "The Google email must match your DataPilot account email."
            ),
        )

    # Check whether this Google identity is already linked.
    existing_google_account = db.scalar(
        select(OAuthAccount).where(
            OAuthAccount.provider == "google",
            OAuthAccount.provider_user_id == google_sub,
        )
    )

    if existing_google_account:
        if existing_google_account.user_id == current_user.user_id:
            return {
                "message": "Google account is already linked."
            }

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This Google account is already linked to another DataPilot account.",
        )

    # Prevent multiple Google identities from being linked to one user.
    existing_user_google_account = db.scalar(
        select(OAuthAccount).where(
            OAuthAccount.provider == "google",
            OAuthAccount.user_id == current_user.user_id,
        )
    )

    if existing_user_google_account:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A Google account is already linked to this DataPilot account.",
        )

    # Create the Google account link.
    oauth_account = OAuthAccount(
        provider="google",
        provider_user_id=google_sub,
        user_id=current_user.user_id,
    )

    try:
        db.add(oauth_account)
        db.commit()

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to link this Google account. Please try again.",
        )

    return {
        "message": "Google account linked successfully."
    }

@router.get("/google/status")
def get_google_connection_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    google_account = db.scalar(
        select(OAuthAccount).where(
            OAuthAccount.user_id == current_user.user_id,
            OAuthAccount.provider == "google",
        )
    )

    return {
        "connected": google_account is not None
    }

@router.get("/me", response_model=UserResponse)
def get_me(
    current_user: User = Depends(get_current_user),
):
    return UserResponse(
        user_id=str(current_user.user_id),
        username=current_user.username,
        email=current_user.email,
    )
RESET_TOKEN_EXPIRY_MINUTES = 30


def hash_reset_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
)

def forgot_password(
    request: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    user = db.scalar(
        select(User).where(User.email == request.email)
    )

    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account found with that email address.",
        )

    frontend_url = os.getenv("FRONTEND_URL", "").rstrip("/")
    if not frontend_url:
        logger.error("FRONTEND_URL is not configured")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password reset is currently unavailable.",
        )

    raw_token = secrets.token_urlsafe(32)
    token_hash = hash_reset_token(raw_token)
    now = datetime.now(timezone.utc)

    try:
        # Invalidate any previous unused reset tokens for this user
        db.execute(
            update(PasswordResetToken)
            .where(
                PasswordResetToken.user_id == user.user_id,
                PasswordResetToken.used.is_(False),
            )
            .values(used=True)
        )

        reset_token = PasswordResetToken(
            user_id=user.user_id,
            token_hash=token_hash,
            expires_at=now + timedelta(minutes=RESET_TOKEN_EXPIRY_MINUTES),
            used=False,
        )
        db.add(reset_token)
        db.flush()

        reset_url = f"{frontend_url}/reset-password?token={raw_token}"

        send_password_reset_email(
            email=user.email,
            username=user.username,
            reset_url=reset_url,
        )

        db.commit()

    except Exception:
        logger.exception("Failed to process password reset request")
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to send the reset email right now. Please try again later.",
        )

    return MessageResponse(
        message="Password reset link has been sent to your email."
    )

@router.post(
    "/reset-password",
    response_model=MessageResponse,
)
def reset_password(
    request: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    token_hash = hash_reset_token(request.token)

    reset_token = db.scalar(
        select(PasswordResetToken).where(
            PasswordResetToken.token_hash == token_hash,
            PasswordResetToken.used.is_(False),
        )
    )

    if reset_token is None or reset_token.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset link.",
        )

    user = db.get(User, reset_token.user_id)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset link.",
        )

    try:
        user.hashed_password = hash_password(request.new_password)
        reset_token.used = True
        db.commit()

    except Exception:
        logger.exception("Failed to reset password")
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to reset password. Please try again.",
        )

    return MessageResponse(
        message="Your password has been reset successfully. You can now log in."
    )