# 笔绘荒野 · 炉泽远征

一个共享炉泽镇和外部荒野的 3D 开放世界。角色、地图、战斗、摇杆、闪金和存档沿用《笔绘荒野》。游戏启动时载入同一份玩法代码，并准备各地点用到的图片。主地图的地形几何随移动生成。

| 地点 | 已融合的玩法 |
| --- | --- |
| 设计院、矮人矿场 | 消耗闪金放置真实建筑，建筑保存在角色存档中。招募矿工，矿金按经过的实际时间结算。 |
| 红土车场、夜班车站、沙虫渡口 | 在同一张荒野地图驾驶追车、限时过弯竞速、骑乘沙虫与下潜。 |
| 山坡跑道、飞行邮局 | 地形上空飞行并爬升通过高路标；邮局路线经过不同投递点。 |
| 炼药铺、泡泡水塔 | 使用三消规则炼制药剂；用泡泡炮对色发射，包括墙面反弹。 |
| 机器人站、地底机关、幽灵旅馆 | 遥控机器人穿过管道，按顺序启用石台，收集三团幽火。 |
| 格斗道场、剑术馆、深夜调查室 | 荒野原生对手与招架反击、滑动挥剑、动态问答。 |

各委托复用原生角色进度。初次完成获得闪金和经验，全部完成触发炉泽镇复兴奖励。地图菜单列出地点方位。旧试玩地址会返回开放世界。

默认使用《笔绘荒野》原版的 WebGL 3D 渲染和纸笔后处理，保留完整的人物、地形和材质。手机对渲染分辨率和帧率设上限，并逐步上传远处地形。遇到设备兼容问题时，可用 `?render=mobile` 进入轻量 3D。

## 构建与预览

建议使用 Node.js 24。Python 3 用于下方的本地预览命令。

```sh
npm run setup
npm run build
python3 -m http.server 3000 --directory dist/arcade
```

预览地址为 `http://localhost:3000/`。腾讯云 Makers 的安装命令填 `npm run setup`，构建命令填 `npm run build`，输出目录填 `dist/arcade`。整个目录也可上传到任意静态站点，支持放在子路径。

## 素材与玩法来源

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

各来源的源码和许可保留在仓库。发行包仅构建《笔绘荒野》及共用静态资源。三消直接复用《魔药工坊》的棋盘算法，泡泡水塔复用《泡泡星球》的气泡图像，其余玩法按来源机制接入荒野。各来源封面用作地点插图。发行包的 `licenses/` 目录保留来源许可。

## 维护融合版

地点与坐标在 `games/brushwild/src/world/venues.js`，载具、委托界面和解谜规则在 `games/brushwild/src/venues/`。版本发布前执行 `npm run build`。GitHub Pages 的发布流程从 `main` 固定的开发提交构建静态产物。
