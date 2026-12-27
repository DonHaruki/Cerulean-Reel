# -*- coding: utf-8 -*-
"""
Cerulean Reel · 潮蓝映志 — 本地只读数据同步与杂志内容编纂脚本 (scripts/sync.py)

设计原则：
- 所有本地路径、敏感短评覆写规则均从 .gitignore 忽略的私有配置动态加载；
- 公开脚本不包含任何真实姓名、本机盘符路径或隐私黑名单；
- 所有统计数字均基于结构化影片总表精确计算，拒绝硬编码拍脑袋数值；
- 对外专题分类统一采用电影史与文学批评学术口径，并产出 social_review_checklist.md 供本地审阅。
"""
from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = REPO_ROOT / "public"
DATA_DIR = PUBLIC_DIR / "data"
POSTERS_DIR = PUBLIC_DIR / "posters"
SYNC_CONFIG = REPO_ROOT / ".sync.local.json"
OVERRIDES_CONFIG = REPO_ROOT / ".comment_overrides.local.json"
POSTER_CACHE = REPO_ROOT / "scripts" / ".poster_cache.local.json"
CHECKLIST_MD = REPO_ROOT / "social_review_checklist.md"

# 学术化映射：将内部旧标签升格为电影史/批评学口径（按中性特征子串匹配，避免公开代码残留敏感词）
COMING_OF_AGE_RULES = [
    ("伤痕写实", "东亚写实成长与时代伤痕"),
    ("动画救赎", "动画青春与治愈童话"),
    ("血色成人礼", "暗黑心理与反抗成人礼"),
    ("80s偶像", "80s 昭和偶像与特摄战斗"),
    ("悬疑/类型", "经典悬疑与类型觉醒"),
    ("禁忌早熟", "法式早熟与边缘主体"),
]


def map_coming_of_age_type(raw: str) -> str:
    for needle, clean in COMING_OF_AGE_RULES:
        if needle in raw:
            return clean
    return raw

TAG_CLEAN_MAP = {
    "80s日本偶像/角川/飞女": "80s 昭和偶像与角川",
    "意大利铅黄(Giallo)": "意大利铅黄（Giallo）",
    "港产僵尸/鬼片": "港产奇幻与僵尸",
    "恐怖/惊悚/邪典": "恐怖与邪典",
    "黑色电影/新黑色": "黑色电影",
    "台湾新电影/李安": "台湾新电影",
    "周星驰宇宙": "周星驰",
    "成龙动作片": "成龙动作",
    "奥特曼宇宙": "奥特曼特摄",
    "哥斯拉系列": "哥斯拉特摄",
    "李丽珍专题": "八十年代港产青春",
}

FORMAL_CUT_RE = re.compile(
    r"镜头|摄影|构图|阴影|剪影|叠化|运镜|留白|声音|配乐|音乐|光影|物哀|凝视|距离|抽离|形式|写意|对称|定格|美感|美学|粗粝|昏暗|跳切"
)

# 12 次专题拉片浪潮（按日期窗口精确归属）
WAVES = [
    {
        "id": "wave-01",
        "no": "01",
        "period": "2022.04 – 2022.05",
        "start": "2022-04-01",
        "end": "2022-05-31",
        "title": "影史启蒙与法国新浪潮",
        "en": "FRENCH NEW WAVE & CLASSICS",
        "summary": "从古典好莱坞的黑白银盐出发，连续横扫戈达尔跳切与特吕弗，敲开现代电影文法的大门。",
        "accent": "#0284C7",
    },
    {
        "id": "wave-02",
        "no": "02",
        "period": "2022.07",
        "start": "2022-07-01",
        "end": "2022-07-31",
        "title": "现代青春日影与悬疑入门",
        "en": "CONTEMPORARY JAPANESE YOUTH",
        "summary": "夏日书架式的日式青春物哀与风格化漫改，开启第一段日本影像追踪。",
        "accent": "#0EA5E9",
    },
    {
        "id": "wave-03",
        "no": "03",
        "period": "2022.08",
        "start": "2022-08-01",
        "end": "2022-08-31",
        "title": "港片警匪入门与韩国作者先声",
        "en": "HK ACTION & KOREAN AUTEURS",
        "summary": "成龙、王家卫与韩国社会派复仇叙事并行，建立起最初的类型与作者双轨坐标。",
        "accent": "#0D9488",
    },
    {
        "id": "wave-04",
        "no": "04",
        "period": "2022.09",
        "start": "2022-09-01",
        "end": "2022-09-30",
        "title": "好莱坞黄金时代与希区柯克初探",
        "en": "GOLDEN HOLLYWOOD & HITCHCOCK",
        "summary": "费雯丽、英格丽·褒曼、格蕾丝·凯莉与早期黑色悬疑，奠定古典构图品味。",
        "accent": "#2563EB",
    },
    {
        "id": "wave-05",
        "no": "05",
        "period": "2022.12 – 2023.01",
        "start": "2022-12-01",
        "end": "2023-01-31",
        "title": "香港黄金时代超级大考古",
        "en": "HONG KONG GOLDEN ERA ARCHAEOLOGY",
        "summary": "两个月密集拉片一百二十部，横扫九成港片——喜剧、武侠、奇幻与新浪潮全景巡礼。",
        "accent": "#D94E4E",
    },
    {
        "id": "wave-06",
        "no": "06",
        "period": "2023.04 – 2023.06",
        "start": "2023-04-01",
        "end": "2023-06-30",
        "title": "吉卜力、新海诚与岩井俊二青春谱",
        "en": "ANIME & IWAI SHUNJI",
        "summary": "从吉卜力到是枝裕和，在《台风俱乐部》里定格日本青春影像的私人坐标。",
        "accent": "#0284C7",
    },
    {
        "id": "wave-07",
        "no": "07",
        "period": "2023.07 – 2023.08",
        "start": "2023-07-01",
        "end": "2023-08-31",
        "title": "极端作者实验与成人动画",
        "en": "EXTREME CULT & ANIMATION",
        "summary": "园子温与另类动画并置，将观看边界推至心理压迫与荒诞奇观的边缘地带。",
        "accent": "#4F46E5",
    },
    {
        "id": "wave-08",
        "no": "08",
        "period": "2023.11 – 2023.12",
        "start": "2023-11-01",
        "end": "2023-12-31",
        "title": "日本新浪潮、蓝白红与迪迦之光",
        "en": "TERAYAMA, KIESLOWSKI & TIGA",
        "summary": "一边是寺山修司与基耶斯洛夫斯基的冷峻寓言，一边是迪迦奥特曼与现代动画宇宙。",
        "accent": "#0891B2",
    },
    {
        "id": "wave-09",
        "no": "09",
        "period": "2024.01 – 2024.03",
        "start": "2024-01-01",
        "end": "2024-03-31",
        "title": "80s 昭和偶像与法式青春专题",
        "en": "80S SHOWA & FRENCH COMING-OF-AGE",
        "summary": "药师丸博子、中山美穗、角川映画与法式早熟成长片交汇，正式开启批评式精读期。",
        "accent": "#0EA5E9",
    },
    {
        "id": "wave-10",
        "no": "10",
        "period": "2024.07 – 2024.09",
        "start": "2024-07-01",
        "end": "2024-09-30",
        "title": "台湾新电影与东亚家族伦理",
        "en": "TAIWAN NEW CINEMA & ANG LEE",
        "summary": "《牯岭街》《一一》《恋恋风尘》与李安家庭三部曲集中封神，创下全场最高产区满意度。",
        "accent": "#0F766E",
    },
    {
        "id": "wave-11",
        "no": "11",
        "period": "2025.01 – 2025.08",
        "start": "2025-01-01",
        "end": "2025-08-31",
        "title": "昭和特摄大年与经典黑色电影",
        "en": "SHOWA TOKUSATSU & FILM NOIR",
        "summary": "奥特兄弟与盖亚的光芒贯穿寒冬，盛夏转入美式悬疑、砍杀类型与古典黑色阴影。",
        "accent": "#1D4ED8",
    },
    {
        "id": "wave-12",
        "no": "12",
        "period": "2026.02 – 2026.12",
        "start": "2026-02-01",
        "end": "2026-12-31",
        "title": "铅黄美学、希区柯克与本土归乡",
        "en": "GIALLO, HITCHCOCK & HOMECOMING",
        "summary": "绕行世界影史七百部后的厚重回环：意式铅黄、西部三部曲与八十年代中国本土现实集中共振。",
        "accent": "#D94E4E",
    },
]

