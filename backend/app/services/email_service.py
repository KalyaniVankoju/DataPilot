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
    api_key = os.getenv("BREVO_API_KEY")
    from_email = os.getenv("BREVO_SENDER_EMAIL")
    from_name = os.getenv("BREVO_SENDER_NAME", "DataPilot Team")

    if not all([api_key, from_email]):
        raise RuntimeError("Brevo email configuration is missing.")

    safe_username = escape(username)
    safe_otp = escape(otp)

    html_content = f"""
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
    """

    text_content = (
        f"Hello {username},\n\n"
        f"Your DataPilot verification code is: {otp}\n\n"
        "This code expires in 10 minutes.\n"
        "If you did not request this code, ignore this email.\n\n"
        "DataPilot Team"
    )

    response = requests.post(
        "https://api.brevo.com/v3/smtp/email",
        headers={
            "api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        json={
            "sender": {
                "name": from_name,
                "email": from_email,
            },
            "to": [{"email": email}],
            "subject": "Verify your DataPilot account",
            "htmlContent": html_content,
            "textContent": text_content,
        },
        timeout=20,
    )

    if not response.ok:
        raise RuntimeError(
            f"Brevo email delivery failed "
            f"(HTTP {response.status_code})."
        )