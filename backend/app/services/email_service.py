import os
from html import escape
from pathlib import Path

import requests
from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parents[2]
ENV_PATH = BASE_DIR / ".env"

load_dotenv(ENV_PATH)


def send_verification_email(
    email: str,
    username: str,
    otp: str,
) -> None:
    api_key = os.getenv("RESEND_API_KEY")
    from_email = os.getenv("RESEND_FROM_EMAIL")

    if not api_key or not from_email:
        raise RuntimeError("Resend email service is not configured.")

    safe_username = escape(username)
    safe_otp = escape(otp)

    payload = {
        "from": from_email,
        "to": [email],
        "subject": "Verify your DataPilot account",
        "text": (
            f"Hello {username},\n\n"
            f"Your DataPilot verification code is: {otp}\n\n"
            "This code expires in 10 minutes.\n"
            "If you did not request this code, ignore this email.\n\n"
            "DataPilot Team"
        ),
        "html": f"""
        <div style="font-family: Arial, sans-serif;
                    max-width: 500px; margin: auto;">
            <h2>Welcome to DataPilot!</h2>
            <p>Hello {safe_username},</p>
            <p>Use this verification code to complete your registration:</p>
            <div style="font-size: 32px; font-weight: bold;
                        letter-spacing: 8px; padding: 20px;
                        background: #f1f5f9; text-align: center;
                        border-radius: 8px;">
                {safe_otp}
            </div>
            <p>This code expires in 10 minutes.</p>
            <p>If you did not request this code, ignore this email.</p>
            <p>— DataPilot Team</p>
        </div>
        """,
    }

    response = requests.post(
        "https://api.resend.com/emails",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json=payload,
        timeout=20,
    )

    if not response.ok:
        raise RuntimeError(
            f"Resend email delivery failed "
            f"(HTTP {response.status_code})."
        )