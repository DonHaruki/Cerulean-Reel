# -*- coding: utf-8 -*-
"""
Cerulean Reel · 潮蓝映志 — 公开仓库隐私脱敏与完整性审计脚本 (scripts/privacy_audit.py)

硬门禁：
- 扫描 src/、public/、dist/（若存在）及根目录公开文本文件；
- 通用禁忌正则 + .privacy_patterns.local.json 本地私有黑名单；
- 校验 4 个核心 JSON 数据文件结构与量级，全部通过返回 Exit Code 0。
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = REPO_ROOT / "public"
DATA_DIR = PUBLIC_DIR / "data"
SRC_DIR = REPO_ROOT / "src"
DIST_DIR = REPO_ROOT / "dist"
LOCAL_PATTERNS_FILE = REPO_ROOT / ".privacy_patterns.local.json"

GENERIC_FORBIDDEN = [
    ("Windows drive path", re.compile(r"(?<![A-Za-z0-9])[A-Za-z]:\\")),
    ("file:// URI", re.compile(r"file:///", re.I)),
    ("AppData path", re.compile(r"AppData[/\\]+Roaming", re.I)),
    ("Email address", re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")),
    ("Unconverted Obsidian embed", re.compile(r"!\[\[")),
    ("Unconverted Wiki link", re.compile(r"\[\[[^\]]+\]\]")),
]

# Email regex should ignore harmless font/URL patterns if any — checked per line below.
ALLOWED_EMAIL_SUBSTRINGS = ("example.com", "noreply@")

ROOT_PUBLIC_FILES = [
    "README.md",
    "index.html",
    "package.json",
    "vite.config.ts",
    "tsconfig.json",
    "tailwind.config.js",
    ".gitignore",
    ".sync.local.example.json",
    ".privacy_patterns.local.example.json",
    ".comment_overrides.local.example.json",
    "sync_and_publish.ps1",
    "scripts/sync.py",
    "scripts/fetch_posters.py",
    "scripts/privacy_audit.py",
]

TEXT_EXTS = {".html", ".css", ".js", ".ts", ".tsx", ".json", ".svg", ".txt", ".md", ".webmanifest", ".yml", ".yaml", ".ps1", ".py"}


def load_local_patterns() -> list[tuple[str, re.Pattern[str]]]:
    if not LOCAL_PATTERNS_FILE.exists():
        print("WARN: .privacy_patterns.local.json not found — running generic rules only.")
        return []
    raw = json.loads(LOCAL_PATTERNS_FILE.read_text(encoding="utf-8"))
    out: list[tuple[str, re.Pattern[str]]] = []
    for item in raw:
        flags = re.I if item.get("ignore_case") else 0
        out.append((item["label"], re.compile(item["pattern"], flags)))
    return out


def scan_file(fp: Path, rel: str, patterns: list[tuple[str, re.Pattern[str]]], errors: list[str], check_json_nan: bool = False) -> None:
    content = fp.read_text(encoding="utf-8", errors="replace")
    for label, rx in patterns:
        m = rx.search(content)
        if m:
            matched = m.group(0)
            if label == "Email address" and any(a in matched for a in ALLOWED_EMAIL_SUBSTRINGS):
                continue
            # Ignore generic JS/TS regex literals inside privacy_audit.py itself
            if rel.endswith("scripts/privacy_audit.py") and label in ("Windows drive path", "file:// URI", "AppData path", "Unconverted Obsidian embed", "Unconverted Wiki link"):
                continue
            snippet = content[max(0, m.start() - 18): m.end() + 18].replace("\n", " ")
            errors.append(f"[PRIVACY] {rel} matched {label}: ...{snippet}...")
    if check_json_nan and fp.suffix.lower() == ".json":
        if re.search(r"\bNaN\b|\bInfinity\b", content):
            errors.append(f"[JSON] {rel} contains NaN/Infinity")


def main() -> int:
    errors: list[str] = []
    local_patterns = load_local_patterns()
    all_patterns = GENERIC_FORBIDDEN + local_patterns

    scanned = 0
    for base, name in ((PUBLIC_DIR, "public"), (SRC_DIR, "src")):
        if not base.exists():
            continue
        for fp in sorted(base.rglob("*")):
            if not fp.is_file() or fp.suffix.lower() not in TEXT_EXTS:
                continue
            scanned += 1
            scan_file(fp, f"{name}/{fp.relative_to(base).as_posix()}", all_patterns, errors, check_json_nan=True)

    # Scan dist/ if built
    dist_scanned = 0
    if DIST_DIR.exists():
        for fp in sorted(DIST_DIR.rglob("*")):
            if not fp.is_file() or fp.suffix.lower() not in TEXT_EXTS:
                continue
            dist_scanned += 1
            # For compiled vendor bundles, check local private patterns only (vendor JS may contain harmless email-like strings)
            is_vendor_js = fp.suffix.lower() == ".js" and "/assets/" in fp.as_posix()
            pats = local_patterns if is_vendor_js else all_patterns
            scan_file(fp, f"dist/{fp.relative_to(DIST_DIR).as_posix()}", pats, errors, check_json_nan=False)

    # Scan root public files (local patterns only, plus generic on data)
    root_scanned = 0
    for rel in ROOT_PUBLIC_FILES:
        rp = REPO_ROOT / rel
        if not rp.is_file():
            continue
        root_scanned += 1
        scan_file(rp, rel, local_patterns, errors)

    # Validate robots.txt
    if not (PUBLIC_DIR / "robots.txt").is_file():
        errors.append("[MISSING] public/robots.txt missing")

    # Validate core JSONs
    required = {
        "films.json": lambda d: len(d) >= 760,
        "watchlist.json": lambda d: len(d) >= 20,
        "essays.json": lambda d: len(d) >= 5,
        "analytics.json": lambda d: isinstance(d, dict) and d.get("kpis", {}).get("total", 0) >= 760,
    }
    for fname, check_fn in required.items():
        p = DATA_DIR / fname
        if not p.is_file() or p.stat().st_size == 0:
            errors.append(f"[DATA] Missing or empty public/data/{fname}")
            continue
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            if not check_fn(data):
                errors.append(f"[SANITY] public/data/{fname} failed sanity threshold")
        except Exception as exc:
            errors.append(f"[JSON] Failed to parse public/data/{fname}: {exc}")

    print(
        f"Audit scanned: src+public={scanned}, dist={dist_scanned}, root={root_scanned}, "
        f"local_rules={len(local_patterns)}"
    )
    if errors:
        print(f"FAIL ({len(errors)} issues):")
        for e in errors[:40]:
            print(" ", e)
        return 1

    print("PASS: All privacy,脱敏, and data-integrity checks succeeded.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
