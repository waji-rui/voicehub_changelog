# 更新日志站（music-changelog）

一个部署在 GitHub Pages 上的静态更新日志展示站。你只需要往 `changelog/` 目录里传 Markdown 文件，网页会自动更新——无需手动改网页代码。

- 在线地址：<https://changelog.music.634.creaconception.moe>
- 视觉风格：参考 VoiceHub 的深色玻璃态设计
- 技术栈：原生 HTML/CSS/JS + Node.js 构建脚本，零框架依赖
- 资源：字体全部自托管，**站内没有任何外部 CDN 请求**

---

## 一、怎么发布一条新日志（日常操作）

### 1. 新建日志文件

在 `changelog/` 目录里新建一个 `.md` 文件，**文件名就是版本号**，格式为：

```
v<年年后两位><月><日><字母后缀>.md
```

规则说明：

| 组成 | 含义 | 示例 |
|---|---|---|
| `v` | 固定前缀 | `v` |
| `26` | 年份后两位 | 2026 → `26` |
| `12` | 月份（两位） | 12 月 → `12` |
| `06` | 日期（两位） | 6 日 → `06` |
| `a`（可选） | 同一天多条时的序号 | `a` / `b` / `c` |

例子：

- `v261206a.md` — 2026-12-06 当天第一条
- `v261206b.md` — 2026-12-06 当天第二条（同一天多更新时用）
- `v261207a.md` — 2026-12-07

> 同一天内按字母后缀倒序展示（`b` 在 `a` 前面）；不同日期按日期倒序（新的在前）。

### 2. 写日志正文

正文是**完全自由的 Markdown**，用标题、列表、加粗、代码块随便写。

**正文里的第一个 Markdown 标题会自动作为这条日志的标题**，例如：

```markdown
# 修复了播放器的卡顿问题

这次更新主要解决了以下问题：

- 修复了 XXX
- 优化了 YYY

## 详细说明
...
```

`changelog/v261206a.md` 里的 `# 修复了播放器的卡顿问题` 就是标题，会显示在首页列表和详情页。如果正文没有标题，会回退显示文件名或第一句话。

### 3. 插图（可选）

如果正文里要放图片：

1. 把图片上传到 `assets/` 目录，例如 `assets/screenshot.png`
2. 在正文里用绝对路径引用：`![说明](/assets/screenshot.png)`

构建时会自动把 `assets/` 里的资源复制到发布目录。

### 4. 上传到仓库

两种方式都可以，效果一样：

**方式 A：GitHub 网页上传（最省事）**

1. 打开仓库页面的 `changelog/` 目录
2. 点 "Add file" → "Create new file"，文件名填 `v261206a.md`
3. 粘贴内容，点 "Commit changes"

**方式 B：git 命令行**

```bash
git add changelog/v261206a.md
git commit -m "docs: 添加 2026-12-06 更新日志"
git push origin main
```

### 5. 自动发布

push 到 `main` 后，GitHub Actions 会自动：扫描日志 → 生成页面 → 推送到 `gh-pages` 分支 → 发布到你的域名。通常几十秒内完成，可在仓库 "Actions" 标签页看进度。

刷新网站即可看到新日志。

---

## 二、站点配置（首次搭建时改，之后一般不用动）

打开 `scripts/build.js`，顶部的 `CONFIG` 对象里：

- `siteTitle`：站点标题（现在是占位符 `Changelog`，改成你想要的名字）
- `description`：站点描述
- `baseUrl`：站点网址
- `pageSize`：每页显示多少条（默认 20）

改完 push 到 main 即可生效。

---

## 三、本地预览（可选）

想在没有网络/上传前先看看效果，可以在本机：

```bash
npm install        # 首次需要安装依赖
npm run build      # 生成 dist/ 目录
npm run preview    # 启动本地预览
```

然后访问 <http://localhost:8080/>。改了日志后重新 `npm run build` 再刷新即可。

---

