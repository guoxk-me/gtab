# gtab 视觉与交互重塑计划（紫罗兰光影 · Violet Aurora & Mist）

> 状态：已确认（定稿，供 GPT 逐阶段实现）
> 视觉定位：延续旧版 gtab 备受欢迎的**紫罗兰星空极光（深色）+ 淡紫晨雾玻璃（浅色）**美学基因，全面升级为高精致度、零原生裸控件、严格满足 WCAG AA 对比度与 150 kB 首屏体积预算的现代桌面新标签页。
> 仓库规范：[AGENTS.md](./AGENTS.md) · [FUNCTIONAL_SPEC.md](./FUNCTIONAL_SPEC.md) · [UI_DESIGN_BRIEF.md](./UI_DESIGN_BRIEF.md)

---

## 0. 执行约束（实现前必读）

1. **零业务回归**：不破坏任何已有数据模型、持久化锁、Firefox 书签同步授权、IME 防误提交、拖拽意图与多标签页同步逻辑。
2. **严守 150 kB 首屏 Brotli 预算（`pnpm size` 必须通过）**：
   - 当前首屏已达 `148.34 kB / 150 kB`，**首屏余量仅约 1.6 kB**！
   - **关键策略**：
     - 动态背景的 Canvas 绘制器（紫罗兰星空流星 + 浅色晨雾球）必须拆到独立模块 `src/canvas/violetSky.ts`，在 `DynamicBackground.vue` 中仅当 `!reduced && visibility !== 'hidden'` 时**动态 `import('@/canvas/violetSky')`**，确保首屏同步 JS 体积不增反降！
     - `@ui-sdk/vue/segmented-control`、`@ui-sdk/vue/switch` 等设置/配置专属组件，必须保留在已异步加载的弹窗组件（`SettingsDialog.vue`、`WidgetStack.vue`）中，不得引入首屏主包。
     - `WebsiteIcon.vue` 保持轻量（保留当前已引入的 5 个首屏高频品牌图标 + 10 套紫罗兰系柔和渐变首字回退，避免一次性同步打包几十个 SVG 撑爆首屏）。
3. **无障碍与自动化测试全绿**：
   - `HomePage.vue` 中的 `<h1>gtab</h1>` 必须保持可见（`tests/e2e/smoke.spec.ts` 断言 `getByRole('heading', { name: 'gtab', exact: true }).toBeVisible()`），将其做成左上角极克制、半透明的精致品牌字标。
   - 所有深浅主题下的文字与背景对比度必须通过 `@axe-core/playwright`（`>= 4.5:1`），尤其是磨砂玻璃表面和按钮态。
   - 仅当把原生 `<select>` 升级为现代分段控制器时，同步更新 `tests/e2e/preferences.spec.ts` 与 `tests/unit/bookmark-import.test.ts` 的控件定位器。
4. **验证门禁**：全部改动完成后必须依次通过 `pnpm check`、`pnpm build:all`、`pnpm size`、`pnpm test:e2e`。

---

## 1. 紫罗兰设计系统规范（「Violet Aurora & Mist」）

### 1.1 色彩与光学材质 Token（`src/styles/tokens.css`）

#### 深色模式 · 紫罗兰星夜（Violet Night）

- **底层静态渐变**（零闪烁首帧 & `reduced-motion` 回退）：
  - `linear-gradient(180deg, #1b1838 0%, #12122b 48%, #090b1a 100%)`
  - 叠加静态径向紫罗兰星云底光：`radial-gradient(65% 48% at 50% 100%, rgba(124, 88, 214, 0.28), transparent 72%)` 与 `radial-gradient(50% 38% at 22% 18%, rgba(139, 114, 242, 0.16), transparent 70%)`
