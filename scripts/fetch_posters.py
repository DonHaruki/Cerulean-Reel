# -*- coding: utf-8 -*-
"""
Cerulean Reel · 潮蓝映志 — 严格核验零错配海报抓取脚本 (scripts/fetch_posters.py)

分级抓取优先级（杜绝书籍封面、真人/动画混配与同名电影错配）：
  Tier 0: posters_manual/<id>.{jpg,jpeg,png,webp}（用户手动确认海报，最高优先级）
  Tier 1: scripts/verified_mappings.local.json（Wikidata P4529→P345 / Tavily 交叉核验 / 严格分型 Bangumi type=2/6）
  Tier 2: 仅对仍无精确映射的极少数条目启用严格分型兜底（动画仅限 Bangumi type=2；绝不允许 type=1 书籍 / type=3 音乐 / type=4 游戏）

支持参数：
  --reverify   对照旧缓存比对底层图片标识，自动重抓覆盖所有已发现错配的海报并产出审计报告
  --force      全部强制重新下载
  --workers N  并发线程数（默认 8）
"""
from __future__ import annotations

import argparse
import io
import json
import re
import threading
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime
from pathlib import Path
from typing import Any

import requests
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "public" / "data"
POSTERS_DIR = REPO_ROOT / "public" / "posters"
MANUAL_DIR = REPO_ROOT / "posters_manual"
VERIFIED_FILE = REPO_ROOT / "scripts" / "verified_mappings.local.json"
CACHE_FILE = REPO_ROOT / "scripts" / ".poster_cache.local.json"
MISSING_MD = REPO_ROOT / "scripts" / "missing_posters.local.md"
AUDIT_MD = REPO_ROOT / "scripts" / "poster_audit_report.local.md"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8,ja;q=0.7",
}

TARGET_W, TARGET_H = 300, 450
ANIME_MEDIA = {"动画电影", "动画番剧/OVA"}
SERIES_MEDIA = {"剧集", "特摄剧", "综艺"}
cache_lock = threading.Lock()


def load_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def img_fingerprint(url: str) -> str:
    if not url:
        return ""
    m = re.search(r"(MV5[A-Za-z0-9_+=/]+)", url)
    if m:
        return m.group(1)
    return url.replace("http://", "https://").split("?")[0]