## 四、自定义域名 DNS 配置（首次搭建）

你的域名是 `changelog.music.634.creaconception.moe`，仓库里 `dist/CNAME` 已经写好。还需要在**域名解析服务商**那里加一条解析记录，指向 GitHub Pages：

| 记录类型 | 主机记录 | 记录值 |
|---|---|---|
| CNAME | `changelog.music.634` | `<你的GitHub用户名>.github.io` |

> 如果 `music.634.creaconception.moe` 已经是 CNAME 到 GitHub 的域名，子域名 `changelog.music.634` 也需要单独配一条 CNAME 指向 `<用户名>.github.io`。

配置生效后，在仓库 Settings → Pages 里确认 Custom domain 已填写该域名，并勾选 "Enforce HTTPS"。

---

## 五、生成的文件说明

| 文件/目录 | 作用 |
|---|---|
| `changelog/` | **你日常传日志的地方** |
| `assets/` | 图片等静态资源；style.css / app.js / favicon.svg 也在这里 |
| `assets/fonts/` | 自托管字体（MiSans Latin 4 个字重 + JetBrains Mono） |
| `templates/` | 页面 HTML 模板 |
| `scripts/build.js` | 构建脚本（核心） |
| `scripts/serve.js` | 本地预览服务器 |
| `.github/workflows/deploy.yml` | 自动部署工作流 |
| `dist/` | 构建产物（自动生成，不用手动改） |

构建后 `dist/` 里会生成：

- `index.html` — 首页（列表 + 搜索 + 分页 + 统计）
- `v261206a.html` 等 — 每条日志的详情页
- `index.json` — JSON 数据接口
- `feed.xml` — RSS 订阅
- `favicon.svg` — 站点图标
- `CNAME` — 自定义域名

---

## 六、搜索功能

首页搜索框支持：

- 输入即过滤列表（匹配版本号、标题、日期）
- 按回车直接跳转到第一条匹配结果
- 例如输入 `v261206` 会匹配当天所有版本

---

## 七、字体与动效

### 字体（全部自托管，无外部请求）

| 字体 | 用途 | 文件 |
|---|---|---|
| MiSans Latin | 英文、数字、符号（400/500/600/700） | `assets/fonts/MiSansLatin-*.woff2` |
| JetBrains Mono | 版本号、日期、代码块 | `assets/fonts/JetBrainsMono-Regular.woff2` |

中文自动回退到系统字体（PingFang SC / 微软雅黑 / Noto Sans SC），不额外下载。

- 关键字体在 `<head>` 里用 `preload` 预加载，避免首屏字体替换闪烁
- 想换字体：把新的 `.woff2` 放进 `assets/fonts/`，改 `assets/style.css` 顶部的 `@font-face` 和 `--font-sans` 即可
- 字体包总量约 296KB，随仓库一起发布，不依赖任何 CDN

### 动效

| 位置 | 效果 |
|---|---|
| 首屏入场 | Hero 标题/副标题/统计/搜索框错峰淡入上浮 |
| 日志卡片 | 错峰入场、鼠标跟随 3D 倾斜、跟随高光、底部扫光、点击涟漪 |
| 滚动揭示 | **仅视口外**的内容在滚动进入时淡入（首屏元素不参与，无二次跳变） |
| 主题切换 | 从点击位置圆形扩散（View Transitions） |
| 页面切换 | 首页 ↔ 详情页交叉淡入淡出（跨文档 View Transitions，纯 CSS） |
| 加载进度 | 顶部 2px 渐变进度条，加载与站内跳转时显示 |

### 无障碍与降级

- 系统开启"减少动态效果"（`prefers-reduced-motion`）时：所有动画、页面过渡、进度条全部关闭，内容完整呈现
- JS 不可用：没有 `.js-ready` 标记，内容默认全部可见，只保留纯 CSS 入场
- 浏览器不支持 View Transitions（如 Firefox）：自动降级为普通跳转，无副作用
