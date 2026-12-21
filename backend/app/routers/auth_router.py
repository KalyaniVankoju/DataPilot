
from datetime import datetime, timedelta, timezone
import logging
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import create_access_token, hash_password, verify_password
from app.dependencies import get_current_user, get_db
from app.models import PendingEmailVerification, User
from app.schemas import (
    AuthResponse,
    LoginRequest,
    RegisterRequest,
    RegistrationStartResponse,
    ResendVerificationRequest,
    UserResponse,
    VerifyEmailRequest,
)
from app.services.email_service import send_verification_email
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
            detail="Unable to send the verification email. Please try again later."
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

    if user is None or not verify_password(
        request.password,
        user.hashed_password,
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


@router.get("/me", response_model=UserResponse)
def get_me(
    current_user: User = Depends(get_current_user),
):
    return UserResponse(
        user_id=str(current_user.user_id),
        username=current_user.username,
        email=current_user.email,
    )
