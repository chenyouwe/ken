# 掌游

首页和已上架的游戏都由自己的站点托管。点击卡片会先显示加载状态，再进入同站点的游戏。大厅可切回原标签页。第三方试玩链接已从入口移除。

## 构建和发布

需要 Node.js 22.12 或以上版本以及 Python 3。

```sh
npm run setup
npm run build
python3 -m http.server 8000 --directory dist
```

预览地址是 `http://localhost:8000/arcade/`。将 `dist/arcade/` 整个目录上传到自己的静态站点即可，目录内使用相对路径。放到 ken 现有 Pages 构建的 `public/arcade/` 下，可继续使用 `/ken/arcade/`。

## 可修改的游戏源码

| 游戏 | 源码目录 | 上游版本 |
| --- | --- | --- |
| Brushwild | `games/brushwild/src/` | [941a400，MIT](https://github.com/kevintngo/procedural-rpg/tree/941a4008cf7bc64f50de5932458c148a7cbf927d) |
| Cinderwatch | `games/cinderwatch/src/` | [6640b81，MIT](https://github.com/kevintngo/cinderwatch/tree/6640b81286df8b1fd2e5a745b48211c4a9323f83) |
| Little City | `games/little-city/src/` | [b8fa39b，MIT](https://github.com/yaoderek/littlecity.io/tree/b8fa39b5779db8dd8d6b21bc5f3175aff5e144a4) |

手机上的三款游戏将主画布渲染比例上限降到 1.5。Little City 的建造玩法使用站内资源，当前构建关闭上游论坛和分析。上游许可证保留在各源码目录中。

西游 X 的 [公开试玩仓库](https://github.com/nisen0808-web/xiyou-td-play) 未找到再发布许可。Ramayana 和 Cozy Bakery 暂未找到可构建的官方源码。首页为这三款显示「暂未上架」。