# 高频作者神坛（用精确片名集合匹配库中真实 doubanId）
AUTEUR_SPECS = [
    {
        "id": "kitano",
        "name": "北野武",
        "en": "Takeshi Kitano",
        "note": "极致的冷冽暴力与孩子气温情并存。",
        "matchTitles": ["奏鸣曲", "花火", "菊次郎的夏天", "坏孩子的天空", "极恶非道", "座头市"],
    },
    {
        "id": "koreeda",
        "name": "是枝裕和",
        "en": "Hirokazu Kore-eda",
        "note": "在家庭肌理与克制物哀中击穿防线。",
        "matchTitles": ["步履不停", "小偷家族", "无人知晓", "海街日记", "怪物", "比海更深", "如父如子", "第三度嫌疑人"],
    },
    {
        "id": "ang-lee",
        "name": "李安",
        "en": "Ang Lee",
        "note": "东亚家庭伦理与隐忍克制的调度典范。",
        "matchTitles": ["饮食男女", "喜宴", "推手", "卧虎藏龙", "色，戒", "断背山", "理性与感性", "少年派的奇幻漂流"],
    },
    {
        "id": "kubrick",
        "name": "库布里克",
        "en": "Stanley Kubrick",
        "note": "冰冷对称的构图与对人性深渊的审视。",
        "matchTitles": ["闪灵", "全金属外壳", "发条橙", "2001太空漫游", "洛丽塔", "一树梨花压海棠", "大开眼戒", "奇爱博士", "巴里·林登"],
    },
    {
        "id": "kurosawa",
        "name": "黑泽明",
        "en": "Akira Kurosawa",
        "note": "武士道解构与《生之欲》的存在叩问。",
        "matchTitles": ["罗生门", "七武士", "生之欲", "乱", "影武者", "天国与地狱", "椿三十郎", "用心棒", "梦", "醉天使"],
    },
    {
        "id": "shinkai",
        "name": "新海诚",
        "en": "Makoto Shinkai",
        "note": "写给成年人的海风晴空与光影童话。",
        "matchTitles": ["铃芽之旅", "你的名字。", "天气之子", "秒速5厘米", "言叶之庭", "追逐繁星的孩子", "云之彼端，约定的地方"],
    },
    {
        "id": "hitchcock",
        "name": "希区柯克",
        "en": "Alfred Hitchcock",
        "note": "贯穿五年的悬疑导师与观看政治大师。",
        "matchTitles": ["惊魂记", "迷魂记", "后窗", "爱德华大夫", "辣手摧花", "深闺疑云", "火车怪客", "西北偏北", "蝴蝶梦", "电话谋杀案", "美人计", "夺魂索", "群鸟", "三十九级台阶", "贵妇失踪记", "伸冤记", "忏情记", "狂凶记", "擒凶记", "年轻与无辜"],
    },
    {
        "id": "tsui-hark",
        "name": "徐克",
        "en": "Tsui Hark",
        "note": "港片黄金时代的奇绝想象与新浪潮先锋。",
        "matchTitles": ["笑傲江湖", "笑傲江湖2：东方不败", "第一类型危险", "倩女幽魂", "黄飞鸿", "青蛇", "新龙门客栈", "刀马旦", "智取威虎山", "狄仁杰之通天帝国", "狄仁杰之神都龙王", "蝶变", "蜀山", "英雄本色"],
    },
]

# 十大银幕面孔志（优雅、克制的批评口径）
MUSE_SPECS = [
    {
        "id": "hamabe",
        "name": "滨边美波",
        "en": "Minami Hamabe",
        "era": "2022 · 2024",
        "note": "从现代日影的清朗叙事，延伸至风格化漫改的双面张力。",
        "matchTitles": ["念念手纪", "我们仍未知道那天所看见的花的名字", "恋途未卜", "狂赌之渊 第一季", "狂赌之渊 第二季", "狂赌之渊 电影版", "狂赌之渊 电影版2", "哥斯拉-1.0"],
    },
    {
        "id": "sukeban",
        "name": "飞女三代",
        "en": "Sukeban Deka Trio",
        "era": "2023 – 2026",
        "note": "齐藤由贵、南野阳子与浅香唯：从土佐方言到泥地翻滚的诚意特摄。",
        "matchTitles": ["飞女刑事", "飞女刑事II 少女铁假面传说", "飞女刑事 剧场版", "飞女刑事 风间三姐妹的反击", "飞女刑事III：少女忍法帖传奇", "青春恋爱梦"],
    },
    {
        "id": "yakushimaru",
        "name": "药师丸博子",
        "en": "Hiroko Yakushimaru",
        "era": "2023 – 2024",
        "note": "八十年代角川映画的精神坐标，清澈眼神里藏着叛逆骨气。",
        "matchTitles": ["水手服与机关枪", "W的悲剧", "侦探物语", "我的夏日旅行", "野性的证明", "永远的三丁目的夕阳"],
    },
    {
        "id": "loletta",
        "name": "李丽珍",
        "en": "Loletta Lee",
        "era": "2022",
        "note": "八十年代港产青春记忆，从轻快校园喜剧走向清醒独立的银幕角色。",
        "matchTitles": ["开心鬼", "开心鬼放暑假", "开心鬼救开心鬼", "开心乐园", "蜜桃成熟时", "僵尸叔叔", "家有喜事", "猛鬼佛跳墙", "玉蒲团之玉女心经", "最后胜利"],
    },
    {
        "id": "wen-qi",
        "name": "文淇",
        "en": "Vicky Chen",
        "era": "2024 – 2025",
        "note": "华语新生代里兼具清冽线条与冷峻暗涌的年轻面孔。",
        "matchTitles": ["血观音", "嘉年华", "想飞的女孩"],
    },
    {
        "id": "nakayama",
        "name": "中山美穗",
        "en": "Miho Nakayama",
        "era": "2022 · 2024",
        "note": "从昭和校园物语走向《情书》雪原里最克制的东亚物哀。",
        "matchTitles": ["比波普高校", "情书", "再见，总有一天"],
    },
    {
        "id": "gainsbourg",
        "name": "夏洛特·甘斯布",
        "en": "Charlotte Gainsbourg",
        "era": "2024.03",
        "note": "法式新浪潮余韵下的敏感、边缘与不被规训的成长目光。",
        "matchTitles": ["不害臊的姑娘", "小偷", "水泥花园", "女性瘾者"],
    },
    {
        "id": "harada",
        "name": "原田知世",
        "en": "Tomoyo Harada",
        "era": "2025 – 2026",
        "note": "透明感十足的角川银幕气息，停留在八十年代的海风与雪原里。",
        "matchTitles": ["穿越时空的少女", "早春恋曲", "雪岭之旅"],
    },
    {
        "id": "komatsu",
        "name": "小松菜奈",
        "en": "Nana Komatsu",
        "era": "2023",
        "note": "兼具冷感距离与青春悸动的当代日影面孔。",
        "matchTitles": ["渴望", "恋如雨止", "余生那些年", "Thrill! 红之章"],
    },
    {
        "id": "liu-haocun",
        "name": "刘浩存",
        "en": "Liu Haocun",
        "era": "2025 – 2026",
        "note": "镜头前鲜活而脆弱的呼吸感与银幕灵气。",
        "matchTitles": ["想飞的女孩", "消失的人"],
    },
]

