"""Ground heights for the 3D map, from Mapterhorn, shrunk to about a third and kept on disk for the next visitor."""

import asyncio
import math
import os
import secrets
from io import BytesIO
from pathlib import Path

import httpx
from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from PIL import Image

from app.config import CACHE_DIR

router = APIRouter(prefix="/api")
SOURCE = "https://tiles.mapterhorn.com/{z}/{x}/{y}.webp"
MAX_ZOOM = 11
WEST, SOUTH, EAST, NORTH = 60, 0, 105, 42  # India and the land around it
# Waiting for a slow download must not hold up the rest of the site, so this part is async.
client = httpx.AsyncClient(timeout=httpx.Timeout(20, pool=60), limits=httpx.Limits(max_connections=8))
waiting: dict[Path, asyncio.Lock] = {}


def corner(lng: float, lat: float, z: int) -> tuple[int, int]:
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2
    return int((lng + 180) / 360 * 2**z), int(y * 2**z)


async def fetch(url: str) -> bytes:
    for attempt in (1, 2):
        try:
            reply = await client.get(url)
            reply.raise_for_status()
            return reply.content
        except httpx.TransportError:
            if attempt == 2:
                raise


def shrink(content: bytes, file: Path) -> None:
    with Image.open(BytesIO(content), formats=("WEBP",)) as tile:
        # Each colour is part of a number, so pixels are picked, never blended.
        small = tile.convert("RGB").resize((256, 256), Image.Resampling.NEAREST)
    file.parent.mkdir(parents=True, exist_ok=True)
    part = file.with_suffix(f".{secrets.token_hex(4)}")
    small.save(part, "WEBP", lossless=True)
    os.replace(part, file)


@router.get("/hills/{z}/{x}/{y}.webp")
async def hill_tile(z: int, x: int, y: int):
    # shortcut: the cache is never emptied. All of India at every level is about 2 GB; clear the folder if space runs short.
    if not 0 <= z <= MAX_ZOOM:
        raise HTTPException(404, "Not found")
    (left, top), (right, bottom) = corner(WEST, NORTH, z), corner(EAST, SOUTH, z)
    if not (left <= x <= right and top <= y <= bottom):
        raise HTTPException(404, "Not found")
    file = CACHE_DIR / "hills" / str(z) / str(x) / f"{y}.webp"
    if not file.is_file():
        # Visitors asking for the same tile wait for one download.
        async with waiting.setdefault(file, asyncio.Lock()):
            try:
                if not file.is_file():
                    await run_in_threadpool(shrink, await fetch(SOURCE.format(z=z, x=x, y=y)), file)
            except (httpx.HTTPError, OSError) as error:
                raise HTTPException(503, "The hills are not available right now") from error
            finally:
                waiting.pop(file, None)
    return FileResponse(file, media_type="image/webp", headers={"Cache-Control": "public, max-age=2592000"})
