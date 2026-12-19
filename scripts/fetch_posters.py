# -*- coding: utf-8 -*-
"""
Cerulean Reel · 潮蓝映志 — 多源免 Key 海报自动抓取与 WebP 压缩脚本 (scripts/fetch_posters.py)

瀑布优先级：
  0. posters_manual/<id>.{jpg,jpeg,png,webp}（本地手动覆盖优先）
  1. TMDB API（仅在 .sync.local.json 配置 tmdb_api_key 时启用）
  2. IMDb Public Suggestion API（免 Key，主力）
  3. Bangumi API（免 Key，极适合日本动画/特摄/日剧）
  4. Wikipedia MediaWiki API（zh/en 双语 pageimages）
  5. 豆瓣公开页 og:image（温和限流 + 连续 5 次受阻自动熔断）

输出：public/posters/<id>.webp（宽度约 300px，竖版 2:3 居中裁切，quality=80）
"""
from __future__ import annotations

import argparse
import html
import io
import json
import re
import threading
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import requests
from PIL import Image, ImageOps

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "public" / "data"
POSTERS_DIR = REPO_ROOT / "public" / "posters"
MANUAL_DIR = REPO_ROOT / "posters_manual"
SYNC_CONFIG = REPO_ROOT / ".sync.local.json"
CACHE_FILE = REPO_ROOT / "scripts" / ".poster_cache.local.json"
MISSING_MD = REPO_ROOT / "scripts" / "missing_posters.local.md"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8,ja;q=0.7",
}

TARGET_W, TARGET_H = 300, 450
douban_lock = threading.Lock()
douban_fail_streak = 0
douban_tripped = False
cache_lock = threading.Lock()


def load_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def save_webp_and_accent(img_bytes: bytes, out_path: Path) -> str:
    img = Image.open(io.BytesIO(img_bytes))
    img = ImageOps.exif_transpose(img).convert("RGB")
    w, h = img.size
    if w < 120 or h < 120:
        raise ValueError(f"Image too small: {w}x{h}")
    # Fit into crisp 300x450 portrait poster
    fitted = ImageOps.fit(img, (TARGET_W, TARGET_H), method=Image.Resampling.LANCZOS, centering=(0.5, 0.45))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fitted.save(out_path, "WEBP", quality=80, method=6)
    # Extract soft representative accent color
    thumb = fitted.resize((24, 36)).quantize(colors=6).convert("RGB")
    pixels = list(thumb.get_flattened_data()) if hasattr(thumb, "get_flattened_data") else list(thumb.getdata())
    best = (2, 132, 199)
    best_score = -1.0
    for r, g, b in pixels:
        mx, mn = max(r, g, b), min(r, g, b)
        sat = (mx - mn) / (mx + 1)
        lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
        score = sat * (1.0 - abs(lum - 0.45) * 1.3)
        if score > best_score and 0.15 < lum < 0.82:
            best_score = score
            best = (r, g, b)
    return f"#{best[0]:02x}{best[1]:02x}{best[2]:02x}"


def download_bytes(url: str, session: requests.Session, timeout: int = 10) -> bytes | None:
    try:
        r = session.get(url, headers=HEADERS, timeout=timeout, stream=False)
        if r.status_code == 200 and r.content and len(r.content) > 4096:
            ct = r.headers.get("Content-Type", "").lower()
            if "image" in ct or r.content[:4] in (b"\xff\xd8\xff\xe0", b"\xff\xd8\xff\xe1", b"\x89PNG", b"RIFF"):
                return r.content
    except Exception:
        pass
    return None


def try_tmdb(queries: list[str], api_key: str, session: requests.Session) -> tuple[str | None, str]:
    if not api_key:
        return None, ""
    for q in queries:
        try:
            r = session.get(
                "https://api.themoviedb.org/3/search/multi",
                params={"api_key": api_key, "query": q, "language": "zh-CN"},
                timeout=8,
            )
            if r.status_code == 200:
                for item in r.json().get("results", [])[:3]:
                    pp = item.get("poster_path")
                    if pp:
                        return f"https://image.tmdb.org/t/p/w342{pp}", "tmdb"
        except Exception:
            continue
    return None, ""


