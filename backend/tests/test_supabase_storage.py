import io
from unittest.mock import MagicMock

import pytest
from botocore.exceptions import ClientError
from fastapi import HTTPException
from PIL import Image
from sqlalchemy import select

from app import config, supabase_storage
from app.db import SessionLocal
from app.models import Photo
from app.services import compress_photo

REAL_UPLOAD_PHOTO = supabase_storage.upload_photo
REAL_DELETE_PHOTO = supabase_storage.delete_photo


def test_compress_photo_outputs_crisp_webp_and_strips_exif():
    exif = Image.Exif()
    exif.get_ifd(0x8825)[1] = "N"
    exif[0x010F] = "SecretCamera"
    exif[0x0112] = 6  # Rotate 90° CW
    raw_buf = io.BytesIO()
    Image.new("RGB", (2400, 1200), (40, 120, 60)).save(raw_buf, "JPEG", quality=98, exif=exif)
    raw = raw_buf.getvalue()

    data, ext, content_type = compress_photo(raw)
    assert ext == "webp"
    assert content_type == "image/webp"
    assert len(data) < len(raw)
    assert b"SecretCamera" not in data

    out = Image.open(io.BytesIO(data))
    assert out.format == "WEBP"
    assert out.size == (800, 1600)  # rotated via exif_transpose, then capped at 1600px
    assert not out.getexif()


def test_validate_filename_rejects_traversal():
    good = "a" * 32 + ".webp"
    assert supabase_storage.validate_filename(good) == good
    for bad in ("../secret.webp", "a/b.webp", "short.webp", "a" * 32 + ".svg", ""):
        with pytest.raises(ValueError):
            supabase_storage.validate_filename(bad)


def test_upload_and_delete_call_s3_client(monkeypatch):
    monkeypatch.setattr(supabase_storage, "upload_photo", REAL_UPLOAD_PHOTO)
    monkeypatch.setattr(supabase_storage, "delete_photo", REAL_DELETE_PHOTO)
    monkeypatch.setattr(config, "S3_ENDPOINT_URL", "https://proj.storage.supabase.co/storage/v1/s3")
    monkeypatch.setattr(config, "S3_REGION", "ap-southeast-1")
    monkeypatch.setattr(config, "S3_BUCKET", "photos")
    monkeypatch.setattr(config, "S3_ACCESS_KEY_ID", "test-key")
    monkeypatch.setattr(config, "S3_SECRET_ACCESS_KEY", "test-secret")
    monkeypatch.setattr(config, "SUPABASE_URL", "https://proj.supabase.co")

    fake_client = MagicMock()
    monkeypatch.setattr(supabase_storage, "_client", lambda: fake_client)

    filename = "b" * 32 + ".webp"
    supabase_storage.upload_photo(filename, b"webp-bytes", "image/webp")
    fake_client.put_object.assert_called_once_with(
        Bucket="photos",
        Key=filename,
        Body=b"webp-bytes",
        ContentType="image/webp",
        CacheControl="public, max-age=31536000, immutable",
    )

    assert supabase_storage.public_url(filename) == f"https://proj.supabase.co/storage/v1/object/public/photos/{filename}"

    # Tolerates 404 / NoSuchKey on delete.
    fake_client.delete_object.side_effect = ClientError({"Error": {"Code": "NoSuchKey"}}, "DeleteObject")
    supabase_storage.delete_photo(filename)
    fake_client.delete_object.assert_called_once_with(Bucket="photos", Key=filename)


def test_upload_unconfigured_or_s3_error_raises_503_without_dangling_row(monkeypatch, admin, join, body):
    monkeypatch.setattr(supabase_storage, "upload_photo", REAL_UPLOAD_PHOTO)

    monkeypatch.setattr(config, "S3_ACCESS_KEY_ID", "")
    monkeypatch.setattr(config, "S3_SECRET_ACCESS_KEY", "")
    with pytest.raises(HTTPException) as exc:
        supabase_storage.upload_photo("c" * 32 + ".webp", b"x", "image/webp")
    assert exc.value.status_code == 503

    monkeypatch.setattr(config, "S3_ENDPOINT_URL", "https://proj.storage.supabase.co/storage/v1/s3")
    monkeypatch.setattr(config, "S3_ACCESS_KEY_ID", "real-key")
    monkeypatch.setattr(config, "S3_SECRET_ACCESS_KEY", "super-secret-value")
    fake_client = MagicMock()
    fake_client.put_object.side_effect = ClientError({"Error": {"Code": "AccessDenied"}}, "PutObject")
    monkeypatch.setattr(supabase_storage, "_client", lambda: fake_client)

    producer = join("producer")
    pid = producer.post("/api/my/profiles", json=body()).json()["id"]
    raw = io.BytesIO()
    Image.new("RGB", (200, 200), "green").save(raw, "JPEG")
    resp = producer.post(f"/api/profiles/{pid}/photos", files={"file": ("x.jpg", raw.getvalue())})
    assert resp.status_code == 503
    assert "super-secret-value" not in resp.text

    with SessionLocal() as db:
        assert db.scalars(select(Photo)).all() == []


def test_public_url_derives_from_s3_endpoint_when_supabase_url_blank(monkeypatch):
    monkeypatch.setattr(config, "SUPABASE_URL", "")
    monkeypatch.setattr(config, "S3_ENDPOINT_URL", "https://proj.storage.supabase.co/storage/v1/s3")
    monkeypatch.setattr(config, "S3_BUCKET", "photos")
    filename = "d" * 32 + ".webp"
    assert supabase_storage.public_url(filename) == f"https://proj.supabase.co/storage/v1/object/public/photos/{filename}"