- **基础色板**：
  - `--gtab-bg`: `#0b0c1d`
  - `--gtab-surface`: `rgba(22, 20, 46, 0.72)`（磨砂玻璃表面）
  - `--gtab-surface-elevated`: `rgba(20, 19, 42, 0.92)`（弹窗、下拉菜单、建议浮层，保证高对比可读）
  - `--gtab-surface-muted`: `rgba(167, 139, 250, 0.13)`（悬停/次级高亮底）
  - `--gtab-border`: `rgba(216, 204, 255, 0.13)`
  - `--gtab-border-strong`: `rgba(216, 204, 255, 0.24)`
  - `--gtab-border-specular`: `rgba(255, 255, 255, 0.11)`（顶部 `inset 0 1px 0` 玻璃高光）
  - `--gtab-text`: `#f5f3ff`
  - `--gtab-text-muted`: `#b8b2d4`（确保在深紫玻璃面上对比度 `>= 5.5:1`）
  - `--gtab-accent`: `#a78bfa`（紫罗兰高亮）
  - `--gtab-accent-strong`: `#8b5cf6`（主按钮实心渐变起色 `#8b5cf6` → `#7c3aed`，配 `#ffffff` 白字满足 AA 对比）
  - `--gtab-accent-soft`: `rgba(167, 139, 250, 0.16)`
  - `--gtab-accent-text`: `#ffffff`
  - `--gtab-focus-ring`: `#c4b5fd`
  - `--gtab-danger`: `#fda4af`（实心危险按钮背景 `#e11d48` + 白字；文本错误色 `#fda4af`）
  - `--gtab-danger-soft`: `rgba(244, 63, 94, 0.16)`
  - `--gtab-success`: `#5eead4`
  - `--gtab-shadow-soft`: `0 10px 30px rgba(4, 3, 16, 0.36), inset 0 1px 0 var(--gtab-border-specular)`
  - `--gtab-shadow-float`: `0 18px 48px rgba(4, 3, 16, 0.48), inset 0 1px 0 var(--gtab-border-specular)`
  - `--gtab-shadow-panel`: `0 28px 72px rgba(3, 2, 14, 0.62), inset 0 1px 0 var(--gtab-border-specular)`

#### 浅色模式 · 淡紫晨雾（Lavender Mist）

- **底层静态渐变**（延续旧版柔和淡雾质感，色调统一到清透淡紫罗兰）：
  - `linear-gradient(160deg, #f3f0fc 0%, #eae8fb 48%, #e4ecfa 100%)`
  - 叠加静态柔光：`radial-gradient(60% 45% at 82% 14%, rgba(196, 181, 253, 0.36), transparent 68%)` 与 `radial-gradient(50% 40% at 15% 82%, rgba(165, 180, 252, 0.28), transparent 68%)`
- **基础色板**：
  - `--gtab-bg`: `#eeebfa`
  - `--gtab-surface`: `rgba(255, 255, 255, 0.68)`（通透白玻璃）
  - `--gtab-surface-elevated`: `rgba(252, 251, 255, 0.92)`（弹窗、下拉菜单、建议浮层）
  - `--gtab-surface-muted`: `rgba(124, 58, 237, 0.08)`
  - `--gtab-border`: `rgba(109, 88, 178, 0.16)`
  - `--gtab-border-strong`: `rgba(109, 88, 178, 0.28)`
  - `--gtab-border-specular`: `rgba(255, 255, 255, 0.84)`
  - `--gtab-text`: `#1e1b33`（深紫墨色，温柔高级且高对比）
  - `--gtab-text-muted`: `#575078`（对比度 `>= 6.5:1`）
  - `--gtab-accent`: `#6d28d9`（雅致紫罗兰）
  - `--gtab-accent-strong`: `#7c3aed`（主按钮实心 `#7c3aed` → `#6d28d9`，配 `#ffffff` 白字）
  - `--gtab-accent-soft`: `rgba(124, 58, 237, 0.12)`
  - `--gtab-accent-text`: `#ffffff`
  - `--gtab-focus-ring`: `#7c3aed`
  - `--gtab-danger`: `#be123c`（实心危险按钮 `#e11d48` + 白字；文本错误色 `#be123c`）
  - `--gtab-danger-soft`: `rgba(225, 29, 72, 0.10)`
  - `--gtab-success`: `#0d9488`
  - `--gtab-shadow-soft`: `0 10px 28px rgba(102, 86, 166, 0.12), inset 0 1px 0 var(--gtab-border-specular)`
  - `--gtab-shadow-float`: `0 18px 44px rgba(96, 80, 160, 0.17), inset 0 1px 0 var(--gtab-border-specular)`
  - `--gtab-shadow-panel`: `0 24px 64px rgba(88, 72, 152, 0.22), inset 0 1px 0 var(--gtab-border-specular)`