def save_webp_and_accent(img_bytes: bytes, out_path: Path) -> str:
    img = Image.open(io.BytesIO(img_bytes))
    img = ImageOps.exif_transpose(img).convert("RGB")
    w, h = img.size
    if w < 120 or h < 120:
        raise ValueError(f"Image too small: {w}x{h}")
    if w > h * 1.15:
        # Landscape title card: blurred backdrop + uncropped centered foreground
        bg = ImageOps.fit(img, (TARGET_W, TARGET_H), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
        bg = bg.filter(ImageFilter.GaussianBlur(radius=14))
        bg = ImageEnhance.Brightness(bg).enhance(0.72)
        fg = img.copy()
        fg.thumbnail((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)
        offset = ((TARGET_W - fg.width) // 2, (TARGET_H - fg.height) // 2)
        bg.paste(fg, offset)
        fitted = bg
    else:
        fitted = ImageOps.fit(img, (TARGET_W, TARGET_H), method=Image.Resampling.LANCZOS, centering=(0.5, 0.45))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fitted.save(out_path, "WEBP", quality=80, method=6)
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


def download_bytes(url: str, timeout: int = 12) -> bytes | None:
    for attempt in range(3):
        try:
            r = requests.get(url, headers=HEADERS, timeout=timeout)
            if r.status_code == 200 and r.content and len(r.content) > 4096:
                ct = r.headers.get("Content-Type", "").lower()
                if "image" in ct or r.content[:4] in (b"\xff\xd8\xff\xe0", b"\xff\xd8\xff\xe1", b"\x89PNG", b"RIFF"):
                    return r.content
            if r.status_code in (404, 403):
                return None
        except Exception:
            time.sleep(0.4 * (attempt + 1))
    return None


def norm(s: str) -> str:
    return re.sub(r"[\s:：·\-—_,'\"!?！？。、「」『』《》()（）/]+", "", (s or "").lower())


def strict_bangumi_fallback(item: dict[str, Any]) -> tuple[str | None, str, str]:
    media = item.get("media", "")
    country = item.get("country", "")
    if media in ANIME_MEDIA:
        btype = 2
    elif country == "日本" and media in SERIES_MEDIA:
        btype = 6
    else:
        return None, "", ""

    for q in (item.get("alt", ""), item["title"]):
        term = (q or "").strip()
        if not term:
            continue
        try:
            r = requests.get(
                f"https://api.bgm.tv/search/subject/{urllib.parse.quote(term)}",
                params={"type": btype, "responseGroup": "small", "max_results": 5},
                headers={"User-Agent": "CeruleanReel/1.0"},
                timeout=8,
            )
            if r.status_code != 200:
                continue
            tn = norm(term)
            for it in r.json().get("list", []):
                if it.get("type") != btype:
                    continue
                if norm(it.get("name", "")) == tn or norm(it.get("name_cn", "")) == tn:
                    img = ((it.get("images") or {}).get("large") or "").replace("http://", "https://")
                    if img:
                        return img, f"bangumi_type{btype}_fallback", it.get("name_cn") or it.get("name") or ""
        except Exception:
            continue
    return None, "", ""


def fetch_one(
    item: dict[str, Any],
    verified_map: dict[str, Any],
    cache: dict[str, Any],
    reverify: bool,
    force: bool,
) -> dict[str, Any]:
    item_id = item["id"]
    title = item["title"]
    out_path = POSTERS_DIR / f"{item_id}.webp"
    old_rec = cache.get(item_id, {}) if isinstance(cache.get(item_id), dict) else {}
    old_url = old_rec.get("url", "")
    old_src = old_rec.get("source", "")

    # Tier 0: User manual overrides always win
    for ext in (".jpg", ".jpeg", ".png", ".webp"):
        mp = MANUAL_DIR / f"{item_id}{ext}"
        if mp.exists():
            if not force and out_path.exists() and old_src == "manual":
                return {"id": item_id, "title": title, "status": "kept_manual", "source": "manual"}
            try:
                accent = save_webp_and_accent(mp.read_bytes(), out_path)
                with cache_lock:
                    cache[item_id] = {"source": "manual", "accent": accent, "url": ""}
                return {"id": item_id, "title": title, "status": "manual", "source": "manual"}
            except Exception:
                pass

    # Tier 1: Authoritative verified mapping
    ver = verified_map.get(item_id)
    if ver and ver.get("poster_url"):
        # Hard guard: reject forbidden Bangumi types (book=1, music=3, game=4)
        if ver.get("bgm_type") in (1, 3, 4):
            return {"id": item_id, "title": title, "status": "rejected_type", "source": "none"}

        new_url = ver["poster_url"]
        same_img = img_fingerprint(old_url) == img_fingerprint(new_url)
        if not force and out_path.exists() and out_path.stat().st_size > 1000 and same_img:
            return {"id": item_id, "title": title, "status": "kept_verified", "source": ver["method"]}

        raw = download_bytes(new_url)
        if raw:
            try:
                accent = save_webp_and_accent(raw, out_path)
                replaced = bool(old_url) and not same_img
                with cache_lock:
                    cache[item_id] = {
                        "source": ver["method"],
                        "accent": accent,
                        "url": new_url,
                        "imdb_id": ver.get("imdb_id", ""),
                        "bgm_id": ver.get("bgm_id", ""),
                        "verified_title": ver.get("verified_title", ""),
                        "verified_year": ver.get("verified_year", ""),
                    }
                return {
                    "id": item_id,
                    "title": title,
                    "status": "replaced" if replaced else "downloaded",
                    "source": ver["method"],
                    "old_src": old_src,
                    "old_url": old_url,
                    "new_url": new_url,
                    "verified_title": ver.get("verified_title", ""),
                    "verified_year": ver.get("verified_year", ""),
                    "ref_id": ver.get("imdb_id") or (f"bgm:{ver.get('bgm_id')}" if ver.get("bgm_id") else ""),
                }
            except Exception:
                pass

    # If already cached and not reverifying, keep
    if not reverify and not force and out_path.exists() and out_path.stat().st_size > 1000:
        return {"id": item_id, "title": title, "status": "kept_cached", "source": old_src or "cached"}

    # Tier 2: Strict type-safe fallback (only if verified mapping absent)
    fb_url, fb_src, fb_title = strict_bangumi_fallback(item)
    if fb_url:
        raw = download_bytes(fb_url)
        if raw:
            try:
                accent = save_webp_and_accent(raw, out_path)
                with cache_lock:
                    cache[item_id] = {"source": fb_src, "accent": accent, "url": fb_url, "verified_title": fb_title}
                return {"id": item_id, "title": title, "status": "fallback_verified", "source": fb_src}
            except Exception:
                pass

    # Leave existing file if present during reverify but flag as unverified
    if out_path.exists() and out_path.stat().st_size > 1000:
        return {"id": item_id, "title": title, "status": "kept_unverified", "source": old_src or "unverified"}
    return {"id": item_id, "title": title, "status": "missing", "source": "missing"}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--reverify", action="store_true", help="Cross-check and replace mismatched posters")
    parser.add_argument("--force", action="store_true", help="Force re-download all posters")
    parser.add_argument("--workers", type=int, default=8, help="Concurrent workers")
    args = parser.parse_args()

    verified_map = load_json(VERIFIED_FILE, {})
    cache = load_json(CACHE_FILE, {})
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
        })
    for w in watchlist:
        tasks.append({
            "id": w["id"],
            "title": w["title"],
            "alt": w.get("originalTitle", ""),
            "country": w.get("country", ""),
            "media": "电影",
        })

    print(
        f"Running strict poster fetch for {len(tasks)} titles "
        f"(verified_map={len(verified_map)}, reverify={args.reverify}, workers={args.workers})...",
        flush=True,
    )

    stats: dict[str, int] = {}
    replaced: list[dict[str, Any]] = []
    missing: list[tuple[str, str]] = []
    unverified_kept: list[tuple[str, str]] = []
    done = 0

    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futs = [pool.submit(fetch_one, it, verified_map, cache, args.reverify, args.force) for it in tasks]
        for fut in as_completed(futs):
            res = fut.result()
            done += 1
            st = res["status"]
            stats[st] = stats.get(st, 0) + 1
            if st == "replaced":
                replaced.append(res)
            elif st == "missing":
                missing.append((res["id"], res["title"]))
            elif st == "kept_unverified":
                unverified_kept.append((res["id"], res["title"]))
            if done % 100 == 0 or done == len(tasks):
                print(
                    f"  Progress: {done}/{len(tasks)} | Replaced: {len(replaced)} | Missing: {len(missing)}",
                    flush=True,
                )

    CACHE_FILE.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")

    # Write audit report
    alines = [
        "# 潮蓝映志 · 海报交叉核验纠偏报告（仅本地留存）",
        "",
        f"> 生成时间：{datetime.now().strftime('%Y-%m-%d %H:%M')} · 核验总数 **{len(tasks)}** 部",
        f"> 统计：`{json.dumps(stats, ensure_ascii=False)}`",
        f"> 本次揪出并覆盖替换错配海报：**{len(replaced)}** 张 · 保留未自动核验：**{len(unverified_kept)}** 部 · 缺失：**{len(missing)}** 部",
        "",
        "## 一、本次替换修正的海报对照（前 100 条）",
        "",
        "| ID | 片名 | 旧来源 | 新核验来源 | 核验片名 / 年份 | 参考编号 |",
        "| :--- | :--- | :--- | :--- | :--- | :--- |",
    ]
    for r in sorted(replaced, key=lambda x: x["id"])[:100]:
        alines.append(
            f"| `{r['id']}` | 《{r['title']}》 | `{r.get('old_src','')}` | `{r['source']}` | "
            f"{r.get('verified_title','')} ({r.get('verified_year','')}) | `{r.get('ref_id','')}` |"
        )
    if unverified_kept:
        alines.extend(["", "## 二、仍建议人工扫一眼的未自动核验条目", "", "| ID | 片名 |", "| :--- | :--- |"])
        for uid, utitle in sorted(unverified_kept):
            alines.append(f"| `{uid}` | 《{utitle}》 |")
    AUDIT_MD.write_text("\n".join(alines), encoding="utf-8")

    mlines = [
        "# 未匹配海报清单（仅本地留存）",
        "",
        f"> 缺失 **{len(missing)}** 部",
        "",
    ] + [f"- `{mid}` 《{mtitle}》" for mid, mtitle in sorted(missing)]
    MISSING_MD.write_text("\n".join(mlines), encoding="utf-8")

    print("Status breakdown:", json.dumps(stats, ensure_ascii=False))
    print(f"Replaced mismatches: {len(replaced)} | Unverified kept: {len(unverified_kept)} | Missing: {len(missing)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
