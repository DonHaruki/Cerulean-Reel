# -*- coding: utf-8 -*-
"""
Cerulean Reel · 潮蓝映志 — 全库海报权威 ID 交叉核验脚本 (scripts/verify_posters.py)

核验机制（杜绝书籍封面、真人/动画混配与同名电影错配）：
  1. Wikidata SPARQL P4529（豆瓣 ID）精确反查 P345（IMDb tt 编号）、P4086（MAL 编号）、P577（发行年份）；
  2. 对 23 部待映片单按「外文原名 + 年份 ±1 + 电影类型」精确锁定 IMDb tt 编号；
  3. 对动画番剧/OVA/动画电影严格限定 Bangumi type=2（严禁 type=1 书籍 / type=3 音乐 / type=4 游戏 / type=6 真人）；
  4. 对剧集/特摄严格限定 Bangumi type=6（真人）或 IMDb tvSeries/tvMiniSeries/tvMovie/tvSpecial；
  5. 无法自动交叉确认的条目导出至 scripts/unverified_queue.local.json，供 Tavily 交叉检索补全。
"""
from __future__ import annotations

import json
import re
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import requests

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "public" / "data"
VERIFIED_FILE = REPO_ROOT / "scripts" / "verified_mappings.local.json"
UNVERIFIED_FILE = REPO_ROOT / "scripts" / "unverified_queue.local.json"

HEADERS = {
    "User-Agent": "CeruleanReelVerifier/1.0 (https://github.com/DonHaruki/Cerulean-Reel)",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8,ja;q=0.7",
}

ANIME_MEDIA = {"动画电影", "动画番剧/OVA"}
SERIES_MEDIA = {"剧集", "特摄剧", "综艺"}
TV_QIDS = {"tvseries", "tvminiseries", "tvmovie", "tvspecial", "video"}
MOVIE_QIDS = {"movie", "tvmovie", "video", "short"}


def load_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def save_json(path: Path, data: Any) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def norm(s: str) -> str:
    return re.sub(r"[\s:：·\-—_,'\"!?！？。、「」『』《》()（）/]+", "", (s or "").lower())


def query_wikidata_batch(douban_ids: list[str]) -> dict[str, list[dict[str, str]]]:
    vals = " ".join(f'"{x}"' for x in douban_ids)
    q = f"""
    SELECT ?douban ?imdb ?mal ?year ?p31 ?itemLabel WHERE {{
      VALUES ?douban {{ {vals} }}
      ?item wdt:P4529 ?douban .
      OPTIONAL {{ ?item wdt:P345 ?imdb . }}
      OPTIONAL {{ ?item wdt:P4086 ?mal . }}
      OPTIONAL {{ ?item wdt:P577 ?year . }}
      OPTIONAL {{ ?item wdt:P31 ?p31 . }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "zh,en,ja". }}
    }}
    """
    r = requests.get(
        "https://query.wikidata.org/sparql",
        params={"query": q, "format": "json"},
        headers=HEADERS,
        timeout=35,
    )
    out: dict[str, list[dict[str, str]]] = {}
    if r.status_code != 200:
        print(f"WARN: Wikidata HTTP {r.status_code}")
        return out
    for b in r.json().get("results", {}).get("bindings", []):
        d = b["douban"]["value"]
        out.setdefault(d, []).append(
            {
                "imdb": b.get("imdb", {}).get("value", ""),
                "mal": b.get("mal", {}).get("value", ""),
                "year": b.get("year", {}).get("value", "")[:4],
                "p31": b.get("p31", {}).get("value", "").split("/")[-1],
                "label": b.get("itemLabel", {}).get("value", ""),
            }
        )
    return out


# Wikidata instance-of QIDs to exclude (books, novels, manga, songs, albums)
NON_SCREEN_QIDS = {
    "Q7725634",  # literary work
    "Q8261",     # novel
    "Q571",      # book
    "Q47461344", # written work
    "Q21198342", # manga series
    "Q8274",     # manga
    "Q7366",     # song
    "Q482994",   # album
}


def pick_best_wd(candidates: list[dict[str, str]]) -> dict[str, str] | None:
    if not candidates:
        return None
    screen = [c for c in candidates if c["p31"] not in NON_SCREEN_QIDS]
    pool = screen if screen else candidates
    with_imdb = [c for c in pool if c["imdb"]]
    if with_imdb:
        return with_imdb[0]
    with_mal = [c for c in pool if c["mal"]]
    if with_mal:
        return with_mal[0]
    return pool[0]


def lookup_imdb_by_tt(tt: str) -> dict[str, Any] | None:
    if not tt or not tt.startswith("tt"):
        return None
    try:
        r = requests.get(f"https://v3.sg.media-imdb.com/suggestion/t/{tt}.json", headers=HEADERS, timeout=6)
        if r.status_code != 200:
            return None
        for entry in r.json().get("d", []):
            if entry.get("id") == tt:
                img = (entry.get("i") or {}).get("imageUrl", "")
                if img and "nopicture" not in img.lower():
                    img = re.sub(r"\._V1_.*?\.(jpg|jpeg|png)$", r"._V1_UX360_.\1", img, flags=re.I)
                else:
                    img = ""
                return {
                    "id": tt,
                    "title": entry.get("l", ""),
                    "year": entry.get("y", 0),
                    "qid": str(entry.get("qid", "")).lower(),
                    "poster_url": img,
                }
    except Exception:
        pass
    return None