### 1.2 首页空间构图蓝图

```text
┌──────────────────────────────────────────────────────────────────────┐
│ ● gtab (极轻左上角字标)         [ ＋链接 · ＋页面 · ＋组件 | 完成 ] ←编辑态浮现 │
│                                                                      │
│                             00:42:18   ← font-weight: 200 紫罗兰微光   │
│                          12月2日 星期三  ← 舒展字距 0.18em              │
│                  [ ● 距离下班  05:17:42  ━━━─── 68% ]                 │
│                                                                      │
│          ╭──────────────────────────────────────────────╮            │
│          │ [G ▾]  搜索，或输入你想了解的内容             [🔍] │ ← 54px 磨砂胶囊│
│          ╰──────────────────────────────────────────────╯            │
│             └─ 下拉建议与搜索框同宽对齐 (38rem)，含历史图标与柔紫高亮      │
│                                                                      │
│            ┌────┐   ┌────┐   ┌────┐   ┌────┐   ┌────┐                │
│            │ 🐙 │   │ G  │   │ N  │   │⊞⊞│   │ 🎨 │  ← 54px 玻璃方圆  │
│            └────┘   └────┘   └────┘   └────┘   └────┘     文件夹2×2预览 │
│            GitHub   Google   Notion   阅读(4)   Figma                 │
│                                                                      │
│                     ╭──────────────────────╮                         │
│                     │  (常用)   工作   学习  + │ ← 底部悬浮玻璃胶囊页签  │
│                     ╰──────────────────────╯                         │
│                                                                      │
│ 本地优先 · v1.0.0 (弱化隐形)                       ╭──────────────╮   │
│                                                  │ ◐  |  ✎  | ⚙ │   │
└──────────────────────────────────────────────────┴──────────────┴───┘
                                                     右下角统一悬浮玻璃坞
```

---

## 2. 分阶段改造明细（Phase 1 ~ Phase 6）

---

### Phase 1：重构设计 Token 与语义组件样式原语

#### [MODIFY] `src/styles/tokens.css`

- 替换为上节定义的紫罗兰深/浅完整语义 Token（含 `--gtab-blur-md: 18px`、`--gtab-blur-lg: 26px`、`--gtab-ease: cubic-bezier(0.22, 1, 0.36, 1)`、`--gtab-ring: 0 0 0 3px rgba(139, 92, 246, 0.28)`）。
- 同步优化字体栈：`'Inter Tight', 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif`。

#### [MODIFY] `src/styles/base.css`

- **移除粗暴的全局 `button, select, input` 边框样式**，防止所有组件互相污染！
- `body` 应用深/浅静态紫罗兰渐变背景（`background-attachment: fixed`）；当 `:root[data-editing='true']` 时叠加极淡点阵纹理以提示整理态。
- 在 `@layer components` 中提供精炼统一的语义组件类：
  - **按钮层级**：
    - `.btn`：基础布局（`inline-flex`, `align-items: center`, `justify-content: center`, `gap: 0.4rem`, `border-radius: 11px`, `padding: 0.5rem 0.95rem`, `font-size: 0.875rem`, `font-weight: 500`, 平滑过渡）
    - `.btn-primary`：紫罗兰实心渐变（`linear-gradient(135deg, #8b5cf6, #6d28d9)`），白字，柔紫投影，悬停微亮
    - `.btn-secondary`：磨砂玻璃底 + `--gtab-border` 描边 + 顶部高光
    - `.btn-ghost`：透明无框，仅悬停显 `--gtab-surface-muted`
    - `.btn-danger`：绯红实心（确认危险操作）及 `.btn-danger-soft`（柔红底 + 危险字色，用于工具栏/设置项触发）
    - `.icon-btn`：正方形/圆形纯图标按钮（透明无框，悬停柔底）
  - **表单原语**：
    - `.field-input`：磨砂柔和底、圆角 `11px`、内边距 `0.6rem 0.85rem`、聚焦出现 `--gtab-accent` 描边 + `--gtab-ring` 光环、`[aria-invalid='true']` 显示危险描边
    - `.field-label`：清晰字重与间距
  - **弹窗与浮层原语**：
    - `.panel`：升级为高通透磨砂紫调玻璃弹窗（`border-radius: 20px`、`backdrop-filter: blur(var(--gtab-blur-lg)) saturate(160%)`、`box-shadow: var(--gtab-shadow-panel)`、`border: 1px solid var(--gtab-border)`）；支持 `.panel-lg`（`width: min(44rem, calc(100vw - 2rem))` 用于设置中心）；入场微缩放淡入动画（`reduced-motion` 下关闭缩放）
    - `.panel::backdrop`：`background: rgba(10, 8, 26, 0.45); backdrop-filter: blur(6px);`
    - `.popup`：统一下拉菜单/建议浮层材质（`background: var(--gtab-surface-elevated)`、`backdrop-filter: blur(22px) saturate(160%)`、`border-radius: 14px`、`box-shadow: var(--gtab-shadow-float)`、`border: 1px solid var(--gtab-border)`）
  - **拖拽指示原语**：
    - `[data-drop-intent='before']` / `[data-drop-intent='after']`：发光紫罗兰竖线（带柔和外发光）
    - `[data-drop-intent='inside']`：柔和紫罗兰光环 + 轻微放大 + 底部精致磨砂提示胶囊