def try_imdb(queries: list[str], session: requests.Session) -> tuple[str | None, str]:
    for q in queries:
        clean = q.strip()
        if not clean:
            continue
        encoded = urllib.parse.quote(clean)
        first = clean[0].lower()
        if not re.match(r"[a-z0-9]", first):
            first = "x"
        url = f"https://v3.sg.media-imdb.com/suggestion/{first}/{encoded}.json"
        try:
            r = session.get(url, headers=HEADERS, timeout=8)
            if r.status_code != 200:
                continue
            data = r.json()
            for item in data.get("d", [])[:5]:
                qtype = str(item.get("qid", "")).lower()
                if qtype and qtype not in ("movie", "tvseries", "tvminiseries", "tvmovie", "tvspecial", "video", "short", "anime"):
                    continue
                img = item.get("i") or {}
                img_url = img.get("imageUrl", "")
                if img_url and "nopicture" not in img_url.lower():
                    # Request compact 360px portrait from Amazon/IMDb CDN
                    resized = re.sub(r"\._V1_.*?\.(jpg|jpeg|png)$", r"._V1_UX360_.\1", img_url, flags=re.I)
                    return resized, "imdb"
        except Exception:
            continue
    return None, ""


def try_bangumi(queries: list[str], session: requests.Session) -> tuple[str | None, str]:
    bgm_headers = {**HEADERS, "User-Agent": "CeruleanReel/1.0 (https://github.com/DonHaruki/Cerulean-Reel)"}
    for q in queries:
        clean = q.strip()
        if not clean:
            continue
        url = f"https://api.bgm.tv/search/subject/{urllib.parse.quote(clean)}?responseGroup=small&max_results=3"
        try:
            r = session.get(url, headers=bgm_headers, timeout=8)
            if r.status_code != 200:
                continue
            for item in r.json().get("list", [])[:3]:
                imgs = item.get("images") or {}
                img_url = imgs.get("large") or imgs.get("common") or imgs.get("medium")
                if img_url:
                    return img_url, "bangumi"
        except Exception:
            continue
    return None, ""


def try_wikipedia(queries: list[str], session: requests.Session) -> tuple[str | None, str]:
    wiki_headers = {**HEADERS, "User-Agent": "CeruleanReel/1.0 (private archive poster fetcher)"}
    for lang in ("zh", "en"):
        for q in queries:
            clean = q.strip()
            if not clean:
                continue
            try:
                r = session.get(
                    f"https://{lang}.wikipedia.org/w/api.php",
                    params={
                        "action": "query",
                        "format": "json",
                        "prop": "pageimages",
                        "piprop": "thumbnail",
                        "pithumbsize": 400,
                        "generator": "search",
                        "gsrsearch": clean,
                        "gsrlimit": 2,
                    },
                    headers=wiki_headers,
                    timeout=8,
                )
                if r.status_code != 200:
                    continue
                pages = (r.json().get("query") or {}).get("pages") or {}
                for page in pages.values():
                    thumb = (page.get("thumbnail") or {}).get("source", "")
                    if thumb and not thumb.lower().endswith(".svg"):
                        return thumb, f"wiki-{lang}"
            except Exception:
                continue
    return None, ""


def try_douban(douban_url: str, session: requests.Session) -> tuple[str | None, str]:
    global douban_fail_streak, douban_tripped
    if not douban_url:
        return None, ""
    with douban_lock:
        if douban_tripped:
            return None, ""
    try:
        time.sleep(0.35)
        r = session.get(douban_url, headers=HEADERS, timeout=8)
        if r.status_code in (403, 418, 429) or r.status_code >= 500:
            with douban_lock:
                douban_fail_streak += 1
                if douban_fail_streak >= 5:
                    douban_tripped = True
            return None, ""
        text = r.text
        m = re.search(r'<meta\s+property=["\']og:image["\']\s+content=["\']([^"\']+)["\']', text, re.I)
        if m:
            url = html.unescape(m.group(1)).strip()
            if url and "default" not in url.lower():
                with douban_lock:
                    douban_fail_streak = 0
                return url, "douban"
    except Exception:
        with douban_lock:
            douban_fail_streak += 1
            if douban_fail_streak >= 5:
                douban_tripped = True
    return None, ""


def build_queries(title: str, alt_title: str) -> list[str]:
    out: list[str] = []
    for raw in (alt_title, title):
        s = raw.strip()
        if not s:
            continue
        # Remove bracketed notes like (电影版)
        s_clean = re.sub(r"\([^)]*\)|（[^）]*）", "", s).strip()
        for cand in (s, s_clean):
            if cand and cand not in out:
                out.append(cand)
    return out[:4]


