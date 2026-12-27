"""Notices on the site and email alerts. SMS alerts are recorded as "off" until an SMS provider is connected."""

import logging
import smtplib
import threading
from email.message import EmailMessage

from fastapi import BackgroundTasks
from sqlalchemy import select

from app import config
from app.db import Session, SessionLocal
from app.models import Alert, User

log = logging.getLogger(__name__)
_sending, _more = threading.Lock(), threading.Event()


def notify(db: Session, tasks: BackgroundTasks, users: list[User | None], subject: str, body: str) -> None:
    """Queue alerts inside the caller's transaction; they are sent after the response."""
    subject = " ".join(subject.split())[:200]
    for user in {u.id: u for u in users if u is not None and u.active}.values():
        db.add(Alert(user_id=user.id, channel="site", subject=subject, body=body, status="new"))
        if user.email_alerts:
            db.add(Alert(user_id=user.id, channel="email", subject=subject, body=body,
                         status="pending" if config.SMTP_HOST else "off"))
        if user.sms_alerts and user.phone:
            # shortcut: no SMS provider yet, connect one here once DLT registration and templates are approved.
            db.add(Alert(user_id=user.id, channel="sms", subject=subject, body=body, status="off"))
    tasks.add_task(send_pending)


def admins(db: Session) -> list[User]:
    return list(db.scalars(select(User).where(User.role == "admin", User.active)))


def send_pending() -> None:
    """One sender at a time, or the same email would go out twice. It also takes what arrives meanwhile, so nobody waits."""
    if not config.SMTP_HOST:
        return
    _more.set()
    while _more.is_set() and _sending.acquire(blocking=False):
        try:
            _more.clear()
            send_waiting()
        except Exception:  # Goes round again for those who left their email to this sender.
            log.exception("Email alerts failed")
        finally:
            _sending.release()


def send_waiting() -> None:
    with SessionLocal() as db:
        waiting = db.scalars(select(Alert).where(Alert.status == "pending").order_by(Alert.id).limit(100)).all()
        if not waiting:
            return
        try:
            with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=20) as server:
                server.starttls()
                if config.SMTP_USER:
                    server.login(config.SMTP_USER, config.SMTP_PASSWORD)
                for alert in waiting:
                    message = EmailMessage()
                    message["From"], message["To"], message["Subject"] = config.SMTP_FROM, alert.user.email, alert.subject
                    message.set_content(f"{alert.body}\n\n{config.SITE_URL}/account")
                    try:
                        server.send_message(message)
                        alert.status = "sent"
                    except smtplib.SMTPResponseException as error:
                        log.warning("Alert %s was refused: %s", alert.id, error.smtp_code)
                        alert.status = "failed"
                    except (smtplib.SMTPRecipientsRefused, smtplib.SMTPNotSupportedError):  # The second: letters in the address the server cannot send.
                        alert.status = "failed"
                    db.commit()
        except (OSError, smtplib.SMTPException) as error:
            # Still "pending", so the hourly job tries again.
            log.warning("Email server unavailable: %s", type(error).__name__)
