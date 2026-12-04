# 笔绘荒野

网页入口直接进入《笔绘荒野》的起始城镇。初次进入会建立一位守卫，可以使用原有的角色、控制、地图和存档系统。城镇里的设计院是单独的建筑，从门口进入《手绘小城》。其他玩法分布在镇内建筑和镇外路标。靠近红土车场、夜班车站或沙虫渡口会直接触发对应的驾驶、竞速或骑乘场景。

`games/brushwild/src/world/venues.js` 定义 15 个地点、交互坐标和启动参数，`catalog.js` 维护游戏资源入口。主世界在同一个页面内保留。进入地点时才打开对应场景的 HTML，期间暂停荒野渲染、模拟和音频。退出后卸载场景，恢复到原来角色的位置。各地点里的玩法沿用各自的渲染和存档。

手机进入主世界时默认用 Canvas 2D 轻量画面，沿用相同的地形、角色、碰撞、战斗、摇杆和地点入口。轻量模式每帧最多准备两块可视地形，帧率上限为 30；启动时不创建 WebGL 上下文。桌面仍使用 WebGL，遇到驱动问题可用 `?render=paper` 进入轻量模式。手机也可用 `?render=3d` 手动选择原 3D 画面。

## 构建与预览

建议使用 Node.js 24。Python 3 用于下方的本地预览命令。

```sh
npm run setup
npm run build
python3 -m http.server 3000 --directory dist/arcade
```

预览地址为 `http://localhost:3000/`。腾讯云 Makers 的安装命令填 `npm run setup`，构建命令填 `npm run build`，输出目录填 `dist/arcade`。整个目录也可上传到任意静态站点，支持放在子路径。

## 游戏源码

| 游戏 | 目录 | 来源与许可 |
| --- | --- | --- |
| 笔绘荒野 | `games/brushwild` | kevintngo/procedural-rpg · `941a400` · MIT |
| 手绘小城 | `games/little-city` | yaoderek/littlecity.io · `b8fa39b` · MIT |
| 红土追车 | `games/red-clay-chase` | noclipepe/red-clay-chase · `a929a53` · MIT |
| 纸上飞行 | `games/ink-flight` | StarKnightt/ink-flight · `11f37872d711bb6853e78990d017864633feca91` · MIT |
| 沙虫骑士 | `games/worm-rider` | amirmushichge/worm-rider · `fe0dc1a532ecbe130bae7e96efbc6d6ccb915907` · MIT |
| 破势 | `games/kuzushi` | pixijs/open-games · `cf9a69b4cdca926f1794cf582b5451eca6b93fc0` · MIT |
| 雨夜货车赛 | `games/night-run` | pixijs/open-games · `cf9a69b4cdca926f1794cf582b5451eca6b93fc0` · MIT |
| 魔药工坊 | `games/puzzling-potions` | pixijs/open-games · `cf9a69b4cdca926f1794cf582b5451eca6b93fc0` · MIT |
| 泡泡星球 | `games/bubbo-bubbo` | pixijs/open-games · `cf9a69b4cdca926f1794cf582b5451eca6b93fc0` · MIT |
| 飞行咖啡馆 | `games/fly-in-kit` | amirmushichge/fly-in-kit · `39dfdc4` · Apache-2.0（代码）、ODbL（地图）、OFL-1.1（字体） |
| 夺剑追影 | `games/stolen-sword` | chiaogu/stolen-sword · `e5aa6e0` · MIT |
| 但丁：地狱失物 | `games/dante` | SalvatorePreviti/js13k-2022 · `b88e159` · MIT，附 SoundBox 许可 |
| 迷路机器人 | `games/lost-robot` | Rayne/js13k-lost-robot · `01b6e75` · MIT，附第三方许可 |
| 幽灵旅馆 | `games/phantomicus` | codyebberson/js13k-phantomicus · `c622449` · MIT |
| 矮人远征 | `games/dwarfs` | mvasilkov/dwarfs2019 · `e2d4d10` · MIT |
| 你适合独处吗？ | `games/personality-quiz` | 本仓库 `personality-quiz` 分支 · `27089fd` |

各上游许可证随源码和构建产物保留。《雨夜货车赛》提供单机竞速和赛道编辑。《纸上飞行》提供触屏摇杆和加速键。《沙虫骑士》《破势》提供触屏摇杆和动作键。场景资源在进入对应地点后开始加载。

《但丁：地狱失物》和《幽灵旅馆》需要支持 WebGL 2 的浏览器。六款新增游戏都可以用触屏操作。《幽灵旅馆》在触屏设备上提供摇杆、吸取和继续按钮。

《纸上飞行》在 iPhone 和 iPad 上默认使用 Canvas 2D 轻量模式，保留飞行控制和手绘山谷。轻量模式先显示基础画面，再加载美术贴图，无需 WebGL。开场使用较清晰的画质，持续掉帧时会自动降低分辨率。其他设备也可通过加载页或 `?mode=2d` 进入。其场景纹理已随静态包提供。移动端使用更小的 WebP、较低的渲染分辨率和简化的光影，并分批准备贴图。移动贴图缺失时先尝试桌面贴图，地面贴图都不可用时使用简化地图。修改纹理绘制后，用 `npm --prefix games/ink-flight run bake:textures` 重新生成资源。仅更新移动端时可在命令末尾加 `-- --compact`。生成工具使用 Chromium，也可用 `INK_CHROMIUM` 指定浏览器路径。日常打包直接使用仓库里的纹理。

## 引入游戏并发布

1. 克隆作者仓库并核对发布许可与触屏操作。记录上游提交，使用 `git archive HEAD` 导入可运行源码、资源和许可证。
2. 在 `catalog.js` 登记游戏，在 `games/brushwild/src/world/venues.js` 登记一个荒野地点。使用 Vite 打包的游戏在 `tools/game-builds.mjs` 登记，使用共享 esbuild 构建的游戏在 `tools/compact-games.mjs` 登记。独立静态游戏由构建脚本复制。构建脚本检查每款玩法与荒野地点是否一一对应，并给独立入口添加返回地图的按钮。
3. 执行 `npm run setup` 和 `npm run build`，本地检查触屏、地点入口、退出后的地图存档和资源请求。
4. 确认上线后推送到 Makers 配置的生产分支。若要同时更新 GitHub Pages，在 `main` 的 `.github/workflows/pages.yml` 把「Check out arcade source」的 `ref` 改为待发布提交的 SHA，再推送 `main`。
