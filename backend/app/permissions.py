"""Role-based and fine-grained access control (FGAC) for non-admin roles.

`admin` always bypasses FGAC and cannot self-register. Other roles (`producer`, `business`, `consumer`)
are governed by rows in `role_permissions` with per-action flags and scope (`none`, `own`, `all`).
"""

from __future__ import annotations

from typing import Literal

from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Role, RolePermission, User

Action = Literal["view", "create", "edit", "delete"]
Scope = Literal["none", "own", "all"]

SYSTEM_ROLES: tuple[tuple[str, str, bool, bool], ...] = (
    ("producer", "Producer", True, True),
    ("business", "Business / MSME", True, True),
    ("consumer", "Consumer", True, True),
    ("admin", "Administrator", False, True),
)

RESOURCES: tuple[str, ...] = (
    "profiles",
    "listings",
    "requirements",
    "offers",
    "deals",
    "reviews",
    "favourites",
    "reports",
    "prices",
    "intelligence",
    "assistant",
    "transport",
)

# (can_view, can_create, can_edit, can_delete, scope)
DEFAULT_PERMISSIONS: dict[str, dict[str, tuple[bool, bool, bool, bool, str]]] = {
    "producer": {
        "profiles": (True, True, True, False, "own"),
        "listings": (True, True, True, True, "own"),
        "requirements": (True, True, True, True, "own"),
        "offers": (True, True, True, True, "own"),
        "deals": (True, True, True, False, "own"),
        "reviews": (True, True, False, False, "own"),
        "favourites": (True, True, False, True, "own"),
        "reports": (False, True, False, False, "own"),
        "prices": (True, False, False, False, "all"),
        "intelligence": (True, False, False, False, "all"),
        "assistant": (True, False, False, False, "all"),
        "transport": (True, True, True, False, "own"),
    },
    "business": {
        "profiles": (True, True, True, False, "own"),
        "listings": (True, False, False, False, "all"),
        "requirements": (True, True, True, True, "own"),
        "offers": (True, False, False, False, "own"),
        "deals": (True, True, True, False, "own"),
        "reviews": (True, True, False, False, "own"),
        "favourites": (True, True, False, True, "own"),
        "reports": (False, True, False, False, "own"),
        "prices": (True, False, False, False, "all"),
        "intelligence": (True, False, False, False, "all"),
        "assistant": (True, False, False, False, "all"),
        "transport": (True, True, True, False, "own"),
    },
    "consumer": {
        "profiles": (True, False, False, False, "all"),
        "listings": (True, False, False, False, "all"),
        "requirements": (True, True, True, True, "own"),
        "offers": (True, False, False, False, "own"),
        "deals": (True, True, True, False, "own"),
        "reviews": (True, True, False, False, "own"),
        "favourites": (True, True, False, True, "own"),
        "reports": (False, True, False, False, "own"),
        "prices": (True, False, False, False, "all"),
        "intelligence": (True, False, False, False, "all"),
        "assistant": (True, False, False, False, "all"),
        "transport": (False, False, False, False, "none"),
    },
}

_ACTION_COL = {
    "view": "can_view",
    "create": "can_create",
    "edit": "can_edit",
    "delete": "can_delete",
}


def seed_roles_and_permissions(db: Session) -> None:
    """Idempotently ensure system roles and default FGAC permission rows exist."""
    existing_roles = set(db.scalars(select(Role.slug)))
    for slug, label, allow_self_register, is_system in SYSTEM_ROLES:
        if slug not in existing_roles:
            db.add(Role(slug=slug, label=label, allow_self_register=allow_self_register, is_system=is_system))
    db.flush()

    existing_perms = set(db.execute(select(RolePermission.role_slug, RolePermission.resource)).all())
    for role_slug, matrix in DEFAULT_PERMISSIONS.items():
        for resource, (cv, cc, ce, cd, scope) in matrix.items():
            if (role_slug, resource) not in existing_perms:
                db.add(RolePermission(
                    role_slug=role_slug,
                    resource=resource,
                    can_view=cv,
                    can_create=cc,
                    can_edit=ce,
                    can_delete=cd,
                    scope=scope,
                ))
    db.flush()


def permissions_for(db: Session, role_slug: str) -> dict[str, dict]:
    """Return the effective permission dictionary for a role slug."""
    if role_slug == "admin":
        return {
            resource: {"view": True, "create": True, "edit": True, "delete": True, "scope": "all"}
            for resource in RESOURCES
        }
    rows = db.scalars(select(RolePermission).where(RolePermission.role_slug == role_slug)).all()
    by_resource = {
        r.resource: {
            "view": bool(r.can_view),
            "create": bool(r.can_create),
            "edit": bool(r.can_edit),
            "delete": bool(r.can_delete),
            "scope": r.scope,
        }
        for r in rows
    }
    return {
        resource: by_resource.get(resource, {"view": False, "create": False, "edit": False, "delete": False, "scope": "none"})
        for resource in RESOURCES
    }


def can(db: Session, user: User | None, resource: str, action: Action) -> tuple[bool, str]:
    """Return `(allowed, scope)` for `user` performing `action` on `resource`."""
    if user is None or not user.active:
        return False, "none"
    if user.role == "admin":
        return True, "all"
    perm = db.scalar(
        select(RolePermission).where(
            RolePermission.role_slug == user.role,
            RolePermission.resource == resource,
        )
    )
    if perm is None or perm.scope == "none":
        return False, "none"
    allowed = bool(getattr(perm, _ACTION_COL[action]))
    return (allowed, perm.scope) if allowed else (False, "none")


def ensure_can(db: Session, user: User, resource: str, action: Action) -> str:
    """Enforce FGAC permission and return the granted scope (`own` or `all`), or raise 403."""
    allowed, scope = can(db, user, resource, action)
    if not allowed:
        raise HTTPException(403, f"Your role cannot {action} {resource}")
    return scope


def is_self_register_allowed(db: Session, role_slug: str) -> bool:
    """Check DB flag so `admin` (and any non-public role) can never self-register."""
    role = db.get(Role, role_slug)
    return bool(role and role.allow_self_register and role.slug != "admin")