---

### Phase 2：紫罗兰星空流星 & 淡紫晨雾动态背景与首页空间构图

#### [NEW] `src/canvas/violetSky.ts`

- 从旧版 `MeteorShower.ts` 与 `DaySky.ts` 提炼并重构为统一、轻量的纯 Canvas 2D 渲染函数 `startVioletSky(canvas, { dark, editing })`（动态导入，不占首屏同步体积！）：
  - **深色模式（紫罗兰星夜）**：
    - 极缓漂移的紫罗兰星云与双极光带（薰衣草紫 `rgba(176, 138, 250, ...)` + 冰青极光 `rgba(125, 211, 218, ...)`，`screen` 柔和融合）；
    - 适量柔和闪烁微星（~45 颗，低频呼吸闪烁，不刺眼）；
    - 偶尔静谧划过的细长紫白流星（间隔 4–8 秒，低存在感、极优雅，编辑模式下暂停流星并整体降低星云透明度 50%）。
  - **浅色模式（淡紫晨雾）**：
    - 4–5 枚大半径淡紫/柔蓝/乳白晨雾光球缓缓漂移，柔和衔接浅色渐变底，编辑模式下降低强度。
  - **性能与省电保护**：半分辨率渲染 + 连续掉帧自动清空退回静态 CSS 渐变（与静态底图无缝一致）。

#### [MODIFY] `src/components/DynamicBackground.vue`

- 保留现有的 `data-theme` / `data-reduced-motion` / `useDocumentVisibility` / `feedback.editing` 监听；
- 在非 `reduced` 且页面可见时通过 `void import('@/canvas/violetSky')` 启动渲染，卸载或条件变化时立即 `cleanup()` 取消 RAF；
- 保留 CSS 层静谧暗角/编辑态点阵覆盖层。

#### [MODIFY] `src/components/HomePage.vue` & `src/App.vue`

- 同步在 `document.documentElement.dataset.editing` 反映编辑态（供背景点阵纹理使用）；
- **顶部栏（`.mast`）**：
  - 左上角 `<h1>gtab</h1>` 样式精调：前置 `8px` 紫罗兰微光圆点 + `0.92rem` 半透明精致字标（始终可见以通过 `smoke.spec.ts`）；
  - 编辑工具栏 `.edit-bar` 升级为顶部居中的**悬浮紫调磨砂胶囊**，按钮配 Lucide 小图标（`Plus` 添加链接、`FilePlus2` 添加页面、`LayoutGrid` 添加组件、`Check` 完成），其中「完成」使用 `.btn-primary`；
- **右下角快捷操作栏（`.quick-actions`）**：
  - 收纳进一枚统一悬浮磨砂胶囊坞（`border-radius: 999px`、`padding: 0.3rem`、磨砂玻璃底 + 阴影），内部 3 枚 `.icon-btn` 圆形透明按钮（主题 / 编辑 / 设置）；