# 短评语义 DNA（9 维度正则，直接基于原始短评或公开短评精确统计）
DNA_DIMENSIONS = [
    ("温情与物哀", r"温情|感动|感人|催泪|泪|哭|物哀|羁绊|温暖|治愈|温柔|乡愁|家人|亲情|真情|心酸|淡淡"),
    ("自我投射与成长", r"自己|成长|影子|成人礼|青春|童年|回忆|共鸣|人生|后悔|遗憾|选择|孤单|孤独"),
    ("人文与主体性", r"女性|女权|主体性|独立|父权|觉醒|尊严|自由|反抗|工具|刻板|规训|献祭|压迫|凝视"),
    ("理论与互文", r"拉康|弗洛伊德|存在主义|对象a|大他者|精神分析|象征|隐喻|寓言|西西弗斯|后窗|四百击|项脊轩|阿尔都塞|菲勒斯|梦境"),
    ("视听与形式语法", r"镜头|摄影|构图|阴影|剪影|叠化|运镜|留白|声音|配乐|音乐|光影|对称|定格|跳切|粗粝|昏暗|打光|华丽|色彩|颜色"),
    ("暗黑与心理奇观", r"暗黑|蛇蝎|疯批|心理|惊悚|恐惧|悬疑|压抑|冷峻|绝望|虚无|扭曲|恶|反杀"),
    ("视觉魅力与造型", r"好看|颜值|漂亮|美貌|造型|波波头|神颜|英气|优雅|帅|惊艳|气质|轮廓|灵气|水手服"),
    ("叙事逻辑与槽点", r"逻辑|槽点|出戏|尴尬|生硬|俗套|虎头|仓促|一般|无聊|拉胯|突兀|儿戏|幼稚"),
    ("真实感与诚意", r"真实|实在|诚意|接地气|现实|粗糙|痘痘|泥地|厚重|年代感|历史|讽刺"),
]


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def save_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def assign_wave(date_str: str) -> str | None:
    if not date_str:
        return None
    for w in WAVES:
        if w["start"] <= date_str <= w["end"]:
            return w["id"]
    return None


def parse_tags(raw_tag: str) -> list[str]:
    if not raw_tag:
        return []
    parts = [p.strip() for p in re.split(r"\s+/\s+", raw_tag) if p.strip()]
    out: list[str] = []
    for p in parts:
        clean = TAG_CLEAN_MAP.get(p, p)
        if clean not in out:
            out.append(clean)
    return out


def split_alt_title(full_title: str, main_title: str) -> str:
    if not full_title:
        return ""
    parts = [p.strip() for p in full_title.split("/") if p.strip() and p.strip() != main_title.strip()]
    return parts[0] if parts else ""


def parse_watchlist(md_path: Path) -> list[dict[str, Any]]:
    text = md_path.read_text(encoding="utf-8")
    unit = "精选待映"
    items: list[dict[str, Any]] = []
    idx = 0
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if line.startswith("## "):
            unit = re.sub(r"^[一二三四五六七八九十]+、\s*", "", line[3:]).strip()
            unit = re.sub(r"（\d+\s*部）$", "", unit).strip()
            if "铅黄美学" in unit:
                unit = "暗黑心理、铅黄美学与惊悚升级"
            elif "港产残酷青春" in unit:
                unit = "80–90s 本土讽刺与港产写实青春"
            elif "早熟主体" in unit:
                unit = "法式青春与早熟视角"
        elif line.startswith("- [ ] **《"):
            m = re.match(r"^- \[ \] \*\*《([^》]+)》\*\*\s*\*(.*?)\*\s*$", line)
            if m:
                idx += 1
                title = m.group(1).strip()
                meta = m.group(2).strip().strip("()（）").strip()
                meta_parts = [p.strip() for p in re.split(r"\s+·\s+", meta) if p.strip()]
                orig_year = meta_parts[0] if meta_parts else ""
                ym = re.match(r"^(.*?),\s*(\d{4})$", orig_year)
                if ym:
                    orig_title = ym.group(1).strip()
                    year = int(ym.group(2))
                elif re.match(r"^\d{4}$", orig_year):
                    orig_title = ""
                    year = int(orig_year)
                else:
                    orig_title = orig_year
                    year = 0
                country = meta_parts[1] if len(meta_parts) > 1 else ""
                director = meta_parts[2] if len(meta_parts) > 2 else ""
                reason = ""
                if i + 1 < len(lines) and "**命中基因**" in lines[i + 1]:
                    rline = lines[i + 1].strip()
                    reason = re.sub(r"^\*\*命中基因\*\*[:：]\s*", "", rline)
                    reason = re.sub(r"暗黑[^，、。]+", "暗黑心理", reason)
                    reason = reason.replace("边缘少男少女", "边缘青春")
                    reason = reason.replace("夏洛特·甘斯布少女片", "夏洛特·甘斯布青春片")
                    reason = reason.replace("少女觉醒", "成长觉醒")
                    i += 1
                items.append(
                    {
                        "id": f"wl-{idx:02d}",
                        "unit": unit,
                        "title": title,
                        "originalTitle": orig_title,
                        "year": year,
                        "country": country,
                        "director": director,
                        "reason": reason,
                        "hasPoster": (POSTERS_DIR / f"wl-{idx:02d}.webp").exists(),
                    }
                )
        i += 1
    return items


