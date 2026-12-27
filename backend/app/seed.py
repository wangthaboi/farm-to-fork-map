"""Set-up. Loads the lists of districts and crop names, never any producer records.

Create an administrator, or give one a new password, with:  python -m app.seed admin
"""

import getpass
import json
import os
import shutil
import sys
from pathlib import Path

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import inspect, select
from sqlalchemy.exc import OperationalError

from app.auth import end_sessions, hash_password
from app.config import BACKEND_DIR, FRONTEND_DIR, IS_DEMO
from app.data_commodities import COMMODITIES
from app.db import IS_SQLITE, SessionLocal, engine
from app.models import Commodity, District, User
from app.schemas import email_address

MAPPING_NOW = {("West Bengal", "Darjeeling"), ("West Bengal", "Kalimpong")}


def update_tables() -> None:
    """Bring the tables up to date without losing records. A SQLite file is copied first."""
    setup = Config(BACKEND_DIR / "alembic.ini")
    newest = ScriptDirectory.from_config(setup).get_current_head()
    with engine.connect() as connection:
        tables = inspect(connection).get_table_names()
        version = MigrationContext.configure(connection).get_current_revision()
    if version == newest:
        return
    if tables and IS_SQLITE:
        file = Path(engine.url.database)
        shutil.copy2(file, file.with_name(f"{file.stem}.before-{newest}{file.suffix}"))
        if version is None:
            # Made before versions were recorded, with exactly the tables of the first version.
            # Never on Postgres: tables without a version there belong to another project, and the update stops at the first one.
            command.stamp(setup, "0001")
    command.upgrade(setup, "head")


def prepare_database() -> None:
    update_tables()
    with SessionLocal() as db:
        if not db.scalar(select(Commodity.id).limit(1)):
            for name, category, featured, hi, ne, bn, aliases in COMMODITIES:
                db.add(Commodity(name=name, category=category, featured=featured, names={"hi": hi, "ne": ne, "bn": bn}, aliases=aliases))
            db.commit()
        if db.scalar(select(District.id).limit(1)):
            return
        features = json.loads((FRONTEND_DIR / "public/map/districts.json").read_text("utf-8"))["features"]
        for item in (f["properties"] for f in features):
            launch = item["state"] == "Sikkim" or (item["state"], item["name"]) in MAPPING_NOW
            db.add(District(**item, mapping=launch))
        db.commit()


def find_admin(db, email: str) -> User | None:
    user = db.scalar(select(User).where(User.email == email))
    if user and user.role != "admin":
        raise ValueError("That email already belongs to a producer or buyer account. Use another email")
    return user


def create_admin(email: str, password: str) -> bool:
    """Make an administrator, or give an existing one a new password. True if the account is new."""
    email = email_address(email)
    if not 10 <= len(password) <= 128:
        raise ValueError("Use a password of 10 to 128 characters")
    with SessionLocal() as db:
        user = find_admin(db, email)
        new = user is None
        if new:
            user = User(email=email, name="Administrator", role="admin")
            db.add(user)
        else:
            end_sessions(db, user)
        user.password_hash = hash_password(password)
        user.active = True
        db.commit()
    return new


