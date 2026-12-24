import os
import base64
from html import escape
from pathlib import Path
from email.message import EmailMessage

import requests
from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parents[2]
ENV_PATH = BASE_DIR / ".env"

load_dotenv(ENV_PATH)


def get_gmail_access_token() -> str:
    client_id = os.getenv("GMAIL_CLIENT_ID")
    client_secret = os.getenv("GMAIL_CLIENT_SECRET")
    refresh_token = os.getenv("GMAIL_REFRESH_TOKEN")

    if not all([client_id, client_secret, refresh_token]):
        raise RuntimeError("Gmail API credentials are not configured.")

    response = requests.post(
        "https://oauth2.googleapis.com/token",
        data={
            "client_id": client_id,
            "client_secret": client_secret,
            "refresh_token": refresh_token,
            "grant_type": "refresh_token",
        },
        timeout=20,
    )

    if not response.ok:
        raise RuntimeError(
            f"Gmail token refresh failed "
            f"(HTTP {response.status_code})."
        )

    access_token = response.json().get("access_token")

    if not access_token:
        raise RuntimeError("Gmail access token was not returned.")

    return access_token


def send_verification_email(
    email: str,
    username: str,
    otp: str,
) -> None:
    from_email = os.getenv("GMAIL_SENDER_EMAIL")

    if not from_email:
        raise RuntimeError("Gmail sender email is not configured.")

    access_token = get_gmail_access_token()

    safe_username = escape(username)
    safe_otp = escape(otp)

    message = EmailMessage()

    message["From"] = f"DataPilot Team <{from_email}>"
    message["To"] = email
    message["Subject"] = "Verify your DataPilot account"

    message.set_content(
        f"Hello {username},\n\n"
        f"Your DataPilot verification code is: {otp}\n\n"
        "This code expires in 10 minutes.\n"
        "If you did not request this code, ignore this email.\n\n"
        "DataPilot Team"
    )

    message.add_alternative(
        f"""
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
        subtype="html",
    )

    encoded_message = base64.urlsafe_b64encode(
        message.as_bytes()
    ).decode("utf-8")

    response = requests.post(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        },
        json={"raw": encoded_message},
        timeout=20,
    )

    if not response.ok:
        raise RuntimeError(
            f"Gmail email delivery failed "
            f"(HTTP {response.status_code})."
        )