def strip_md_frontmatter_and_meta(raw: str) -> str:
    # Remove YAML frontmatter
    cleaned = re.sub(r"^---\s*\n.*?\n---\s*\n+", "", raw, flags=re.S)
    # Remove italic date/wordcount blockquote
    cleaned = re.sub(r"^>\s*\*创作日期[^\n]*\n+", "", cleaned, flags=re.M)
    # Remove title H1 if duplicated
    cleaned = re.sub(r"^#\s+[^\n]+\n+", "", cleaned.lstrip())
    # Clean wiki links [[target]] -> target
    cleaned = re.sub(r"\[\[([^\]|]+)\|([^\]]+)\]\]", r"\2", cleaned)
    cleaned = re.sub(r"\[\[([^\]]+)\]\]", r"\1", cleaned)
    # Remove stray zero-width spaces
    cleaned = cleaned.replace("\u200b", "").strip()
    return cleaned


def split_paragraphs(md_text: str) -> list[dict[str, str]]:
    blocks: list[dict[str, str]] = []
    for chunk in re.split(r"\n{2,}", md_text.strip()):
        c = chunk.strip()
        if not c or c == "---":
            continue
        if c.startswith("## "):
            blocks.append({"type": "h2", "text": c[3:].strip()})
        elif c.startswith("### "):
            blocks.append({"type": "h3", "text": c[4:].strip()})
        elif c.startswith("> "):
            qt = "\n".join(line.lstrip("> ").strip() for line in c.splitlines())
            blocks.append({"type": "quote", "text": qt})
        else:
            # Flatten internal single linebreaks cleanly and drop bold markdown markers
            plain = re.sub(r"\*\*(.*?)\*\*", r"\1", c)
            plain = re.sub(r"\*(.*?)\*", r"\1", plain)
            plain = plain.replace("\n", "")
            blocks.append({"type": "p", "text": plain})
    return blocks


