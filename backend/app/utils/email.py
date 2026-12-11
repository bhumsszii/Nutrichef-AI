"""Email sending stub. Phase 1 logs the reset token to the server console so the flow
can be demonstrated without an email provider. Swap for SMTP / Resend / SES in production."""
import logging

logger = logging.getLogger("nutrichef.email")


def send_password_reset_email(email: str, token: str) -> None:
    logger.warning("PASSWORD RESET for %s -> token: %s  (dev stub; no email is actually sent)", email, token)