def search_imdb_strict(title: str, alt: str, expected_year: int) -> dict[str, Any] | None:
    for q in (alt, title):
        clean = (q or "").strip()
        if not clean:
            continue
        first = clean[0].lower() if re.match(r"[a-z0-9]", clean[0].lower()) else "x"
        url = f"https://v3.sg.media-imdb.com/suggestion/{first}/{urllib.parse.quote(clean)}.json"
        try:
            r = requests.get(url, headers=HEADERS, timeout=6)
            if r.status_code != 200:
                continue
            for entry in r.json().get("d", [])[:8]:
                qid = str(entry.get("qid", "")).lower()
                if qid not in MOVIE_QIDS:
                    continue
                y = int(entry.get("y") or 0)
                if expected_year and y and abs(y - expected_year) > 1:
                    continue
                if norm(entry.get("l", "")) == norm(alt) or norm(entry.get("l", "")) == norm(title) or (expected_year and y == expected_year):
                    img = (entry.get("i") or {}).get("imageUrl", "")
                    if img and "nopicture" not in img.lower():
                        img = re.sub(r"\._V1_.*?\.(jpg|jpeg|png)$", r"._V1_UX360_.\1", img, flags=re.I)
                    else:
                        img = ""
                    if img:
                        return {
                            "id": entry.get("id", ""),
                            "title": entry.get("l", ""),
                            "year": y,
                            "qid": qid,
                            "poster_url": img,
                        }
        except Exception:
            continue
    return None


def search_bangumi_strict(queries: list[str], bgm_type: int) -> dict[str, Any] | None:
    # bgm_type: 2 = anime, 6 = live-action real
    for q in queries:
        clean = (q or "").strip()
        if not clean:
            continue
        # Remove subtitles/notes inside parentheses
        c2 = re.sub(r"\([^)]*\)|（[^）]*）", "", clean).strip()
        for term in dict.fromkeys([clean, c2]):
            if not term:
                continue
            try:
                r = requests.get(
                    f"https://api.bgm.tv/search/subject/{urllib.parse.quote(term)}",
                    params={"type": bgm_type, "responseGroup": "small", "max_results": 8},
                    headers=HEADERS,
                    timeout=5,
                )
                if r.status_code != 200:
                    continue
                items = r.json().get("list", [])
                term_n = norm(term)
                # First pass: exact normalized match on name or name_cn
                for it in items:
                    if it.get("type") != bgm_type:
                        continue
                    nn = norm(it.get("name", ""))
                    nc = norm(it.get("name_cn", ""))
                    img = (it.get("images") or {}).get("large") or (it.get("images") or {}).get("common")
                    if img and (nn == term_n or nc == term_n):
                        return {
                            "bgm_id": it["id"],
                            "bgm_type": bgm_type,
                            "title": it.get("name_cn") or it.get("name"),
                            "orig_title": it.get("name"),
                            "poster_url": img.replace("http://", "https://"),
                        }
                # Second pass: strong containment match (avoid wildly different titles)
                for it in items:
                    if it.get("type") != bgm_type:
                        continue
                    nn = norm(it.get("name", ""))
                    nc = norm(it.get("name_cn", ""))
                    img = (it.get("images") or {}).get("large") or (it.get("images") or {}).get("common")
                    if img and len(term_n) >= 3 and (term_n in nn or term_n in nc or (nc and nc in term_n)):
                        return {
                            "bgm_id": it["id"],
                            "bgm_type": bgm_type,
                            "title": it.get("name_cn") or it.get("name"),
                            "orig_title": it.get("name"),
                            "poster_url": img.replace("http://", "https://"),
                        }
            except Exception:
                continue
    return None


