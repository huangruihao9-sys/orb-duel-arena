# 小球对决 · Orb Duel

[在线游玩](https://huangruihao9-sys.github.io/orb-duel-arena/)

在黑底白框的竞技场里，选择两到八名角色自动对战。小球从随机位置沿随机方向出发，最后存活者获胜。可以调整场地比例、尺寸和播放速度。按空格暂停或继续，点击「?」查看当前角色说明。

点击「选角与设置」，将鼠标停在角色卡上查看实战小球、属性和循环技能演示。每个角色的技能效果会轮播。点击效果按钮可单独循环展示，点「轮播」恢复自动切换。点击「重播」可以重新查看当前技能。点击角色卡锁定预览，再点空位才会上场。再次点击同一角色可解除锁定，点击其他角色可切换锁定。上场后恢复悬停预览。换人时先点 × 腾出空位。战斗位可以留空或重复使用同一角色，至少保留两名。横屏和竖屏切换场地的宽高方向，支持自定义尺寸。

项目使用原生 JavaScript ES 模块、Canvas 2D 和 Web Audio。没有运行时依赖，也没有构建步骤。

## Fork 后第一次运行

1. 在 GitHub 上 Fork 本仓库，克隆自己的副本。把下面的 YOUR_NAME 换成你的用户名。
2. 使用 Node.js 20 或更高版本，进入仓库根目录运行以下命令。无需执行 `npm install`。

```sh
git clone https://github.com/YOUR_NAME/orb-duel-arena.git
cd orb-duel-arena
npm start
```

打开 [本地游戏](http://127.0.0.1:8080/)。改完源码后刷新页面即可，按 Ctrl+C 停止服务。端口冲突时可设置环境变量 `PORT`。浏览器会限制从 `file://` 加载 ES 模块，请通过 HTTP 访问。

## 分层架构

源码按依赖方向严格分层，[tools/check-deps.js](tools/check-deps.js) 在每次校验时审计 import 边界：

| 层 | 目录 | 职责 | 允许依赖 |
| --- | --- | --- | --- |
| 配置 | [src/config/](src/config/) | 常量、25 角色元数据（[catalog.js](src/config/catalog.js)） | 无 |
| 协议 | [src/protocol/](src/protocol/) | 冻结契约：命令、73 类事件、快照结构、插件钩子签名 | config |
| 引擎 | [src/engine/](src/engine/) | 120Hz 确定性对局（[MatchEngine.js](src/engine/MatchEngine.js)）、89 个演示场景（[scenarios/](src/engine/scenarios/)）、每角色技能插件（[roles/](src/engine/roles/)） | config、protocol；禁浏览器全局与 `Math.random` |
| 客户端 | [src/client/](src/client/) | 渲染、HUD、选角、音频、震屏与运行时控制器 | config、protocol、引擎公开入口（MatchEngine.js 与 scenarios/**）；禁引擎内部 |
| 组合根 | [src/main.js](src/main.js) | 把引擎与客户端接成应用（`boot(root)`） | 全部 |

对局状态经引擎快照（冻结、可 JSON 序列化）单向流向客户端；引擎事件经 VFX/音频/震屏三个消费者驱动表现层。同一个引擎同时在主对局、选角预览和无头测试中运行。

## 验证与开发

```sh
npm run verify
```

依次运行三道门禁：

1. `check:syntax` —— 全部源码可解析。
2. `check:deps` —— 分层依赖审计：import 边界、浏览器全局、`Math.random` 零违规。
3. `node --test` —— 全部测试，包括 89 个演示场景的端到端扫描、25 角色两两配置与 8 球混战的真实引擎回归、协议契约与黄金基线校验。全部测试在无头环境运行，不需要浏览器。

提交前跑一次 `npm run verify` 全绿即可；CI（GitHub Actions，Node 20/22）执行同一命令。

## 从入口追踪一场对战

1. [index.html](index.html) 引入五层样式（tokens / base / arena / picker / rules）与 [src/main.js](src/main.js)。浏览器里检测到 `#arena` 画布后自动 `boot(document)`。
2. `boot` 调用 [mountApp](src/client/app.js)，注入引擎工厂 `new MatchEngine(options)` 与场景入口 `listScenarios`、`MatchEngine.createScenarioEngine`。
3. [GameController](src/client/runtime/controller.js) 按累积时间每帧执行零到多次 `engine.step()`，把返回的 `{ snapshot, events }` 分发给快照渲染与三个消费者，再刷新 HUD。
4. 引擎内部每逻辑步（1/120 秒）依次推进角色插件钩子、移动、碰撞优先级、伤害与胜负；25 角色插件在 [src/engine/roles/](src/engine/roles/)，钩子签名由 [protocol/role-plugin.js](src/protocol/role-plugin.js) 校验。
5. 绘制按 8 层图层进行（[render/scene.js](src/client/render/scene.js)），角色视觉插件在 [src/client/roles/](src/client/roles/) 接管球体外观与技能特效。

## 新增第 26 个角色

1. **引擎插件**：新建 [src/engine/roles/](src/engine/roles/) 下与角色 key 同名的文件，实现必需钩子（`initRoleState`、`onTick`、`onBallCollision`、`getTelemetry` 等）并导出冻结的 `plugin`。技能判定只读写自身球体与实体，数值确定性（禁 `Math.random`，随机一律走引擎注入的 RNG）。
2. **视觉插件**：新建 [src/client/roles/](src/client/roles/) 下同名文件，实现 `formatTelemetry` 与 `drawBody`，可选 `drawUnderlay` / `drawEntity` / `drawForeground` / `drawOverlay` / `formatDemoBadge`。绘制只读快照与 VFX 状态。
3. **注册元数据**：在 [catalog.js](src/config/catalog.js) 追加一条 `{ key, name, hp, description, color, specialty, mirrorTag }`。

注册表校验会立即生效：引擎端 `validateRegistryCompleteness` 与客户端 `RoleVisualRegistry` 都要求目录中每个角色有配套插件，缺一个就在测试与启动时暴露。选角菜单、HUD 与规则弹窗由目录自动生成。可选：在 [scenarios/presets.js](src/engine/scenarios/presets.js) 追加演示场景（`<key>:0`），选角预览即可轮播新技能。

## 常见修改

- **改血量/文案**。调整 [catalog.js](src/config/catalog.js) 对应条目；状态栏、角色卡与规则弹窗自动读取。`tests/protocol.test.js` 里有原版 25 角色的黄金基线，改动会被测试拦截——确认有意变更后同步更新基线。
- **改技能数值**。编辑对应 [引擎插件](src/engine/roles/) 的常量（单位为逻辑步，1 秒 = 120 步），并保持场景表中的演示仍能复现预期效果（`npm run verify` 里的场景语义断言会校验）。
- **改视觉**。编辑对应 [视觉插件](src/client/roles/)；全局特效开关（拖尾、命中闪光等 6 项）默认关闭，见 [design/visual-flags.js](src/client/design/visual-flags.js)。

## 发布自己的 GitHub Pages

在 Fork 仓库的 **Settings → Pages** 中选择 **Deploy from a branch**，分支选 `main`，目录选 `/ (root)`，保存。部署完成后打开 `https://YOUR_NAME.github.io/orb-duel-arena/`，并将本文件顶部的在线链接换成自己的地址。

页面使用相对路径。部署到其他静态主机时，请一起上传 `index.html`、`src/` 和 `styles/`，保留目录结构并确保服务器以 JavaScript 类型返回 `.js` 文件。
