
import os
import smtplib
from email.message import EmailMessage
from html import escape
from pathlib import Path

from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parents[2]
ENV_PATH = BASE_DIR / ".env"

load_dotenv(ENV_PATH)

EMAIL_HOST = os.getenv("EMAIL_HOST", "smtp.gmail.com")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD")
EMAIL_FROM = os.getenv("EMAIL_FROM")


def send_verification_email(email: str, username: str, otp: str) -> None:
    if not EMAIL_HOST_USER or not EMAIL_HOST_PASSWORD or not EMAIL_FROM:
        raise RuntimeError("Gmail SMTP is not configured.")

    safe_username = escape(username)

    message = EmailMessage()
    message["Subject"] = "Verify your DataPilot account"
    message["From"] = EMAIL_FROM
    message["To"] = email

    message.set_content(
        f"Hello {username},\n\n"
        f"Your DataPilot verification code is: {otp}\n\n"
        "This code expires in 10 minutes.\n"
        "If you did not request this code, ignore this email.\n\n"
        "DataPilot Team"
    )

    message.add_alternative(
        f"""
        <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto;">
            <h2>Welcome to DataPilot!</h2>
            <p>Hello {safe_username},</p>
            <p>Use this verification code to complete your registration:</p>
            <div style="font-size: 32px; font-weight: bold;
                        letter-spacing: 8px; padding: 20px;
                        background: #f1f5f9; text-align: center;
                        border-radius: 8px;">
                {otp}
            </div>
            <p>This code expires in 10 minutes.</p>
            <p>If you did not request this code, ignore this email.</p>
            <p>— DataPilot Team</p>
        </div>
        """,
        subtype="html",
    )

    with smtplib.SMTP(EMAIL_HOST, EMAIL_PORT, timeout=20) as server:
        server.ehlo()
        server.starttls()
        server.ehlo()
        server.login(EMAIL_HOST_USER, EMAIL_HOST_PASSWORD)
        server.send_message(message)