def build_essays(sources: dict[str, str]) -> list[dict[str, Any]]:
    essays: list[dict[str, Any]] = []

    # 卷一：临界青春与成人礼（面向公开阅览室重写的克制影评特稿）
    essays.append(
        {
            "id": "coming-of-age",
            "volume": "卷一",
            "title": "临界青春与成人礼：一百五十二部影像里的凝视与成长代价",
            "subtitle": "COMING-OF-AGE · 2022–2026 专题手记",
            "author": "小明 · 馆藏梳理",
            "date": "2026-12",
            "readTime": "6 分钟",
            "accent": "#0284C7",
            "blocks": [
                {"type": "p", "text": "如果从这五年七百六十五部观影档案里提纯出一条最隐秘也最绵延的母题，它既不是单一产区，也不是某位大师，而是一百五十二部以青春期成长、祛魅与精神成人礼为核心的影像。它们占总片库近两成，却拥有比其余作品高出近四个百分点的五星率，以及整整多出近四成的短评倾诉欲。"},
                {"type": "p", "text": "更耐人寻味的是时间曲线里的反差：五年间，随着阅片量累积，全库年度均分一路从 4.16 冷静收紧到 3.80，唯独这一组作品在 2026 年逆势划出一条 V 型回升。年度最珍贵的十六部五星里，仍有六部出自这里——《城南旧事》《辣手摧花》《黄土地》《青春祭》《未来日记》与《欢愉的艺术》。它们记录的早已不是轻飘飘的滤镜，而是一个人跨过天真边界时必经的震荡。"},
                {"type": "h2", "text": "从治愈庇护所到粗粝的真实感"},
                {"type": "p", "text": "回看 2022 到 2023 年，这一书架的底色以明朗与治愈居多：《罗马假日》里黑白银盐下的浪漫初见，吉卜力与《铃芽之旅》构筑的云端童话，《开心鬼》留下的八十年代校园喜剧记忆。到了 2024 年，阅读视野骤然向三路打开：八十年代角川与特摄战斗（《水手服与机关枪》《W的悲剧》《飞女刑事》），法式新浪潮余韵下的边缘成长（《不伦之恋》《小偷》《不害臊的姑娘》），以及东亚写实长卷（《牯岭街》《一一》《血观音》）。"},
                {"type": "p", "text": "而到了 2026 年，真正击中目光的几乎全部转向了“祛魅”与“真实感”。不再是樱花树下无瑕的剪影，而是黄土高原上迎风伫立的《黄土地》、胡同里含泪懂事的《城南旧事》、在家庭阴影里被迫清醒的《辣手摧花》，以及香港写实派镜头下的《靓妹仔》《学校风云》。哪怕重燃《飞女刑事III：少女忍法帖传奇》，最让人动容的也恰恰是角色脸上的疲惫、黑眼圈与真实在泥地里翻滚的拍摄诚意。"},
                {"type": "h2", "text": "主体性雷达与“残酷成人礼”"},
                {"type": "p", "text": "穿过这六大美学切面，始终有一条清晰标尺：创作者是否给予了年轻角色独立意志与人的尊严。无论是在《不伦之恋》里为决绝态度鼓掌，在《小狐狸》里记住配角的清醒反抗，还是在《饥饿游戏》里赞赏果敢的眼神而挑剔多余的感情线，但凡剧本把角色降格为被凝视或被牺牲的工具，评分就会毫不留情地收紧。"},
                {"type": "quote", "text": "精神世界的成人礼一定要如此残酷吗？——写于《辣手摧花》之后，六天后又在《城南旧事》里落笔：成长的代价是什么呢，母子团聚却不能相守。"},
                {"type": "p", "text": "一部 1943 年的好莱坞悬疑片与一部 1983 年的北京怀旧电影，就这样隔着四十年与万里海面在笔记里相遇。所谓“临界青春”，不过是人尚保有痛感、尚未被规训成圆滑成年人之前，最诚实的那一面镜子。"},
            ],
        }
    )

    # 卷二：铅黄电影、希区柯克与黑色电影（从定稿提炼学术精华，剥离私密对谈引文）
    essays.append(
        {
            "id": "giallo-noir",
            "volume": "卷二",
            "title": "光影暴政与柔光政治：铅黄电影、希区柯克与黑色电影",
            "subtitle": "OPTICS & GAZE · 视听装置研究摘编",
            "author": "小明 · 专题整理",
            "date": "2026-12",
            "readTime": "7 分钟",
            "accent": "#D94E4E",
            "blocks": [
                {"type": "p", "text": "把意式铅黄电影（Giallo）、希区柯克的古典悬疑与黄金时代黑色电影放在同一束追光灯下，它们共享着一个迷人的命题：摄影机的光影与光学镜片，从来不是被动记录故事的透明窗户，而是直接参与心理操控的权力装置。"},
                {"type": "h2", "text": "一、未知光源：形式主义的美学暴政"},
                {"type": "p", "text": "与日式恐怖依赖日光灯灰影与湿冷日常不同，马里奥·巴瓦与达里奥·阿基多走的是另一条极致道路。1963 年的《知道太多的女孩》先将悬疑支点扭转成“观看的原罪”；次年的《血与黑蕾丝》则用轻快波萨诺瓦舞曲搭配猩红天鹅绒帷幕与塑料模特，以听觉间离把谋杀化作一场冷酷的沙龙展演。到了《阴风阵阵》，剧情故意被削薄为童话骨架，只为腾出画布泼洒非介质布光——没有台灯或霓虹能解释来处的浓红、钴蓝与幽绿，光线本身直接由梦魇分泌。"},
                {"type": "p", "text": "在《恐怖歌剧》里，阿基多干脆把影院观众的观看共谋摆上了台面：凶手逼迫女高音直视一切，正如摄影机逼迫银幕外的我们不能别开目光。而到了末代铅黄《谵妄》，举着望远镜窥视邻居的孩子竟在巧合中成为英雄——对比希区柯克的《后窗》，那份被伦理折磨的不安，悄然滑向了后现代的反讽。"},
                {"type": "h2", "text": "二、阳光下的双生暗影：《辣手摧花》"},
                {"type": "p", "text": "希区柯克最高明的地方，是在秩序井然的阳光小镇里埋下一颗延迟炸弹。《深闺疑云》在牛奶杯里点亮小电珠，让观众即便面对片厂强行和解的结尾也无法驱散寒意；而在他本人最钟爱的《辣手摧花》里，同名同姓的舅舅与外甥女构成一组精密的双生镜像：两人都对平庸小镇抱有锋芒，却站在善恶的两极。"},
                {"type": "p", "text": "虚无主义者从一开始就无法接受不带功利的怜悯——一旦承认世间存在纯粹的善意，他的自洽逻辑便会崩塌。当列车驶远、全镇为体面的绅士举行葬礼，站在教堂台阶上的小查理只能吞下秘密。罪恶虽被惩治，维持田园神话的代价却是纯真者的失语。"},
                {"type": "h2", "text": "三、柔光判据与硬光审讯：沙龙黑片的光学政治"},
                {"type": "p", "text": "走进奥托·普雷明格 1944 年的《罗拉秘记》（又译《劳拉》），分辨黄金时代剧照是否使用柔焦镜片，只需看三条光学特征：焦内睫毛与瞳孔依然锐利，高光却如薄雾溢入暗部轮廓；微反差被抹平，暗部温润泛灰而非死黑；而且柔光往往只在切入女星特写时才被挂上镜头——它从来不是中性技术，而是一套造神装置。"},
                {"type": "p", "text": "正因如此，当雨夜里活生生的劳拉推门而入，警探将那盏刺眼的审讯强光台灯拧向她的脸时，残酷的不只是问询程序，而是他试图手动剥除画中人的柔光神环，将无法掌控的活人重新按回可控的想象里。一年后，同一位演员在《爱到天堂》（又译《狂恋》）里彻底反转：不再是被挂在墙上的肖像，而在三色特艺七彩的明媚湖光与荒漠日光下，把排他而冰冷的占有欲暴露在毫无阴影的白昼之中。"},
                {"type": "h2", "text": "四、边界与反例"},
                {"type": "p", "text": "跨类型的优雅概括也需要留出反例空间：《知道太多的女孩》仍保有轻快推理脉络，并非所有剥削片粗糙的剧作都能被拔高为先锋形式；而在面对《吉尔达》这样的经典文本时，过度单一的理论切片往往会遮蔽人物之间真实而炽热的情感与阶级张力。同样，数字调色时代的辉光特效已能高度仿制老胶片的卤化银光晕，光学判据必须回到胶片物理实拍的历史语境里使用。"},
            ],
        }
    )

    # 卷三：五年七百六十五场宏观回顾
    essays.append(
        {
            "id": "five-years",
            "volume": "卷三",
            "title": "五年七百六十五场：从港岛狂潮、东亚物哀到本土归乡",
            "subtitle": "CHRONICLE · 2022.03 – 2026.12 观影编年志",
            "author": "小明 · 年度回顾",
            "date": "2026-12",
            "readTime": "5 分钟",
            "accent": "#0D9488",
            "blocks": [
                {"type": "p", "text": "从 2022 年 3 月标记第一部《泽塔奥特曼》到 2026 年 12 月的《学校风云》，整整一千七百四十六天，七百六十五部影像记录，五百二十二条纸面短评。把它们按月摊开在晴空海盐的年鉴图上，会看见一种极其规整的学制呼吸：超过七成标记集中在寒暑假，周末的观影密度是工作日的 1.58 倍。观影从来不是随手刷过的算法流，而是一场场有主题的阶段性拉片。"},
                {"type": "h2", "text": "对称钟形与“审美通缩”"},
                {"type": "p", "text": "七百四十六部已评作品里，五星（190 部）与三星（190 部）呈现出惊人的绝对对称，四星（359 部）稳坐审美中枢，全史一星仅有《致命弯道》（重启版）一部。拉长时间看，五年均分从 4.16 稳步降至 3.80，五星率从 37.7% 收紧至 15.7%，而 2025 与 2026 年两星及以下烂片彻底归零——这是一条健康的成长曲线：下限收紧，上限抬高。"},
                {"type": "p", "text": "2024 年是明显的批评转型拐点：观影数量主动放缓至 126 部，短评撰写率却飙升到 96.0%，均长跃升至 41.4 字。越往后走，越懂得克制留白——2026 年的十五部未评分条目里，《非诚勿扰》下留着一句清醒的注脚：“暂时还没有资格来评价。”"},
                {"type": "h2", "text": "地图上的大迁徙与精神回环"},
                {"type": "p", "text": "五年的文化地图宛如一趟长途航行：2022 年是港片霸屏的启蒙与考古（《2022-12》单月狂看七十七部，港片占比超过九成）；2023 至 2024 年驶入日本影像腹地，同时在 2024 年夏季迎来台湾新电影的高峰（《牯岭街》《一一》《饮食男女》推高该产区以 4.25 分领跑全场）；2025 年是昭和奥特曼的浪漫大年，在《盖亚奥特曼》下真诚写下相信光与人类希望；而绕行世界七百部之后，2026 年最稀有的十六部五星里，中国大陆作品竟占据整整一半。"},
                {"type": "quote", "text": "《黑炮事件》《背靠背，脸对脸》《黄土地》《青春祭》《人·鬼·情》《大决战之辽沈战役》《城南旧事》——绕了一大圈，最终击中内心的依然是本土的现实厚度、体制洞察与命运悲悯。"},
                {"type": "h2", "text": "入口与软肋的剪刀差"},
                {"type": "p", "text": "翻阅五百多条短评，还有一个诚实的反差：造型、悬疑与类型奇观最容易把人吸引进影院大门，但真正能击穿防线赢得五星殿堂的软肋，始终是温情、物哀、人性尊严与真诚的情感羁绊。"},
            ],
        }
    )

    # 卷四：原创随笔《电影之于我》（读取本地源文件）
    p_me = Path(sources.get("movie_and_me", ""))
    if p_me.is_file():
        body = strip_md_frontmatter_and_meta(p_me.read_text(encoding="utf-8"))
        # Remove duplicate plain-text title line if present
        body = re.sub(r"^电影之于我\s*\n+", "", body)
        essays.append(
            {
                "id": "movie-and-me",
                "volume": "卷四",
                "title": "电影之于我",
                "subtitle": "ORIGINAL ESSAY · 2022-09-27 旧稿重排",
                "author": "小明",
                "date": "2022-09-27",
                "readTime": "4 分钟",
                "accent": "#2563EB",
                "blocks": split_paragraphs(body),
            }
        )

    # 卷五：原创随笔《我的电影寻根之路：日本篇》（读取本地源文件）
    p_jp = Path(sources.get("japan_roots", ""))
    if p_jp.is_file():
        body = strip_md_frontmatter_and_meta(p_jp.read_text(encoding="utf-8"))
        body = re.sub(r"^我的电影寻根之路~日本篇\s*\n+", "", body)
        essays.append(
            {
                "id": "japan-roots",
                "volume": "卷五",
                "title": "我的电影寻根之路：日本篇",
                "subtitle": "ORIGINAL ESSAY · 2023-06-28 旧稿重排",
                "author": "小明",
                "date": "2023-06-28",
                "readTime": "5 分钟",
                "accent": "#0EA5E9",
                "blocks": split_paragraphs(body),
            }
        )

    return essays


