import pytest
from conftest import ADMIN
from sqlalchemy.exc import OperationalError

from app import seed
from app.db import engine


def test_create_admin_re_enables_existing_admin():
    assert seed.create_admin(ADMIN[0].upper()) is False


def test_unusable_administrator_details_change_nothing(join):
    join("producer")
    for email in ("not-an-email", "producer@example.com"):
        with pytest.raises(ValueError):
            seed.create_admin(email)


def test_the_questions_are_asked_again_after_a_slip(monkeypatch, capsys):
    emails = iter(["no-at-sign", " New.Admin@Example.com "])
    monkeypatch.setattr("builtins.input", lambda prompt: next(emails))
    seed.ask_admin(None)
    said = capsys.readouterr().out
    assert "valid email" in said and "Administrator created" in said and "Supabase Auth" in said


def test_every_typed_or_pasted_character_is_kept(capsys):
    # A space, à, a no-break space, a joiner and an emoji in its two halves; then a slip taken back.
    assert seed.read_password(iter("a \u00e0K\u00a0\u200d\ud83d\ude00xy\bz\r")) == "a \u00e0K\u00a0\u200d\U0001f600xz"
    assert capsys.readouterr().out.count("*") == 10
    with pytest.raises(KeyboardInterrupt):
        seed.read_password(iter("abc\x03"))


def test_someone_elses_email_is_refused(join, monkeypatch, capsys):
    join("producer")
    emails = iter(["producer@example.com", ADMIN[0]])
    monkeypatch.setattr("builtins.input", lambda prompt: next(emails))
    seed.ask_admin(None)
    said = capsys.readouterr().out
    assert "already belongs to a producer or buyer" in said
    assert engine.url.database in said


def test_a_busy_database_is_explained_and_tried_again(monkeypatch, capsys):
    answers = iter([OperationalError("INSERT secret-fingerprint", {}, Exception("database is locked")), True])

    def busy(email):
        answer = next(answers)
        if isinstance(answer, Exception):
            raise answer
        return answer

    asked = []
    monkeypatch.setattr(seed, "create_admin", busy)
    monkeypatch.setattr("builtins.input", lambda prompt: asked.append(prompt) or "")
    seed.ask_admin("new.admin@example.com")
    said = capsys.readouterr().out
    assert "busy" in asked[0] and "Administrator created" in said and "secret-fingerprint" not in said + asked[0]
