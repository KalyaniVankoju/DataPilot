
import hashlib
import hmac
import os
import secrets

from app.auth import SECRET_KEY


OTP_EXPIRY_MINUTES = 10
OTP_RESEND_COOLDOWN_SECONDS = 60
OTP_MAX_ATTEMPTS = 5


def generate_otp() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_otp(otp: str, email: str) -> str:
    message = f"{email}:{otp}".encode("utf-8")

    return hmac.new(
        SECRET_KEY.encode("utf-8"),
        message,
        hashlib.sha256,
    ).hexdigest()


def verify_otp(otp: str, email: str, stored_hash: str) -> bool:
    calculated_hash = hash_otp(otp, email)

    return hmac.compare_digest(calculated_hash, stored_hash)