- **页脚（`footer`）**：极低视觉权重（`opacity: 0.45`，悬停 `0.85`）；
- **警告条（`.warning`）**：柔和红玻璃胶囊提示条；
- **`App.vue` 致命错误页**：居中紫调磨砂卡片 + 刷新 `.btn-primary`。

---

### Phase 3：轻盈微光时钟与精致下班倒计时

#### [MODIFY] `src/components/WidgetDisplay.vue`

- 复刻并升级旧版广受好评的轻盈大时钟质感：
  - `time`：`font-size: clamp(3.4rem, 7.5vw, 5.6rem)`、`font-weight: 200`、`letter-spacing: 0.03em`、`line-height: 1.05`；
  - 深色模式下附加柔和紫罗兰光晕 `text-shadow: 0 0 54px rgba(167, 139, 250, 0.36), 0 2px 14px rgba(8, 6, 24, 0.45)`；浅色模式下附加柔和白光浮雕阴影 `text-shadow: 0 8px 28px rgba(255, 255, 255, 0.78), 0 2px 8px rgba(109, 88, 178, 0.14)`；
  - 日期副标题：`font-size: 0.9rem`、`font-weight: 400`、`letter-spacing: 0.16em`、`color: var(--gtab-text-muted)`、`margin-top: 0.55rem`。

#### [MODIFY] `src/components/WorkCountdownDisplay.vue`

- 升级为**磨砂玻璃状态胶囊卡**（`padding: 0.65rem 1.15rem`、`border-radius: 16px`、玻璃底 + 细描边 + 轻阴影）：
  - 顶部一行：状态呼吸圆点（`working` 薄荷绿 / `beforeWork` 紫罗兰 / `afterWork` & `restDay` 柔琥珀）+ 状态标题 + 清晰等宽倒计时数字 + 进度百分比微标；
  - 底部进度条：`6px` 全圆角柔和轨道 + 紫罗兰渐变指示条（`linear-gradient(90deg, #8b5cf6, #c084fc)`）。

#### [MODIFY] `src/components/WidgetStack.vue`

- 编辑态组件包裹柔和玻璃虚框与精致紧凑的操作条（配置 `.btn-secondary`、上/下 `.icon-btn`、删除 `.btn-danger-soft`）；
- **添加组件弹窗**：两张带 Lucide 图标（`Clock` / `Briefcase`）和简短说明的选择卡，已添加项显示柔和禁用态与标识；
- **配置组件弹窗**：
  - 时钟「显示秒钟」改用 `@ui-sdk/vue/switch` 现代拨动开关（保留 label 无障碍关联）；
  - 下班倒计时上班/下班时间改为并排两列 `.field-input`；
  - 7 天工作日用**一排 7 枚圆角胶囊开关**替代丑陋的 `<fieldset>` 竖排 checkbox（内部保留 `<input type="checkbox" class="sr-only">` 包裹在 `<label>` 内，选中态呈紫罗兰实心高亮）。

---

### Phase 4：Spotlight 级磨砂搜索条与同宽建议浮层

#### [MODIFY] `src/components/SearchBar.vue`

- **搜索条（`.search`）**：
  - `width: min(100%, 38rem)`、`min-height: 3.4rem`、`padding: 0.35rem 0.45rem 0.35rem 0.5rem`、`border-radius: 999px`（大胶囊）；
  - 磨砂紫调玻璃底 + `backdrop-filter: blur(20px) saturate(160%)` + `--gtab-shadow-float`；
  - `:focus-within` 平滑呈现紫罗兰边框 + 柔和外光环（`box-shadow: var(--gtab-shadow-float), 0 0 0 3px var(--gtab-accent-soft)`）+ 轻微提亮表面；
- **左侧引擎切换（`Select`）**：
  - 柔和内置圆角触发器（当前引擎图标 + 小号 `ChevronDown` 指示箭头）；
  - 下拉菜单 `.popup` 每项圆角 `9px`，带图标 + 名称 + Lucide `Check`（选中项紫罗兰微底 + 强调字色）；
