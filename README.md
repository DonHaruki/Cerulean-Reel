# 潮蓝映志 · Cerulean Reel

一座以 **晴空海盐 · 35mm 胶片策展** 构筑的交互式私人观影档案馆，与 [《朱红音志 · Vermillion-Red》](https://donharuki.github.io/Vermillion-Red/) 构成“朱红听歌 × 潮蓝观影”的姊妹馆。

- **在线馆藏**：`https://donharuki.github.io/Cerulean-Reel/`
- **主题双调**：默认「晴空·海盐」明调，可一键切换「湘南夏夜」清透深蓝夜调（`localStorage` 记忆偏好）。
- **抓取约定**：仅供自用与亲友浏览，已配置 `public/robots.txt` 与 `noindex,nofollow,noarchive,noimageindex,noai,noimageai`。
- **署名**：小明（DonHaruki）。

## 四大展厅

1. **策展刊物（`#magazine`）**：杂志式头条与 35mm 五星精选放映带；五条深度策展暗线——临界青春与成人礼（含十大银幕面孔志）、十二次拉片浪潮、铅黄与凝视迷宫、光之轨迹与作者神坛、待映排片室（23 部零重复定制片单）。
2. **全部片库（`#catalog`）**：完整收录 765 部影像，支持产区、媒介、星级/未评、年份、月份、专题标签与浪潮即时组合筛选，并提供「海报墙 / 杂志列表 / 编年轴」三视图切换。
3. **场刊阅览（`#essays`）**：五卷影评与观影手记，正文所有《片名》均可点击直出复古潮蓝票根与纸面随记。
4. **观影年鉴（`#atlas`）**：次级数据附录，以交互图表呈现寒暑假双峰、五年审美通缩与临界青春逆势反弹、文化地理大迁徙、星级对称分布与短评语义 DNA。

## 核心互动

- **双态档案卡 / 复古潮蓝票根**：任意电影支持在杂志档案卡与可撕复古票根之间切换，撕下票根存入本地票夹。
- **今夜替我排片**：按放映池（五星珍藏 / 临界青春 / 形式切片 / 短评片 / 23 部待映）随机抽票。
- **全馆快搜与深链**：按 `/` 或 `Ctrl+K` 搜索影片、产区、标签、短评与场刊全文；支持 `#film/<doubanId>`、`#essays/<id>`、`#catalog?country=...` 深链直达。

## 本地同步与发布

所有本机源路径、个人隐私黑名单与短评覆写规则均存放在被 `.gitignore` 忽略的私有配置文件中，**永不提交到公开仓库**：

- `.sync.local.example.json` → `.sync.local.json`
- `.privacy_patterns.local.example.json` → `.privacy_patterns.local.json`
- `.comment_overrides.local.example.json` → `.comment_overrides.local.json`

```powershell
# 本地同步、抓取海报、脱敏审计并构建（不推送）
.\sync_and_publish.ps1 -DryRun

# 跳过海报抓取，快速刷新数据并构建
.\sync_and_publish.ps1 -DryRun -SkipPosters

# 一键同步、审计、构建并推送至 GitHub Pages
.\sync_and_publish.ps1
```

## 手动补图

对于极少数冷门片，只需将海报保存为 `posters_manual/<豆瓣ID或wl-XX>.jpg`（或 `.png` / `.webp`），重新运行 `py scripts/fetch_posters.py` 与 `py scripts/sync.py` 即可自动压为 `300×450` WebP。
