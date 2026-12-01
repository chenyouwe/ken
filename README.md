# 掌游

首页和已上架的游戏都由自己的站点托管。点击卡片直接打开同站点的游戏 HTML。路由使用原生链接，浏览器后退即可回大厅。旧加载页地址依然可访问。

## 构建和发布

需要 Node.js 22.12 或以上版本。Python 3 仅用于下方的本地预览命令。

```sh
npm run setup
npm run build
python3 -m http.server 8000 --directory dist
```

预览地址是 `http://localhost:8000/arcade/`。将 `dist/arcade/` 整个目录上传到自己的静态站点即可，目录内使用相对路径。ken 现有 Pages 工作流会自动把这个目录放到 `/ken/arcade/`。

## 可修改的游戏源码

| 游戏 | 源码目录 | 上游版本 |
| --- | --- | --- |
| Brushwild | `games/brushwild/src/` | [941a400，MIT](https://github.com/kevintngo/procedural-rpg/tree/941a4008cf7bc64f50de5932458c148a7cbf927d) |
| Little City | `games/little-city/src/` | [b8fa39b，MIT](https://github.com/yaoderek/littlecity.io/tree/b8fa39b5779db8dd8d6b21bc5f3175aff5e144a4) |
| 2048 | `games/2048/js/` | [478b6ec，MIT](https://github.com/gabrielecirulli/2048/tree/478b6ec346e3787f589e4af751378d06ded4cbbc) |
| Hextris | `games/hextris/js/` | [3f4847d，GPL-3.0](https://github.com/Hextris/hextris/tree/3f4847dc8fd7dab3d1c87e6324b9159d92fbd396) |
| Emoji 扫雷 | `games/emoji-minesweeper/game.js` | [2187e37，MIT](https://github.com/muan/emoji-minesweeper/tree/2187e371e9a0f87cf54a207031760fc33b858a9a) |

Brushwild 和 Little City将主画布渲染比例上限降到 1.5。Little City 的建造玩法使用站内资源，当前构建关闭上游论坛和分析。上游许可证保留在各源码目录中。

## 从 GitHub 引入游戏并发布

1. 克隆作者仓库，核对许可证和触屏操作。用 `git rev-parse HEAD` 记录上游提交，再用 `git archive HEAD` 将运行源码、资源和许可证导入 `new-game` 的 `games/<游戏名>/`。
2. 检查嵌套路径和外部运行依赖。资源使用相对路径，需联网的统计、广告或离线缓存按项目配置处理。在 `index.html` 加大厅卡片，在 `play.js` 补旧入口映射，再在 `tools/build.mjs` 登记该游戏。2048、Hextris 和 Emoji 扫雷是静态源码，构建时直接复制。
3. 执行 `npm run setup` 和 `npm run build`。通过本地 HTTP 预览检查入口、触屏操作、资源请求和许可证。提交并推送 `new-game`，记录待发布提交的完整 SHA。
4. 在 `main` 的 `.github/workflows/pages.yml` 中，把「Check out arcade source」的 `ref` 改为该 SHA，提交并推送。Actions 会构建指定版本并上传 Pages 产物。部署成功后访问 [游戏大厅](https://chenyouwe.github.io/ken/arcade/)。