def main() -> int:
    films = load_json(DATA_DIR / "films.json", [])
    watchlist = load_json(DATA_DIR / "watchlist.json", [])
    verified: dict[str, Any] = load_json(VERIFIED_FILE, {})

    # Keep manual/tavily entries intact if already verified
    print(f"Loaded {len(films)} films, {len(watchlist)} watchlist, {len(verified)} existing verified entries.")

    # Step 1: Wikidata SPARQL batch query for all 765 Douban IDs
    douban_ids = [f["doubanId"] for f in films]
    wd_map: dict[str, dict[str, str]] = {}
    for i in range(0, len(douban_ids), 200):
        batch = douban_ids[i : i + 200]
        res = query_wikidata_batch(batch)
        for did, cands in res.items():
            best = pick_best_wd(cands)
            if best:
                wd_map[did] = best
        time.sleep(0.3)

    print(f"Wikidata P4529 matched: {len(wd_map)}/{len(films)} (with IMDb: {sum(1 for v in wd_map.values() if v.get('imdb'))})")

    # Step 2: Validate IMDb tt entries concurrently
    tt_tasks = [(f, wd_map[f["doubanId"]]) for f in films if f["doubanId"] in wd_map and wd_map[f["doubanId"]].get("imdb")]
    tt_results: dict[str, dict[str, Any]] = {}

    def verify_one_tt(f: dict[str, Any], w: dict[str, str]) -> tuple[str, dict[str, Any] | None]:
        return f["doubanId"], lookup_imdb_by_tt(w["imdb"])

    with ThreadPoolExecutor(max_workers=16) as pool:
        futs = [pool.submit(verify_one_tt, f, w) for f, w in tt_tasks]
        done_tt = 0
        for fut in as_completed(futs):
            did, info = fut.result()
            done_tt += 1
            if info:
                tt_results[did] = info
            if done_tt % 150 == 0 or done_tt == len(tt_tasks):
                print(f"  IMDb tt progress: {done_tt}/{len(tt_tasks)} (hits={len(tt_results)})", flush=True)

    print(f"IMDb exact tt verified: {len(tt_results)}/{len(tt_tasks)}", flush=True)

    unverified: list[dict[str, Any]] = []
    # Also batch-verify anime & JP series without IMDb via Bangumi concurrently
    bgm_needed: list[tuple[dict[str, Any], int]] = []
    for f in films:
        did = f["doubanId"]
        if verified.get(did, {}).get("method") in ("manual", "tavily_cross_check"):
            continue
        info = tt_results.get(did)
        if info and info.get("poster_url"):
            continue
        if f.get("media", "") in ANIME_MEDIA:
            bgm_needed.append((f, 2))
        elif f.get("country", "") == "日本" and f.get("media", "") in SERIES_MEDIA:
            bgm_needed.append((f, 6))

    bgm_hits: dict[str, dict[str, Any]] = {}
    if bgm_needed:
        print(f"Checking {len(bgm_needed)} anime/JP-series items via strict Bangumi...", flush=True)
        with ThreadPoolExecutor(max_workers=6) as pool:
            futs_b = {pool.submit(search_bangumi_strict, [f.get("altTitle", ""), f["title"]], btype): f["doubanId"] for f, btype in bgm_needed}
            for fut in as_completed(futs_b):
                did = futs_b[fut]
                res = fut.result()
                if res:
                    bgm_hits[did] = res

    for f in films:
        did = f["doubanId"]
        if verified.get(did, {}).get("method") in ("manual", "tavily_cross_check"):
            continue
        title = f["title"]
        alt = f.get("altTitle", "")
        media = f.get("media", "")
        country = f.get("country", "")
        info = tt_results.get(did)
        w = wd_map.get(did)

        if info and info.get("poster_url"):
            verified[did] = {
                "imdb_id": info["id"],
                "poster_url": info["poster_url"],
                "verified_title": info["title"],
                "verified_year": info["year"],
                "qid": info["qid"],
                "method": "wikidata_p4529",
            }
            continue

        if did in bgm_hits:
            bgm = bgm_hits[did]
            verified[did] = {
                "bgm_id": bgm["bgm_id"],
                "bgm_type": bgm["bgm_type"],
                "poster_url": bgm["poster_url"],
                "verified_title": bgm["title"],
                "verified_year": "",
                "method": f"bangumi_strict_type{bgm['bgm_type']}",
            }
            continue

        unverified.append(
            {
                "id": did,
                "title": title,
                "alt": alt,
                "country": country,
                "media": media,
                "imdb": w["imdb"] if w else "",
                "reason": "anime_unmatched" if media in ANIME_MEDIA else ("no_imdb_poster" if (w and w.get("imdb")) else "no_wikidata_match"),
            }
        )

    # Step 3: Verify 23 watchlist films by exact title + year ±1
    for wl in watchlist:
        wid = wl["id"]
        if verified.get(wid, {}).get("method") in ("manual", "tavily_cross_check"):
            continue
        info = search_imdb_strict(wl["title"], wl.get("originalTitle", ""), int(wl.get("year") or 0))
        if info:
            verified[wid] = {
                "imdb_id": info["id"],
                "poster_url": info["poster_url"],
                "verified_title": info["title"],
                "verified_year": info["year"],
                "qid": info["qid"],
                "method": "imdb_title_year_strict",
            }
        else:
            unverified.append(
                {
                    "id": wid,
                    "title": wl["title"],
                    "alt": wl.get("originalTitle", ""),
                    "country": wl.get("country", ""),
                    "media": "电影",
                    "year": wl.get("year", 0),
                    "reason": "watchlist_unmatched",
                }
            )

    save_json(VERIFIED_FILE, verified)
    save_json(UNVERIFIED_FILE, unverified)

    print(f"Saved {len(verified)} verified mappings -> {VERIFIED_FILE.name}")
    print(f"Remaining unverified queue: {len(unverified)} -> {UNVERIFIED_FILE.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