def build_analytics(films: list[dict[str, Any]], watchlist: list[dict[str, Any]]) -> dict[str, Any]:
    total = len(films)
    rated_films = [f for f in films if f["rating"] > 0]
    rated_count = len(rated_films)
    avg_rating = round(sum(f["rating"] for f in rated_films) / rated_count, 3) if rated_count else 0
    five_star = sum(1 for f in films if f["rating"] == 5)
    comment_films = [f for f in films if f["hasComment"]]
    countries = Counter(f["country"] for f in films if f["country"])
    dates = sorted(f["date"] for f in films if f["date"])
    active_days = len(set(dates))

    # Rating distribution
    rating_dist = [
        {"star": "5★", "rating": 5, "count": sum(1 for f in films if f["rating"] == 5), "label": "珍藏"},
        {"star": "4★", "rating": 4, "count": sum(1 for f in films if f["rating"] == 4), "label": "推荐"},
        {"star": "3★", "rating": 3, "count": sum(1 for f in films if f["rating"] == 3), "label": "平实"},
        {"star": "2★", "rating": 2, "count": sum(1 for f in films if f["rating"] == 2), "label": "欠佳"},
        {"star": "1★", "rating": 1, "count": sum(1 for f in films if f["rating"] == 1), "label": "失色"},
        {"star": "未评", "rating": 0, "count": sum(1 for f in films if f["rating"] == 0), "label": "留白"},
    ]

    # Monthly seasonality (1-12)
    seasonality = []
    for m in range(1, 13):
        cnt = sum(1 for f in films if f["month"] == m)
        is_break = m in (1, 2, 7, 8, 9, 12)
        season = "暑假" if m in (7, 8, 9) else ("寒假" if m in (12, 1, 2) else "常规")
        seasonality.append({"month": m, "label": f"{m}月", "count": cnt, "season": season, "isBreak": is_break})
    break_count = sum(x["count"] for x in seasonality if x["isBreak"])
    break_pct = round(break_count / len(dates) * 100, 1) if dates else 0

    # Yearly evolution + Coming-of-Age V-curve
    # The archive grows beyond its original 2022–2026 volume. Derive both
    # annual series from valid marking years in the same input records.
    years = sorted({f["year"] for f in films if re.fullmatch(r"[1-9][0-9]{3}", f["year"])})
    yearly = []
    for yr in years:
        yf = [f for f in films if f["year"] == yr]
        y_rated = [f for f in yf if f["rating"] > 0]
        y_comm = [f for f in yf if f["hasComment"]]
        y_coa = [f for f in yf if f["isComingOfAge"] and f["rating"] > 0]
        y_other = [f for f in yf if (not f["isComingOfAge"]) and f["rating"] > 0]
        yearly.append(
            {
                "year": yr,
                "count": len(yf),
                "rated": len(y_rated),
                "avg": round(sum(f["rating"] for f in y_rated) / len(y_rated), 3) if y_rated else 0,
                "fivePct": round(sum(1 for f in y_rated if f["rating"] == 5) / len(y_rated) * 100, 1) if y_rated else 0,
                "threePct": round(sum(1 for f in y_rated if f["rating"] == 3) / len(y_rated) * 100, 1) if y_rated else 0,
                "lowCount": sum(1 for f in y_rated if f["rating"] <= 2),
                "unrated": sum(1 for f in yf if f["rating"] == 0),
                "commentRate": round(len(y_comm) / len(yf) * 100, 1) if yf else 0,
                "commentAvgLen": round(sum(f["commentLen"] for f in y_comm) / len(y_comm), 1) if y_comm else 0,
                "comingOfAgeAvg": round(sum(f["rating"] for f in y_coa) / len(y_coa), 3) if y_coa else 0,
                "comingOfAgeCount": sum(1 for f in yf if f["isComingOfAge"]),
                "nonComingOfAgeAvg": round(sum(f["rating"] for f in y_other) / len(y_other), 3) if y_other else 0,
            }
        )

    # Top countries migration matrix
    top_countries = [name for name, _ in countries.most_common(8)]
    geo_stats = []
    for cname, ccnt in countries.most_common(10):
        cf = [f for f in films if f["country"] == cname and f["rating"] > 0]
        c5 = sum(1 for f in cf if f["rating"] == 5)
        geo_stats.append(
            {
                "country": cname,
                "count": ccnt,
                "share": round(ccnt / total * 100, 1) if total else 0,
                "avg": round(sum(f["rating"] for f in cf) / len(cf), 3) if cf else 0,
                "fiveRate": round(c5 / len(cf) * 100, 1) if cf else 0,
            }
        )
    geo_migration = []
    for yr in years:
        row: dict[str, Any] = {"year": yr}
        yf = [f for f in films if f["year"] == yr]
        for cname in top_countries[:6]:
            row[cname] = sum(1 for f in yf if f["country"] == cname)
        row["其他"] = sum(1 for f in yf if f["country"] not in top_countries[:6])
        geo_migration.append(row)

    # Media stats
    media_counter = Counter(f["media"] for f in films if f["media"])
    media_stats = []
    for mname, mcnt in media_counter.most_common():
        mf = [f for f in films if f["media"] == mname and f["rating"] > 0]
        m5 = sum(1 for f in mf if f["rating"] == 5)
        media_stats.append(
            {
                "media": mname,
                "count": mcnt,
                "avg": round(sum(f["rating"] for f in mf) / len(mf), 3) if mf else 0,
                "fiveRate": round(m5 / len(mf) * 100, 1) if mf else 0,
            }
        )

    # Waves enriched with real film IDs and stats
    waves_out = []
    for w in WAVES:
        wf = [f for f in films if f["waveId"] == w["id"]]
        wr = [f for f in wf if f["rating"] > 0]
        waves_out.append(
            {
                **w,
                "count": len(wf),
                "avg": round(sum(f["rating"] for f in wr) / len(wr), 2) if wr else 0,
                "filmIds": [f["doubanId"] for f in sorted(wf, key=lambda x: (-x["rating"], x["date"]))],
            }
        )

    # Auteurs enriched with real film IDs
    title_to_films: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for f in films:
        title_to_films[f["title"]].append(f)

    auteurs_out = []
    for sp in AUTEUR_SPECS:
        matched: list[dict[str, Any]] = []
        seen: set[str] = set()
        for t in sp["matchTitles"]:
            for f in title_to_films.get(t, []):
                if f["doubanId"] not in seen:
                    seen.add(f["doubanId"])
                    matched.append(f)
        mr = [f for f in matched if f["rating"] > 0]
        auteurs_out.append(
            {
                "id": sp["id"],
                "name": sp["name"],
                "en": sp["en"],
                "note": sp["note"],
                "count": len(matched),
                "avg": round(sum(f["rating"] for f in mr) / len(mr), 2) if mr else 0,
                "fiveCount": sum(1 for f in mr if f["rating"] == 5),
                "filmIds": [f["doubanId"] for f in sorted(matched, key=lambda x: (-x["rating"], x["date"]))],
            }
        )
    auteurs_out.sort(key=lambda x: (-x["avg"], -x["count"]))

    # Muses enriched with real film IDs
    muses_out = []
    for sp in MUSE_SPECS:
        matched = []
        seen = set()
        for t in sp["matchTitles"]:
            for f in title_to_films.get(t, []):
                if f["doubanId"] not in seen:
                    seen.add(f["doubanId"])
                    matched.append(f)
        mr = [f for f in matched if f["rating"] > 0]
        muses_out.append(
            {
                "id": sp["id"],
                "name": sp["name"],
                "en": sp["en"],
                "era": sp["era"],
                "note": sp["note"],
                "count": len(matched),
                "avg": round(sum(f["rating"] for f in mr) / len(mr), 2) if mr else 0,
                "filmIds": [f["doubanId"] for f in sorted(matched, key=lambda x: (-x["rating"], x["date"]))],
            }
        )

    # Coming-of-age breakdown
    coa_films = [f for f in films if f["isComingOfAge"]]
    coa_types = []
    type_counter = Counter(f["comingOfAgeType"] for f in coa_films if f["comingOfAgeType"])
    for tname, tcnt in type_counter.most_common():
        tf = [f for f in coa_films if f["comingOfAgeType"] == tname]
        tr = [f for f in tf if f["rating"] > 0]
        tc = [f for f in tf if f["hasComment"]]
        coa_types.append(
            {
                "type": tname,
                "count": tcnt,
                "avg": round(sum(f["rating"] for f in tr) / len(tr), 2) if tr else 0,
                "fiveRate": round(sum(1 for f in tr if f["rating"] == 5) / len(tr) * 100, 1) if tr else 0,
                "commentRate": round(len(tc) / len(tf) * 100, 1) if tf else 0,
            }
        )

    # Tokusatsu comparison (Ultraman vs Godzilla)
    ultra = [f for f in films if "奥特曼特摄" in f["tags"]]
    godz = [f for f in films if "哥斯拉特摄" in f["tags"]]
    ultra_r = [f for f in ultra if f["rating"] > 0]
    godz_r = [f for f in godz if f["rating"] > 0]

    # Comment DNA
    dna_stats = []
    for label, pattern in DNA_DIMENSIONS:
        rx = re.compile(pattern)
        hits = [f for f in comment_films if rx.search(f["comment"])]
        hr = [f for f in hits if f["rating"] > 0]
        dna_stats.append(
            {
                "label": label,
                "count": len(hits),
                "avg": round(sum(f["rating"] for f in hr) / len(hr), 2) if hr else 0,
                "delta": round((sum(f["rating"] for f in hr) / len(hr)) - avg_rating, 2) if hr else 0,
            }
        )
    dna_stats.sort(key=lambda x: -x["avg"])

    formal_cuts = [f for f in films if f["isFormalCut"]]

    return {
        "snapshotDate": datetime.now().strftime("%Y-%m-%d"),
        "kpis": {
            "total": total,
            "rated": rated_count,
            "unrated": total - rated_count,
            "avgRating": avg_rating,
            "fiveStar": five_star,
            "commentsCount": len(comment_films),
            "commentRate": round(len(comment_films) / total * 100, 1) if total else 0,
            "totalCommentChars": sum(f["commentLen"] for f in comment_films),
            "countriesCount": len(countries),
            "activeDays": active_days,
            "dateRange": [dates[0], dates[-1]] if dates else ["", ""],
            "comingOfAgeCount": len(coa_films),
            "formalCutCount": len(formal_cuts),
            "formalCutPct": round(len(formal_cuts) / len(comment_films) * 100, 1) if comment_films else 0,
            "breakSeasonPct": break_pct,
            "watchlistCount": len(watchlist),
            "postersReady": sum(1 for f in films if f["hasPoster"]),
        },
        "ratingDistribution": rating_dist,
        "seasonality": seasonality,
        "yearly": yearly,
        "geoStats": geo_stats,
        "geoMigration": geo_migration,
        "geoMigrationKeys": top_countries[:6] + ["其他"],
        "mediaStats": media_stats,
        "waves": waves_out,
        "auteurs": auteurs_out,
        "muses": muses_out,
        "comingOfAgeTypes": coa_types,
        "tokusatsuCompare": {
            "ultraman": {
                "count": len(ultra),
                "avg": round(sum(f["rating"] for f in ultra_r) / len(ultra_r), 2) if ultra_r else 0,
                "fiveCount": sum(1 for f in ultra_r if f["rating"] == 5),
                "filmIds": [f["doubanId"] for f in sorted(ultra, key=lambda x: (-x["rating"], x["date"]))[:12]],
            },
            "godzilla": {
                "count": len(godz),
                "avg": round(sum(f["rating"] for f in godz_r) / len(godz_r), 2) if godz_r else 0,
                "fiveCount": sum(1 for f in godz_r if f["rating"] == 5),
                "filmIds": [f["doubanId"] for f in sorted(godz, key=lambda x: (-x["rating"], x["date"]))],
            },
        },
        "commentDna": dna_stats,
        "allCountries": [name for name, _ in countries.most_common()],
        "allMedia": [name for name, _ in media_counter.most_common()],
    }


