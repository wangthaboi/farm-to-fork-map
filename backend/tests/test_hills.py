from io import BytesIO

import httpx
from PIL import Image

from app.api import hills


def test_hill_tiles_are_shrunk_and_kept(visitor, monkeypatch):
    raw = BytesIO()
    Image.new("RGB", (512, 512), (133, 20, 7)).save(raw, "WEBP", lossless=True)
    asked = []

    async def fake(url):
        asked.append(url)
        return httpx.Response(200, content=raw.getvalue(), request=httpx.Request("GET", url))

    monkeypatch.setattr(hills.client, "get", fake)
    for _ in range(2):
        reply = visitor.get("/api/hills/9/381/215.webp")
        assert reply.status_code == 200
        tile = Image.open(BytesIO(reply.content))
        assert (tile.size, tile.convert("RGB").getpixel((9, 9))) == ((256, 256), (133, 20, 7))
    assert len(asked) == 1


def test_hill_tiles_outside_india_are_never_fetched(visitor, monkeypatch):
    monkeypatch.setattr(hills.client, "get", lambda *a, **k: 1 / 0)
    for path in ("9/0/0", "12/3053/1725", "9/381/9999", "-1/0/0"):
        assert visitor.get(f"/api/hills/{path}.webp").status_code == 404


def test_hills_going_down_is_not_a_crash(visitor, monkeypatch):
    async def down(url):
        raise httpx.ConnectError("down")

    monkeypatch.setattr(hills.client, "get", down)
    assert visitor.get("/api/hills/9/380/215.webp").status_code == 503
    assert not hills.waiting
