import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BACKEND_DIR.parent / "frontend"
load_dotenv(BACKEND_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL") or f"sqlite:///{(BACKEND_DIR / 'data.db').as_posix()}"
# A database file with "demo" in its name holds made-up records, and every page says so.
IS_DEMO = "demo" in DATABASE_URL.rsplit("/", 1)[-1]
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR") or BACKEND_DIR / "uploads")
CACHE_DIR = Path(os.getenv("CACHE_DIR") or BACKEND_DIR / "cache")
SITE_URL = (os.getenv("SITE_URL") or "http://localhost:8000").rstrip("/")
COOKIE_SECURE = SITE_URL.startswith("https://")

ORS_API_KEY = os.getenv("ORS_API_KEY", "")
DATA_GOV_API_KEY = os.getenv("DATA_GOV_API_KEY", "")

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL") or "text-embedding-3-small"
CHAT_MODEL = os.getenv("CHAT_MODEL") or "gpt-4.1-mini"
# Answers written by OpenAI in one day, for all visitors together. After that the assistant only searches the site.
ASSISTANT_DAILY_LIMIT = int(os.getenv("ASSISTANT_DAILY_LIMIT") or 300)
# Days to keep anonymous assistant usage logs (0 keeps them indefinitely).
ASSISTANT_LOG_RETENTION_DAYS = int(os.getenv("ASSISTANT_LOG_RETENTION_DAYS") or 90)

# Ask Kisan AI remote RAG backend (/query endpoint via cloudflared tunnel or custom domain).
ASK_KISAN_API_URL = (os.getenv("ASK_KISAN_API_URL") or "").strip().rstrip("/")
ASK_KISAN_TIMEOUT_SECONDS = float(os.getenv("ASK_KISAN_TIMEOUT_SECONDS") or 25)
ASK_KISAN_SERVICE_KEY = (os.getenv("ASK_KISAN_SERVICE_KEY") or "").strip()

# Supabase Auth (backend-managed; uses the new publishable key + JWKS JWT verification, no legacy anon/service_role keys).
SUPABASE_URL = (os.getenv("SUPABASE_URL") or "").strip().rstrip("/")
SUPABASE_PUBLISHABLE_KEY = (os.getenv("SUPABASE_PUBLISHABLE_KEY") or "").strip()
SUPABASE_AUTH_TIMEOUT_SECONDS = float(os.getenv("SUPABASE_AUTH_TIMEOUT_SECONDS") or 15)

# Optional Google reCAPTCHA v2 secret for public sign-up (leave blank or placeholder to skip in local dev).
RECAPTCHA_SECRET_KEY = (os.getenv("RECAPTCHA_SECRET_KEY") or "").strip()

SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT") or 587)
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_FROM = os.getenv("SMTP_FROM") or SMTP_USER
