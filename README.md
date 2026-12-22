# ndtool 资源站

[ndtool.cn/resources/](https://ndtool.cn/resources/) 的源码：整理 Windows 常用工具、系统镜像与开发资源的**官方下载入口**。

零依赖、无需构建。全部是 HTML、CSS 与原生 ES 模块，没有任何 npm 包，因此也不会再有依赖漏洞告警。

## 页面

| 页面 | 文件 | 说明 |
| --- | --- | --- |
| 首页 | `resources/index.html` | 入口、快速查找、TRAE 推荐区 |
| 工具箱 | `resources/toolbox.html` | 12 款有官方出处的免费工具，支持即时搜索与分类筛选 |
| 资源中心 | `resources/resources.html` | 系统镜像、驱动、开发资源、安全资源的官方入口 |
| 安全中心 | `resources/security.html` | 收录标准与下载校验指南 |
| 系统状态 | `resources/status.html` | `/health` 实时探测与页面加载的真实测量 |
| 问题反馈 | `resources/feedback.html` | 通过访客自己的邮件客户端发送反馈 |

所有页面都支持中文 / English 切换，以及跟随系统 / 浅色 / 深色三种主题。

## 目录结构

```
resources/                 站点根目录（线上即 /resources/），原样部署
  *.html                   6 个页面，头部与底部在各页面间保持一致
  assets/css/              tokens（设计令牌）→ base → components → pages
  assets/js/lib/           纯逻辑模块，不依赖 DOM，有单元测试
  assets/js/pages/         各页面的交互模块，由 main.js 按需加载
  assets/js/widgets/       跨页面复用的界面组件
  assets/js/i18n/          双语文案
  favicon.svg robots.txt sitemap.xml
scripts/serve.mjs          本地预览服务器（只用 Node 内置模块）
test/                      单元测试与站点完整性检查
docs/DEPLOY.md             部署说明
ndtool-nginx.conf          服务器 nginx 配置参考
```

## 本地开发

需要 Node.js 20 或更高版本，不需要 `npm install`。

```bash
npm run serve    # http://localhost:8080/resources/
npm test         # 单元测试 + 站点完整性检查
```

站点位于 `/resources/` 路径下，预览服务器保持相同的路径，并在根路径提供 `/health`。

## 修改内容

- **工具与资源条目**：直接编辑 `resources/toolbox.html` 与 `resources/resources.html` 里的卡片，英文文案在 `resources/assets/js/i18n/en.js` 同步修改。中文以 HTML 为唯一来源。
- **头部 / 底部**：6 个页面各有一份，修改时需要同步。
- **配色、字号、间距、圆角**：集中在 `resources/assets/css/tokens.css`，明暗两种模式各只定义一次。
- **站点版本号**：`resources/assets/js/pages/status.js` 里的 `SITE_VERSION`。
- **反馈收件邮箱**：`resources/feedback.html` 里的 `mailto:` 与 `data-email`，以及各页面底部。

`npm test` 会检查页面里的每个本地引用、文案键、图标名是否有效，并确认 `resources/` 下没有死文件；改动后请运行一次。

## AI 助手

右下角的 AI 助手连接 DeepSeek，使用的是**访客自己的 API Key**。密钥不在代码里，默认只在当前页面有效，勾选“记住”后才保存在访客自己的浏览器中。请求由浏览器直接发送给 DeepSeek，不经过本站。

静态站点无法安全地内置共享密钥，所以没有“所有访客免配置使用”的模式。如果需要，要另加一个带限额的后端代理。

## 技术说明

- 颜色用 OKLCH 定义，通过 `light-dark()` 一套令牌同时提供明暗模式；文字与背景的对比度用脚本校验过，正文达到 AAA。
- 布局与交互使用原生 CSS：容器查询、`:has()`、级联层、滚动驱动动画、跨文档视图过渡；面板使用 Popover API。全部尊重“减少动态效果”设置，不支持的浏览器会自动回退。
- 不加载网络字体，使用系统中文字体栈，国内访问没有额外请求。
- 页面内容全部在静态 HTML 里，搜索引擎与禁用 JS 的访客都能看到完整内容；搜索、筛选、语言切换等是渐进增强。

## 许可

MIT，见 [LICENSE](LICENSE)。图标来自 [Tabler Icons](https://tabler.io/icons)（MIT）。