- **历史建议浮层（`AutocompleteContent`）**：
  - **与搜索条等宽对齐**：`width: min(calc(100vw - 2rem), 38rem)`，消除原先窄小突兀感；
  - 每条历史选项柔和圆角 `10px`，匹配关键词 `<mark>` 使用紫罗兰柔和底色胶囊（`background: var(--gtab-accent-soft); color: var(--gtab-accent); border-radius: 4px; padding: 0 2px;`），彻底替换刺眼浏览器默认黄底；
  - 右侧删除按钮改用 Lucide `X` 图标按钮（平时低透明、悬停/聚焦清晰显示并带柔红悬停态），严格保持在 listbox 外部的辅助列中以确保 0 axe 违规；
- **右侧搜索提交按钮**：精致圆形图标钮（有输入内容时柔和点亮紫罗兰底色）。

---

### Phase 5：玻璃方圆图标、2×2 文件夹预览与底部悬浮页签

#### [MODIFY] `src/components/WebsiteIcon.vue`

- 新增可选 `size?: 'md' | 'sm'` prop（`md` = `52px × 52px` 圆角 `15px`，`sm` = `18px × 18px` 圆角 `5px` 用于文件夹 2×2 缩略预览）；
- 玻璃图标底座：磨砂表面 + 顶部内高光 + 轻投影；
- **未知站点首字回退**：替换浑浊的 `hsl(hue 30% 33%)`，使用 **10 组精选紫罗兰协调系双色渐变**（薰衣草紫、星空靛、暮霞粉紫、松石青、琥珀金、钴蓝等 `linear-gradient(135deg, ...)` + 纯白清晰首字母）。

#### [MODIFY] `src/components/LinkTiles.vue` & `src/components/TileMenu.vue`

- 图标卡片（`.tile`）：
  - 舒适网格尺寸与间距，悬停时图标块柔和上浮 `translateY(-2px)` + 投影舒展 + 边框微亮（`reduced-motion` 下仅改边框与底色，不位移）；
  - **文件夹 2×2 迷你缩略预览**：在同样 `52px × 52px` 的磨砂紫调玻璃方圆内，用 `2×2` 迷你网格渲染前 4 个链接的真实 `<WebsiteIcon size="sm" />`，右上角叠放一枚精致数量小徽标；空文件夹回退显示柔和 `Folder` 图标；
  - 编辑模式下每个磁贴呈现柔和虚线轮廓，选中态呈紫罗兰细光环；
- **更多菜单（`TileMenu.vue`）**：
  - 触发器做成右上角 `26px` 半透明圆形悬浮钮；菜单项圆角 `8px`、间距舒展，「删除」使用危险红色高亮。

#### [MODIFY] `src/components/QuickLibrary.vue`

- **页面切换器（`.page-tabs`）移至快捷链接网格下方**：
  - 视觉重塑为居中悬浮磨砂胶囊容器（`border-radius: 999px`、`padding: 0.28rem`、玻璃底 + 柔和描边）；
  - 当前激活页签采用**紫罗兰柔光高亮胶囊**（不再是死板黑白反色块）；末尾 `+` 为精致圆形 ghost 钮；
- 编辑态下的页面管理操作条（重命名 / 左移 / 右移 / 删除页）以紧凑居中微胶囊排列在页签下方，删除页用 `.btn-danger-soft`；
- 空页面状态与文件夹弹层内的跨页拖放带同步美化为柔和玻璃卡片与紫罗兰虚线接收带。

---

### Phase 6：设置中心、弹窗、欢迎卡、通知全面翻新与测试同步

#### [MODIFY] `src/components/TaskDialog.vue` & `src/components/ConfirmAction.vue` & `src/components/LibraryForm.vue`

- `TaskDialog`：增加 `wide?: boolean` prop（设置弹窗开启宽双栏 `44rem`）；关闭按钮改用 Lucide `X` 圆形 `.icon-btn`；标题区底部细分割线与留白精致；
- `ConfirmAction`：明确按钮层级——「取消」`.btn-ghost`，次操作（如先导出/解散）`.btn-secondary`，最终危险动作（删除/重置/恢复覆盖）`.btn-danger`；按钮右对齐；
- `LibraryForm`：表单项统一 `.field-label` + `.field-input`，右对齐底部操作栏（`.btn-ghost` 取消 + `.btn-primary` 保存）。

#### [MODIFY] `src/components/SettingsDialog.vue`