def console_keys():
    """Each character typed or pasted in a Windows console. Arrow and other special keys carry none, so they are skipped.

    msvcrt.getwch() cannot be used: it reports an arrow key as "à" and one more letter, which then join the password.
    """
    import ctypes
    from ctypes import wintypes

    class Key(ctypes.Structure):
        _fields_ = [
            ("down", wintypes.BOOL), ("repeat", wintypes.WORD), ("code", wintypes.WORD), ("scan", wintypes.WORD),
            ("char", wintypes.WCHAR), ("state", wintypes.DWORD),
        ]

    class Record(ctypes.Structure):
        # The space holds the largest kind of event, 16 bytes.
        _fields_ = [("type", wintypes.WORD), ("key", Key)]

    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.GetStdHandle.restype = wintypes.HANDLE
    handle = wintypes.HANDLE(kernel.GetStdHandle(-10))
    mode, record, count = wintypes.DWORD(), Record(), wintypes.DWORD()
    if not kernel.GetConsoleMode(handle, ctypes.byref(mode)):
        raise ctypes.WinError(ctypes.get_last_error())
    # Off: Ctrl+C handling (it arrives as a character), whole lines, echo, window and mouse events, arrow keys as text.
    kernel.SetConsoleMode(handle, mode.value & ~0x21F)
    try:
        while True:
            if not kernel.ReadConsoleInputW(handle, ctypes.byref(record), 1, ctypes.byref(count)):
                raise ctypes.WinError(ctypes.get_last_error())
            key = record.key
            # Alt and a number on the keypad gives its character when Alt (18) is let go.
            if record.type == 1 and key.char != "\0" and (key.down or key.code == 18):
                for _ in range(key.repeat):
                    yield key.char
    finally:
        kernel.SetConsoleMode(handle, mode)


def read_password(keys) -> str:
    typed = []
    for key in keys:
        if key in "\r\n":
            break
        if key == "\x03":
            raise KeyboardInterrupt
        if key in "\b\x7f":
            if typed:
                typed.pop()
                print("\b \b", end="", flush=True)
        elif "\udc00" <= key <= "\udfff" and typed and "\ud800" <= typed[-1] <= "\udbff":
            # An emoji arrives in two halves.
            typed[-1] = (typed[-1] + key).encode("utf-16-le", "surrogatepass").decode("utf-16-le")
        elif key >= " ":
            typed.append(key)
            print("*", end="", flush=True)
    print()
    return "".join(typed)


def stars_work() -> bool:
    return os.name == "nt" and sys.stdin.isatty()


def ask_password(prompt: str) -> str:
    """Show a star for each character. With nothing on screen, people think that typing does not work."""
    if not stars_work():
        return getpass.getpass(prompt)
    print(prompt, end="", flush=True)
    keys = console_keys()
    try:
        return read_password(keys)
    finally:
        keys.close()


def ask_admin(email: str | None) -> None:
    """Ask until the answers are usable, so that a slip never means starting again."""
    print(f"This changes {'the DEMONSTRATION site' if IS_DEMO else 'the site'} that uses {engine.url.database}")
    while True:
        try:
            email = email_address((email or input("Your email: ")).strip())
            with SessionLocal() as db:
                find_admin(db, email)
            break
        except ValueError as problem:
            print(f"  {problem}.")
            email = None
    print(f"Choose a password of at least 10 characters. {'Each character shows as a star' if stars_work() else 'Nothing shows while you type'}.")
    while True:
        password = ask_password("New password: ")
        if not 10 <= len(password) <= 128:
            print(f"  That was {len(password)} characters. Use 10 to 128.")
        elif ask_password("Same password again: ") != password:
            print("  The two did not match. Please try again.")
        else:
            break
    while True:
        try:
            new = create_admin(email, password)
            break
        except OperationalError:  # Its own text is long and holds the password's fingerprint.
            input("  The database is busy or did not answer, so nothing was changed yet. Press Enter to try again.")
    print(f"\nDone. {'Administrator created' if new else 'New password saved'} for {email}.")
    print("Sign in with it on the demonstration site, at /admin." if IS_DEMO else "Sign in with it on the site, at /admin.")


if __name__ == "__main__":
    try:
        prepare_database()
    except OperationalError as problem:
        raise SystemExit(f"The database is busy or did not answer: {problem.orig}. Wait a minute and run this again.") from None
    if len(sys.argv) in (2, 3) and sys.argv[1] == "admin":
        try:
            ask_admin(sys.argv[2] if len(sys.argv) == 3 else None)
        except (KeyboardInterrupt, EOFError):
            raise SystemExit("\nStopped. Nothing was changed.") from None
    else:
        print("Database ready.")