def fetch_one(item: dict[str, Any], tmdb_key: str, force: bool, cache: dict[str, Any]) -> tuple[str, str, str, bool]:
    item_id = item["id"]
    title = item["title"]
    alt = item["alt"]
    douban_url = item.get("doubanUrl", "")
    out_path = POSTERS_DIR / f"{item_id}.webp"

    # 0. Manual override always wins
    for ext in (".jpg", ".jpeg", ".png", ".webp"):
        mp = MANUAL_DIR / f"{item_id}{ext}"
        if mp.exists():
            try:
                accent = save_webp_and_accent(mp.read_bytes(), out_path)
                with cache_lock:
                    cache[item_id] = {"source": "manual", "accent": accent}
                return item_id, title, "manual", True
            except Exception:
                pass

    if not force and out_path.exists() and out_path.stat().st_size > 1000:
        return item_id, title, "cached", True

    session = requests.Session()
    queries = build_queries(title, alt)
    # Prefer Bangumi early for Japanese animation / tokusatsu / drama
    is_jp_media = item.get("country") == "日本" and item.get("media", "") in (
        "动画电影", "动画番剧/OVA", "特摄剧", "特摄电影", "剧集"
    )
    providers = []
    if tmdb_key:
        providers.append(lambda: try_tmdb(queries, tmdb_key, session))
    if is_jp_media:
        providers.extend([
            lambda: try_bangumi(queries, session),
            lambda: try_imdb(queries, session),
            lambda: try_wikipedia(queries, session),
        ])
    else:
        providers.extend([
            lambda: try_imdb(queries, session),
            lambda: try_bangumi(queries, session),
            lambda: try_wikipedia(queries, session),
        ])
    if douban_url:
        providers.append(lambda: try_douban(douban_url, session))

    for fn in providers:
        url, source = fn()
        if not url:
            continue
        raw = download_bytes(url, session)
        if not raw:
            continue
        try:
            accent = save_webp_and_accent(raw, out_path)
            with cache_lock:
                cache[item_id] = {"source": source, "accent": accent, "url": url}
            return item_id, title, source, True
        except Exception:
            continue

    return item_id, title, "missing", False


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="Re-fetch even if WebP exists")
    parser.add_argument("--workers", type=int, default=8, help="Concurrent workers")
    parser.add_argument("--limit", type=int, default=0, help="Optional max items for smoke test")
    args = parser.parse_args()

    cfg = load_json(SYNC_CONFIG, {})
    tmdb_key = str(cfg.get("tmdb_api_key", "")).strip()
    cache: dict[str, Any] = load_json(CACHE_FILE, {})

    films = load_json(DATA_DIR / "films.json", [])
    watchlist = load_json(DATA_DIR / "watchlist.json", [])

    tasks: list[dict[str, Any]] = []
    for f in films:
        tasks.append({
            "id": f["doubanId"],
            "title": f["title"],
            "alt": f.get("altTitle", ""),
            "country": f.get("country", ""),
            "media": f.get("media", ""),
            "doubanUrl": f.get("doubanUrl", ""),
        })
    for w in watchlist:
        tasks.append({
            "id": w["id"],
            "title": w["title"],
            "alt": w.get("originalTitle", ""),
            "country": w.get("country", ""),
            "media": "电影",
            "doubanUrl": "",
        })

    if args.limit > 0:
        tasks = tasks[: args.limit]

    POSTERS_DIR.mkdir(parents=True, exist_ok=True)
    source_stats: dict[str, int] = {}
    missing: list[tuple[str, str]] = []
    done = 0
    total = len(tasks)
    print(f"Fetching posters for {total} titles (workers={args.workers}, tmdb={'on' if tmdb_key else 'off'})...")

    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futs = [pool.submit(fetch_one, item, tmdb_key, args.force, cache) for item in tasks]
        for fut in as_completed(futs):
            item_id, title, src, ok = fut.result()
            done += 1
            source_stats[src] = source_stats.get(src, 0) + 1
            if not ok:
                missing.append((item_id, title))
            if done % 100 == 0 or done == total:
                hit = done - len(missing)
                print(f"  Progress: {done}/{total} | Hits: {hit} ({hit / done * 100:.1f}%) | Missing: {len(missing)}")

    CACHE_FILE.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")

    # Save missing poster report
    mlines = [
        "# 未自动匹配到海报的片目清单（仅本地留存）",
        "",
        f"> 总计 **{total}** 部 · 命中 **{total - len(missing)}** 部（{(total - len(missing)) / total * 100:.1f}%） · 缺失 **{len(missing)}** 部",
        "> 手动补图方式：将海报保存为 `posters_manual/<ID>.jpg`（或 `.png`/`.webp`），再运行 `py scripts/fetch_posters.py` 与 `py scripts/sync.py`。",
        "",
        "| ID | 片名 |",
        "| :--- | :--- |",
    ]
    for mid, mtitle in sorted(missing):
        mlines.append(f"| `{mid}` | 《{mtitle}》 |")
    MISSING_MD.write_text("\n".join(mlines), encoding="utf-8")

    print("Source breakdown:", json.dumps(source_stats, ensure_ascii=False))
    print(f"Douban breaker tripped: {douban_tripped}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