- 开启 `wide` 模式（`44rem`），左栏（`11rem`）分类导航为每个 Tab 配 Lucide 图标（`Search` / `Palette` / `Database` / `Info`），选中态使用紫罗兰柔和微底 + 左侧强调指示感；窄屏 `<= 640px` 自动切为顶部横向胶囊标签；
- **搜索 Tab**：分组卡片展示默认搜索引擎与搜索历史管理（条数徽标 + `.btn-danger-soft` 清空历史）；
- **外观与语言 Tab**：
  - 使用 **`@ui-sdk/vue/segmented-control`**（`SegmentedControl` + `SegmentedControlItem` + `SegmentedControlIndicator`）替换 3 枚原生 `<select>`！
  - 每个分组配清晰标题与描述，主题分段附 `Monitor / Sun / Moon` 小图标，滑块丝滑跟随（`reduced-motion` 下瞬时切换）；
  - 注意保证 `aria-label` 与分组无障碍名称完整清晰。

#### [MODIFY] `src/components/BookmarkImport.vue` & `src/components/BackupSettings.vue` & `src/components/AboutSettings.vue`

- **数据管理三段分组卡**：
  1. `BookmarkImport`：用清晰双段单选胶囊（合并 / 替换）替代原生 `<select>`，主按钮 `.btn-primary`；Web 降级态显示柔和信息卡；
  2. `BackupSettings`：移除裸 `<hr />`，拆为「配置备份与恢复」卡与淡红描边「危险区域（恢复默认）」卡；**美观文件选择按钮**：用 `.btn-secondary` 样式化的 `<label>` 包裹 `<input type="file" class="sr-only" />`（既彻底隐藏丑陋浏览器默认文件控件，又 100% 保持 `getByLabel('Restore backup').setInputFiles(...)` 兼容！）；
  3. `AboutSettings`：品牌圆徽 + 版本徽章 + 隐私与权限说明卡 + `.btn-secondary` 带 `Copy` 图标的复制按钮。

#### [MODIFY] `src/components/WelcomeCard.vue` & `src/components/FeedbackHost.vue`

- **欢迎卡**：磨砂紫调浮卡 + 柔和顶部微光 + 明确三级 CTA（`.btn-primary` 导入书签 / `.btn-secondary` 添加第一个链接 / `.btn-ghost` 先看看）；
- **Toast 轻提示**：悬浮高对比胶囊（带状态图标、紫罗兰强调「撤销」按钮、Lucide `X` 关闭钮）。

#### [MODIFY] 测试定位器同步（仅 2 处 `<select>` 升级对应）

- `tests/e2e/preferences.spec.ts`：外观设置的 3 处 `selectOption(...)` 同步改为点击对应的 `SegmentedControl` 选项（保留原有重新加载、属性与持久化全部断言）；
- `tests/unit/bookmark-import.test.ts`：将 `panel.get('select').setValue('true')` 同步改为点击替换模式选项。

---

## 3. 验证与验收标准

### 自动化门禁（全部必须 0 错误通过）

```bash
pnpm check      # ESLint + Prettier + vue-tsc + Vitest (18+ 项单测)
pnpm build:all  # Chrome MV3 + Firefox MV3 + Web 三端构建
pnpm size       # 严格保持三端首屏 <= 150 kB brotlied！
pnpm test:e2e   # 12 项 E2E（含深/浅双主题 900x640 axe-core 0 违规）
```

### 手工视觉复核清单

1. **紫罗兰双主题氛围**：深色为静谧紫罗兰星夜极光+偶尔细流星，浅色为清透淡紫晨雾玻璃，刷新 0 闪烁；
2. **主界面层次**：轻盈微光时钟 → 54px 磨砂聚焦搜索条（等宽下拉）→ 52px 玻璃方圆图标与 2×2 文件夹预览 → 底部悬浮胶囊页签 → 右下角统一悬浮玻璃坞；
3. **零原生丑控件**：设置中心全部分段胶囊、自定义文件选择按钮、7 天胶囊工作日、明确红/紫/透明按钮层级；
4. **窄窗与降级**：`900×640` 无裁切；开启「减少动态效果」后优雅呈现静态紫罗兰渐变、无位移过渡。