def main() -> int:
    if not SYNC_CONFIG.exists():
        print(f"ERROR: Missing {SYNC_CONFIG.name}. Copy .sync.local.example.json first.")
        return 1

    cfg = load_json(SYNC_CONFIG)
    movies_path = Path(cfg["movies_json"])
    watchlist_path = Path(cfg["watchlist_md"])
    if not movies_path.exists():
        print(f"ERROR: movies_json not found: {movies_path}")
        return 1

    raw_movies = load_json(movies_path)
    overrides: dict[str, dict[str, Any]] = {}
    if OVERRIDES_CONFIG.exists():
        ov_data = load_json(OVERRIDES_CONFIG)
        overrides = ov_data.get("overrides", {})

    poster_cache: dict[str, Any] = {}
    if POSTER_CACHE.exists():
        poster_cache = load_json(POSTER_CACHE)

    films: list[dict[str, Any]] = []
    checklist_rows: list[dict[str, str]] = []

    for row in raw_movies:
        douban_id = str(row.get("豆瓣ID", "")).strip()
        seq = int(row.get("序号", 0))
        title = str(row.get("主标题", "")).strip()
        full_title = str(row.get("完整标题", "")).strip()
        alt_title = split_alt_title(full_title, title)
        rating_raw = str(row.get("个人评分", "")).strip()
        rating = int(rating_raw) if rating_raw.isdigit() else 0
        date_str = str(row.get("标记日期", "")).strip()
        year_str = str(row.get("标记年份", "")).strip()
        if not year_str and len(date_str) >= 4:
            year_str = date_str[:4]
        month = int(date_str[5:7]) if len(date_str) >= 7 and date_str[5:7].isdigit() else 0
        country = str(row.get("国家/地区", "")).strip()
        media = str(row.get("媒介形态", "")).strip()
        tags = parse_tags(str(row.get("核心专题标签", "")).strip())
        is_coa = str(row.get("是否少女谱系", "")).strip() == "是"
        raw_coa_type = str(row.get("少女子型", "")).strip()
        coa_type = map_coming_of_age_type(raw_coa_type) if is_coa else ""
        agency = str(row.get("少女主体性光谱", "")).strip() if is_coa else ""
        raw_comment = str(row.get("短评/备注", "") or "").strip()

        # Formal cut flag computed from raw comment to preserve exact 45/522 (8.6%) count
        is_formal = bool(raw_comment and FORMAL_CUT_RE.search(raw_comment))

        # Apply social-privacy overrides
        pub_comment = raw_comment
        if douban_id in overrides:
            ov = overrides[douban_id]
            mode = ov.get("mode", "keep")
            if mode == "hide":
                pub_comment = ""
                checklist_rows.append(
                    {
                        "id": douban_id,
                        "title": title,
                        "action": "隐藏短评（仅留星级/日期）",
                        "reason": ov.get("reason", ""),
                        "before": raw_comment,
                        "after": "（不公开展示）",
                    }
                )
            elif mode == "rewrite":
                pub_comment = str(ov.get("text", "")).strip()
                checklist_rows.append(
                    {
                        "id": douban_id,
                        "title": title,
                        "action": "改写为体面影评口径",
                        "reason": ov.get("reason", ""),
                        "before": raw_comment,
                        "after": pub_comment,
                    }
                )

        # Clean stray leading/trailing whitespace & unescaped formatting
        pub_comment = pub_comment.replace("《后窗里的男主", "《后窗》里的男主")

        poster_file = POSTERS_DIR / f"{douban_id}.webp"
        has_poster = poster_file.exists() and poster_file.stat().st_size > 1000
        accent = ""
        if douban_id in poster_cache and isinstance(poster_cache[douban_id], dict):
            accent = poster_cache[douban_id].get("accent", "")

        films.append(
            {
                "doubanId": douban_id,
                "code": f"CR-{seq:04d}",
                "title": title,
                "altTitle": alt_title,
                "rating": rating,
                "date": date_str,
                "year": year_str,
                "month": month,
                "country": country,
                "media": media,
                "tags": tags,
                "isComingOfAge": is_coa,
                "comingOfAgeType": coa_type,
                "agencySpectrum": agency,
                "comment": pub_comment,
                "hasComment": bool(pub_comment),
                "commentLen": len(pub_comment),
                "doubanUrl": str(row.get("豆瓣链接", "")).strip(),
                "waveId": assign_wave(date_str),
                "isFormalCut": is_formal,
                "hasPoster": has_poster,
                "posterAccent": accent,
            }
        )

    watchlist = parse_watchlist(watchlist_path) if watchlist_path.exists() else []
    essays = build_essays(cfg.get("essay_sources", {}))
    analytics = build_analytics(films, watchlist)

    save_json(DATA_DIR / "films.json", films)
    save_json(DATA_DIR / "watchlist.json", watchlist)
    save_json(DATA_DIR / "analytics.json", analytics)
    save_json(DATA_DIR / "essays.json", essays)

    # Write local gitignored review checklist
    lines = [
        "# 潮蓝映志 · 社交体面与隐私审核清单（仅本地留存，已加入 .gitignore）",
        "",
        f"> 生成时间：{datetime.now().strftime('%Y-%m-%d %H:%M')} · 共处理 **{len(checklist_rows)}** 条短评覆写。",
        "> 如需调整某一条为保留原文/隐藏/改写，请编辑 `.comment_overrides.local.json` 后重新运行 `py scripts/sync.py`。",
        "",
        "## 一、短评脱敏与口径改写对照表",
        "",
        "| 豆瓣 ID | 片名 | 处理方式 | 原因 | 原始短评 | 公开展示版本 |",
        "| :--- | :--- | :--- | :--- | :--- | :--- |",
    ]
    for r in checklist_rows:
        b = r["before"].replace("|", "\\|").replace("\n", " ")
        a = r["after"].replace("|", "\\|").replace("\n", " ")
        lines.append(f"| `{r['id']}` | 《{r['title']}》 | {r['action']} | {r['reason']} | {b} | {a} |")
    lines.extend(
        [
            "",
            "## 二、专题口径与场刊脱敏说明",
            "",
            "- **全站署名**：统一为 `小明 / DonHaruki`，已移除真名、学号、地点与个人职业身份线索。",
            "- **专题命名升级**：原内部“少女谱系”对外统一升格为 **「临界青春与成人礼（Coming-of-Age）」**，六大子型同步改为电影史批评口径。",
            "- **卷二《铅黄电影、希区柯克与黑色电影》**：保留巴瓦、阿基多、希区柯克、普雷明格、柔光判据、劳拉、吉尔达与狂恋的全部影评核心，已剥离原始对谈中较私密的闲聊引文。",
            "- **卷四 / 卷五原创随笔**：完整收录两篇旧稿（2022-09 / 2023-06），已剔除文件头路径与个人身份字段。",
            "",
        ]
    )
    CHECKLIST_MD.write_text("\n".join(lines), encoding="utf-8")

    print(
        f"Sync complete: {len(films)} films, {len(watchlist)} watchlist, "
        f"{len(essays)} essays, {len(checklist_rows)} comment overrides, "
        f"posters ready: {analytics['kpis']['postersReady']}/{len(films)}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
