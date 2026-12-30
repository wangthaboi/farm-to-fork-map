"""Supabase Storage adapter using its S3-compatible API (boto3, path-style addressing)."""

import logging
import re
import threading
from urllib.parse import quote, urlsplit

import boto3
from botocore.config import Config as BotoConfig
from botocore.exceptions import BotoCoreError, ClientError
from fastapi import HTTPException

from app import config

log = logging.getLogger(__name__)
_SAFE_FILENAME = re.compile(r"^[a-f0-9]{32}\.(?:webp|jpg|png)$")
_CACHE_CONTROL = "public, max-age=31536000, immutable"

_client_lock = threading.Lock()
_cached_key: tuple[str, str, str, str] | None = None
_cached_client = None


def _real(value: str | None) -> bool:
    cleaned = (value or "").strip()
    return bool(cleaned) and "<" not in cleaned and ">" not in cleaned


def is_configured() -> bool:
    return all(
        _real(value)
        for value in (
            config.S3_ENDPOINT_URL,
            config.S3_BUCKET,
            config.S3_ACCESS_KEY_ID,
            config.S3_SECRET_ACCESS_KEY,
        )
    )


def validate_filename(filename: str) -> str:
    if not _SAFE_FILENAME.fullmatch(filename or ""):
        raise ValueError("Invalid photo filename")
    return filename


def _public_base_url() -> str:
    if _real(config.SUPABASE_URL):
        return config.SUPABASE_URL.rstrip("/")
    if _real(config.S3_ENDPOINT_URL):
        parsed = urlsplit(config.S3_ENDPOINT_URL)
        host = parsed.netloc.replace(".storage.supabase.co", ".supabase.co")
        if parsed.scheme in ("http", "https") and host:
            return f"{parsed.scheme}://{host}"
    return ""


def public_url(filename: str) -> str:
    bucket = quote((config.S3_BUCKET or "photos").strip(), safe="")
    key = quote((filename or "").strip(), safe="")
    base = _public_base_url()
    if base:
        return f"{base}/storage/v1/object/public/{bucket}/{key}"
    return f"/{bucket}/{key}"


def _client():
    global _cached_key, _cached_client
    key = (
        config.S3_ENDPOINT_URL,
        config.S3_REGION or "ap-southeast-1",
        config.S3_ACCESS_KEY_ID,
        config.S3_SECRET_ACCESS_KEY,
    )
    with _client_lock:
        if _cached_client is None or _cached_key != key:
            _cached_client = boto3.client(
                "s3",
                endpoint_url=key[0],
                region_name=key[1],
                aws_access_key_id=key[2],
                aws_secret_access_key=key[3],
                config=BotoConfig(
                    signature_version="s3v4",
                    s3={"addressing_style": "path"},
                    connect_timeout=10,
                    read_timeout=20,
                    retries={"max_attempts": 2, "mode": "standard"},
                ),
            )
            _cached_key = key
        return _cached_client


def upload_photo(filename: str, data: bytes, content_type: str) -> None:
    validate_filename(filename)
    if not is_configured():
        raise HTTPException(503, "Photo storage is not configured")
    try:
        _client().put_object(
            Bucket=config.S3_BUCKET,
            Key=filename,
            Body=data,
            ContentType=content_type,
            CacheControl=_CACHE_CONTROL,
        )
    except ClientError as error:
        code = error.response.get("Error", {}).get("Code", "ClientError")
        log.warning("Supabase Storage upload failed: %s", code)
        raise HTTPException(503, "Photo storage is unavailable right now") from error
    except BotoCoreError as error:
        log.warning("Supabase Storage upload failed: %s", type(error).__name__)
        raise HTTPException(503, "Photo storage is unavailable right now") from error


def delete_photo(filename: str) -> None:
    try:
        validate_filename(filename)
    except ValueError:
        return
    if not is_configured():
        log.warning("Supabase Storage is not configured; skipped deleting %s", filename)
        return
    try:
        _client().delete_object(Bucket=config.S3_BUCKET, Key=filename)
    except ClientError as error:
        code = error.response.get("Error", {}).get("Code", "")
        if code in ("NoSuchKey", "404", "NotFound"):
            return
        log.warning("Supabase Storage delete failed: %s", code or "ClientError")
    except BotoCoreError as error:
        log.warning("Supabase Storage delete failed: %s", type(error).__name__)
