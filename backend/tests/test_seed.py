import pytest
from conftest import ADMIN
from sqlalchemy.exc import OperationalError

from app import seed
from app.db import engine


def sign_in(client, password, email=ADMIN[0]):
    return client().post("/api/login", json={"email": email, "password": password}).status_code


def test_a_forgotten_administrator_password_can_be_replaced(client, admin):
    assert seed.create_admin(ADMIN[0].upper(), "a-new-password") is False
    assert admin.get("/api/admin/queue").status_code == 401  # Signed out everywhere.
    assert sign_in(client, ADMIN[1]) == 401
    assert sign_in(client, "a-new-password") == 200


def test_unusable_administrator_details_change_nothing(client, join):
    join("producer")
    for email, password in ((ADMIN[0], "too-short"), (ADMIN[0], "x" * 129), ("not-an-email", "long-password"), ("producer@example.com", "a-new-password")):
        with pytest.raises(ValueError):
            seed.create_admin(email, password)
    assert sign_in(client, ADMIN[1]) == 200
    assert sign_in(client, "long-password", "producer@example.com") == 200


def test_the_questions_are_asked_again_after_a_slip(client, monkeypatch, capsys):
    emails = iter(["no-at-sign", " New.Admin@Example.com "])
    passwords = iter(["short", "a-good-password", "a-goof-password", "a-good-password", "a-good-password"])
    monkeypatch.setattr("builtins.input", lambda prompt: next(emails))
    monkeypatch.setattr(seed, "ask_password", lambda prompt: next(passwords))
    seed.ask_admin(None)
    said = capsys.readouterr().out
    assert "valid email" in said and "That was 5 characters" in said and "did not match" in said and "Administrator created" in said
    assert "a-good-password" not in said
    assert sign_in(client, "a-good-password", "new.admin@example.com") == 200


def test_every_typed_or_pasted_character_is_kept(capsys):
    # A space, à, a no-break space, a joiner and an emoji in its two halves; then a slip taken back.
    assert seed.read_password(iter("a \u00e0K\u00a0\u200d\ud83d\ude00xy\bz\r")) == "a \u00e0K\u00a0\u200d\U0001f600xz"
    assert capsys.readouterr().out.count("*") == 10
    with pytest.raises(KeyboardInterrupt):
        seed.read_password(iter("abc\x03"))


def test_someone_elses_email_is_refused_before_the_password(join, monkeypatch, capsys):
    join("producer")
    emails, passwords = iter(["producer@example.com", ADMIN[0]]), iter(["a-good-password"] * 2)
    monkeypatch.setattr("builtins.input", lambda prompt: next(emails))
    monkeypatch.setattr(seed, "ask_password", lambda prompt: next(passwords))
    monkeypatch.setattr(seed, "stars_work", lambda: False)
    seed.ask_admin(None)
    said = capsys.readouterr().out
    assert "already belongs to a producer or buyer" in said and "Nothing shows while you type" in said and "star" not in said
    assert engine.url.database in said


def test_a_busy_database_is_explained_and_tried_again(monkeypatch, capsys):
    answers = iter([OperationalError("INSERT secret-fingerprint", {}, Exception("database is locked")), True])

    def busy(email, password):
        answer = next(answers)
        if isinstance(answer, Exception):
            raise answer
        return answer

    asked = []
    monkeypatch.setattr(seed, "create_admin", busy)
    monkeypatch.setattr(seed, "ask_password", lambda prompt: "a-good-password")
    monkeypatch.setattr("builtins.input", lambda prompt: asked.append(prompt) or "")
    seed.ask_admin("new.admin@example.com")
    said = capsys.readouterr().out
    assert "busy" in asked[0] and "Administrator created" in said and "secret-fingerprint" not in said + asked[0]
