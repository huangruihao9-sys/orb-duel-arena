# 小球对决 · Orb Duel

[在线游玩](https://sakura2205.github.io/orb-duel/)

在黑底白框的竞技场里，选择两到八名角色自动对战。小球从随机位置沿随机方向出发，最后存活者获胜。可以调整场地比例、尺寸和播放速度。按空格暂停或继续，点击「?」查看当前角色说明。

点击「选角与设置」，将鼠标停在角色卡上查看实战小球、属性和循环技能演示。每个角色的技能效果会轮播。点击效果按钮可单独循环展示，点「轮播」恢复自动切换。点击「重播」可以重新查看当前技能。点击角色卡锁定预览，再点空位才会上场。再次点击同一角色可解除锁定，点击其他角色可切换锁定。上场后恢复悬停预览。换人时先点 × 腾出空位。战斗位可以留空或重复使用同一角色，至少保留两名。横屏和竖屏切换场地的宽高方向，支持自定义尺寸。

项目使用原生 JavaScript ES 模块、Canvas 2D 和 Web Audio。没有运行时依赖，也没有构建步骤。

## Fork 后第一次运行

1. 在 GitHub 上 Fork 本仓库，克隆自己的副本。把下面的 YOUR_NAME 换成你的用户名。
2. 使用 Node.js 20 或更高版本，进入仓库根目录运行以下命令。无需执行 `npm install`。

```sh
git clone https://github.com/YOUR_NAME/orb-duel.git
cd orb-duel
npm start
```

打开 [本地游戏](http://127.0.0.1:8080/)。改完源码后刷新页面即可，按 Ctrl+C 停止服务。端口冲突时可设置环境变量 `PORT`。浏览器会限制从 `file://` 加载 ES 模块，请通过 HTTP 访问。

## 怎么分工

| 工作 | 主要文件 | 职责 |
| --- | --- | --- |
| 页面和样式 | [index.html](index.html)、[styles/game.css](styles/game.css) | 页面结构、设置弹窗、移动端布局 |
| 操作和状态栏 | [src/ui/](src/ui/) | controls 绑定事件，hud 显示血量和技能状态，dom 获取画布与控件 |
| 角色资料 | [src/config/roster.js](src/config/roster.js) | 角色顺序、名称、颜色、初始血量、中文说明 |
| 对战引擎 | [src/core/](src/core/) | 开局、移动、碰撞优先级、伤害和胜负 |
| 角色机制 | [src/skills/](src/skills/) | 每个角色一个文件，维护技能判定与数值 |
| 动画和音效 | [src/render/](src/render/)、[src/effects/](src/effects/) | 画布绘制、粒子、震动和合成音效 |
| 测试和开发服务 | [tests/](tests/)、[tools/serve.js](tools/serve.js) | 对战回归、界面冒烟测试、本地预览 |

建议按功能开分支，比如 `git switch -c feat/lightning`。两个人可以分别改雷击判定和电弧绘制，先约定事件数据的字段和单位。多人新增角色时，先约好 ID，由一人合并名单、碰撞优先级和主循环的调用顺序。

选角菜单由 [picker.js](src/ui/picker.js) 管理。[portraits.js](src/render/portraits.js) 直接调用实战的 drawBall 生成选角缩略图，[preview.js](src/render/preview.js) 在独立对局中预设冷却与站位，再调用正式的 step 和 draw 演示技能。[scenarios.js](src/render/scenarios.js) 保存演示名称、时长和开局条件。新增角色时同步更新这三个模块及 [picker.css](styles/picker.css) 的布局。

## 角色索引

| ID | 角色 | 技能 | 绘制入口 |
| --- | --- | --- | --- |
| 0 | 剑客 | [sword.js](src/skills/sword.js) | [ball.js](src/render/ball.js)、[combat.js](src/render/combat.js) |
| 1 | 吸血鬼 | [vampire.js](src/skills/vampire.js) | [ball.js](src/render/ball.js)、[combat.js](src/render/combat.js) |
| 2 | 时空使 | [portal.js](src/skills/portal.js) | [portal.js](src/render/portal.js) |
| 3 | 壁垒 | [shield.js](src/skills/shield.js) | [shield.js](src/render/shield.js) |
| 4 | 荆棘师 | [garden.js](src/skills/garden.js) | [garden.js](src/render/garden.js) |
| 5 | 霜法师 | [frost.js](src/skills/frost.js) | [frost.js](src/render/frost.js) |
| 6 | 雷鸣者 | [lightning.js](src/skills/lightning.js) | [lightning.js](src/render/lightning.js) |
| 7 | 魅心使 | [charm.js](src/skills/charm.js) | [charm.js](src/render/charm.js) |
| 8 | 引力使 | [gravity.js](src/skills/gravity.js) | [gravity.js](src/render/gravity.js) |
| 9 | 御风使 | [wind.js](src/skills/wind.js) | [wind.js](src/render/wind.js) |
| 10 | 岩铸者 | [rock.js](src/skills/rock.js) | [rock.js](src/render/rock.js) |
| 11 | 磁刃师 | [magnet.js](src/skills/magnet.js) | [magnet.js](src/render/magnet.js) |
| 12 | 时序师 | [time.js](src/skills/time.js) | [time.js](src/render/time.js) |
| 13 | 焚天者 | [ember.js](src/skills/expansion/ember.js) | [外观](src/render/expansion/insignia.js) · [特效](src/render/expansion/fields.js) |
| 14 | 蜂群女王 | [hive.js](src/skills/expansion/hive.js) | [外观](src/render/expansion/insignia.js) · [特效](src/render/expansion/fields.js) |
| 15 | 镜像师 | [mirror.js](src/skills/expansion/mirror.js) | [外观](src/render/expansion/insignia.js) · [特效](src/render/expansion/fields.js) |
| 16 | 赌徒 | [dice.js](src/skills/expansion/dice.js) | [外观](src/render/expansion/insignia.js) · [特效](src/render/expansion/fields.js) |
| 17 | 瘟疫使 | [plague.js](src/skills/expansion/plague.js) | [外观](src/render/expansion/insignia.js) · [特效](src/render/expansion/fields.js) |
| 18 | 潮汐师 | [tide.js](src/skills/expansion/tide.js) | [外观](src/render/expansion/insignia.js) · [特效](src/render/expansion/fields.js) |
| 19 | 傀儡师 | [puppet.js](src/skills/expansion/puppet.js) | [外观](src/render/expansion/insignia.js) · [特效](src/render/expansion/fields.js) |
| 20 | 分裂者 | [split.js](src/skills/expansion/split.js) | [外观](src/render/expansion/insignia.js) · [特效](src/render/expansion/fields.js) |
| 21 | 狂战士 | [rage.js](src/skills/expansion/rage.js) | [外观](src/render/expansion/insignia.js) · [特效](src/render/expansion/fields.js) |
| 22 | 炼金术士 | [brew.js](src/skills/expansion/brew.js) | [外观](src/render/expansion/insignia.js) · [特效](src/render/expansion/fields.js) |
| 23 | 建筑师 | [builder.js](src/skills/expansion/builder.js) | [外观](src/render/expansion/insignia.js) · [特效](src/render/expansion/fields.js) |
| 24 | 幽灵 | [ghost.js](src/skills/expansion/ghost.js) | [外观](src/render/expansion/insignia.js) · [特效](src/render/expansion/fields.js) |

新增角色的颜色、生命值、技能标签与说明在 [expansion.js](src/config/expansion.js)。[技能入口](src/skills/expansion/index.js) 初始化每个角色的独立状态，并按固定步长更新。碰撞和濒死判定分别接入 `onContact` 与 [lose](src/skills/expansion/defense.js)。[技能预览](src/render/expansion/demos.js) 使用相同的战斗逻辑，只在演示中指定骰子点数和镜像换位结果。

## 从入口追踪一场对战

1. [main.js](src/main.js) 绑定控件并启动动画循环。每帧按累积时间执行零到多次 `step()`，再更新状态栏、绘制画布。
2. [state.js](src/core/state.js) 保存共享对局状态。`game.mode` 的 0、1、2、3 分别表示准备、对战、暂停、结束。逻辑步长是 1/120 秒，`tickCount` 按步计数，`elapsed` 按秒计时。
3. [match.js](src/core/match.js) 的 `resetMatch()` 重置场地物件和小球属性。`b.v` 是角色 ID，`b.i` 是本局出场位置。同一角色可以重复出场，技能状态应保存在各自的小球或场地物件上。
4. [step.js](src/core/step.js) 负责每步的调用顺序。[collisions.js](src/core/collisions.js) 处理接触、先手与吸附。[damage.js](src/core/damage.js) 处理护盾、反伤、治疗和解除吸附。普通碰撞各扣 1 血，持续贴身只结算一次。
5. [scene.js](src/render/scene.js) 按图层绘制。新技能的命中和冷却应放在逻辑步里，避免不同屏幕刷新率改变结果。

## 常见修改

- **改血量**。调整 `roster.js` 或 `expansion.js` 的 `hp`。状态栏和角色说明自动读取该值。
- **改技能**。例如修改雷击间隔，编辑 [lightning.js](src/skills/lightning.js) 中的 `stormTime`，单位为逻辑步。8.2 秒对应 984 步。同步更新 `roster.js` 的文字说明。壁垒的共享参数在 [config/shield.js](src/config/shield.js)。
- **加角色**。在 `src/config/expansion.js` 和 `src/skills/expansion/index.js` 的技能表末尾追加条目，保留旧 ID。添加技能模块和初始状态，在 `step.js` 或 `collisions.js` 接入。检查 `render/scene.js` 的绘制顺序、`render/ball.js` 的外观分支、`ui/hud.js` 的 `statusText` 与 `hudKey`。按需添加音效和测试。选角菜单由名单自动生成。

## 验证修改

```sh
npm test
```

[对战测试](tests/battle.test.js) 覆盖持续碰撞、剑客先手、时印回血、电火花转移，并用固定随机种子跑全部单挑组合和轮换三球对战及不同朝向的 4～8 球对战，检查能否正常结束、数值是否合法。它不衡量胜率。[扩展角色测试](tests/expansion.test.js) 检查火圈、断弦、子球接替、掷骰、围城等效果。

[界面测试](tests/ui.test.js) 使用模拟 DOM 和 Canvas 检查启动、设置、暂停和角色绘制调用。提交前请在浏览器里再检查一次窄屏布局、真实音效、震屏和全屏操作。

## 发布自己的 GitHub Pages

在 Fork 仓库的 **Settings → Pages** 中选择 **Deploy from a branch**，分支选 `main`，目录选 `/ (root)`，保存。部署完成后打开 `https://YOUR_NAME.github.io/orb-duel/`，并将本文件顶部的在线链接换成自己的地址。

页面使用相对路径。部署到其他静态主机时，请一起上传 `index.html`、`src/` 和 `styles/`，保留目录结构并确保服务器以 JavaScript 类型返回 `.js` 文件。
