# gtab 动效与微交互精细化打磨计划（Motion & Micro-Interaction Polish）

> 状态：已确认（定稿，供 GPT 逐阶段实现）
> 关联文档：[AGENTS.md](./AGENTS.md) · [UI_REDESIGN_PLAN.md](./UI_REDESIGN_PLAN.md) · [FUNCTIONAL_SPEC.md](./FUNCTIONAL_SPEC.md) · [UI_DESIGN_BRIEF.md](./UI_DESIGN_BRIEF.md)
> 已定稿核心决策：
>
> 1. **明暗切换过渡风格**：**方案 A（昼夜自然融合 · 620ms）**——双层天空交叉淡变 + Canvas 极光/晨雾连续插值零闪断 + 日月弧线升落 + 双层山脊暮色过渡 + 全页玻璃/文字/时钟同步变色。
> 2. **主题图标按钮交互**：**点击直接三态循环执行（浅色 / 深色 / 跟随系统）**，**绝不展开任何 ContextMenu / Popover / 下拉选择框**；三态各自拥有清晰独立图标（`Sun` / `Moon` / `Monitor`）与丝滑交叉旋转形变动效，并辅以不占布局的轻柔模式微标提示。
> 3. **全站图标按钮铁律**：所有高频单动作或循环切换类图标按钮（主题、编辑、设置、添加、排序、删除、关闭等）均**点击即直接执行**，禁止套用多余二级菜单。

---

## 0. 执行约束（实现前必读）

1. **零业务回归**：不破坏任何现有数据模型、持久化锁（Web Locks）、多标签页同步、Firefox 书签同步授权、IME 防误提交与拖拽意图。
2. **严守 150 kB 首屏 Brotli 预算（`pnpm size` 必须通过）**：
   - 当前基准：Chrome / Firefox `142.62 kB`、Web `139.62 kB`（余量约 `7.3 kB`）。
   - **禁止引入任何新 npm 依赖**。所有动效均通过纯 CSS 过渡/关键帧、Vue `<Transition>` 与已动态懒加载的 `src/canvas/violetSky.ts` 实现，首屏净增量控制在 `< 0.8 kB brotlied`。
3. **减少动态效果（`reduced-motion`）绝对兜底**：
   - `:root[data-reduced-motion='true']` 下，所有 CSS 过渡/动画/呼吸光环/位移全部静默归零（`src/styles/base.css` 已有全局规则，新增动效不得绕过）；
   - 开启减少动态效果时，`DynamicBackground.vue` 立即停止并清空 Canvas（保持 `drawing: false`），静态天空与日月山脊直接无过渡切换。
4. **E2E 选择器与无障碍零冲突**：
   - 保持 `HomePage.vue` 中 Dock 编辑按钮的 `:aria-label="t('ui.edit')"` 与顶部编辑栏完成按钮的 `{{ t('ui.done') }}` 互不冲突（匹配 `tests/e2e/core-flows.spec.ts` 与 `tests/e2e/interaction.spec.ts`）；
   - 保持主题按钮 `:aria-label="t('ui.theme')"`，不触发 `Toast` / `role="alert"`，避免与弹窗关闭按钮或无障碍通知产生干扰；
   - 保持 `QuickLibrary.vue` 添加页按钮 `:aria-label="t('ui.addPage')"` 与 `SearchBar.vue` 引擎选择 `combobox` 语义不变；
   - 所有深浅主题状态必须通过 `@axe-core/playwright`（0 违规）。
5. **验证门禁**：全部实现完成后依次运行 `pnpm check`、`pnpm build:all`、`pnpm size`、`pnpm test:e2e`，并重新打包 `pnpm zip` 与 `pnpm zip:firefox`。

---

## 1. 分阶段改造明细（Phase 1 ~ Phase 5）

---

### Phase 1：丝滑明暗主题切换系统（方案 A · 昼夜自然融合）

解决当前明暗切换的 4 处硬切断层：单层 CSS 渐变硬跳、Canvas 销毁重建闪断、日月/山脊瞬间替换、全页玻璃与图标未同步变色。

#### [MODIFY] `src/styles/tokens.css`

- 保留 `--gtab-sky`（供 `body` 在 `public/theme-init.js` 首帧零闪烁绘制）；
- 在 `:root` 中同时声明两套只读天空常量，供 `DynamicBackground.vue` 的双层交叉淡变使用：
  ```css
  --gtab-sky-day:
    radial-gradient(ellipse at 82% 14%, #c4b5fd66, transparent 54%),
    radial-gradient(ellipse at 12% 75%, #a5b4fc60, transparent 62%),
    linear-gradient(160deg, #f3f0fc, #eae8fb 48%, #e4ecfa);
  --gtab-sky-night:
    radial-gradient(ellipse at 50% 100%, #7c58d648, transparent 57%),
    radial-gradient(ellipse at 22% 18%, #8b72f22e, transparent 52%),
    linear-gradient(180deg, #1b1838, #12122b 48%, #090b1a);
  --gtab-sky: var(--gtab-sky-day);
  ```
- `:root[data-theme='dark']` 中令 `--gtab-sky: var(--gtab-sky-night);`。

#### [MODIFY] `src/composables/use-appearance.ts`

- 维护 `let initialized = false`、`let previousTheme = document.documentElement.dataset.theme` 与清理定时器 `let transitionTimer: ReturnType<typeof setTimeout> | undefined`；
- 在 `watchEffect` 中：
  1. 解析 `nextTheme = prefs.theme === 'system' ? (dark.value ? 'dark' : 'light') : prefs.theme` 与 `isReduced = prefs.reducedMotion === 'on' || (prefs.reducedMotion === 'system' && motion.value === 'reduce')`；
  2. 若 `initialized && nextTheme !== previousTheme && !isReduced`：
     - 设置 `root.dataset.themeTransition = 'true'`；
     - 清除旧定时器后，设定 `transitionTimer = setTimeout(() => { delete root.dataset.themeTransition; }, 650)`（快速连点时自动续期，平滑反向衔接）；
  3. 若 `isReduced` 为真，立即清除定时器并 `delete root.dataset.themeTransition`；
  4. 更新 `root.dataset.theme = nextTheme`、`root.style.colorScheme = nextTheme`、`previousTheme = nextTheme`、`initialized = true`。
- 使用 `onScopeDispose` 清理 `transitionTimer` 与 `delete document.documentElement.dataset.themeTransition`，防止测试或卸载后残留定时器。

#### [MODIFY] `src/styles/base.css` & `src/components/WebsiteIcon.vue`

- 在 `src/styles/base.css` 增加受控主题过渡作用域（平时不挂，避免干扰拖拽/输入/缩放性能）：
  ```css
  :root[data-theme-transition='true']
    :is(
      body,
      .glass,
      .panel,
      .popup,
      .notice,
      .search,
      .tile,
      .site-icon,
      .folder-icon,
      .clock time,
      .clock div,
      .section-card,
      .field-input,
      .page-tabs,
      .countdown,
      .welcome
    ) {
    transition:
      background-color 0.52s var(--gtab-ease),
      color 0.45s var(--gtab-ease),
      border-color 0.52s var(--gtab-ease),
      box-shadow 0.52s var(--gtab-ease),
      text-shadow 0.52s var(--gtab-ease);
  }
  :root[data-theme-transition='true'] :is(.btn, .icon-btn) {
    transition:
      background-color 0.48s var(--gtab-ease),
      color 0.42s var(--gtab-ease),
      border-color 0.48s var(--gtab-ease),
      box-shadow 0.48s var(--gtab-ease),
      transform 0.14s var(--gtab-ease);
  }
  ```
- 在 `src/components/WebsiteIcon.vue` 中为 `.monochrome svg` 增加 `transition: filter 0.45s var(--gtab-ease);`，使 GitHub 等单色图标随明暗平滑反色，不再生硬跳白/跳黑。

#### [MODIFY] `src/canvas/violetSky.ts`

- 将 `startVioletSky` 升级为可连续更新参数的控制器接口（不再因切换主题或编辑态重启 RAF 或清屏）：
  ```ts
  export interface VioletSkyOptions {
    dark: boolean;
    editing: boolean;
  }
  export interface VioletSkyController {
    update(options: VioletSkyOptions): void;
    stop(): void;
  }
  ```
- 内部维护连续插值状态：
  - `let targetDark = options.dark;`
  - `let targetEditing = options.editing;`
  - `let nightMix = options.dark ? 1 : 0;`（首帧直接就位，不播入场过渡）
  - `let editAlpha = options.editing ? 0.48 : 1;`
- 每帧渲染逻辑：
  - 判断是否处于过渡期：`const transitioning = (targetDark ? nightMix < 0.999 : nightMix > 0.001) || Math.abs(editAlpha - (targetEditing ? 0.48 : 1)) > 0.002;`
  - 动态帧率节流：过渡期内使用 `16ms`（~60fps，保证昼夜融合极致顺滑），静止后自动回落 `40ms`（24fps 省电）；
  - 根据实际帧间隔 `dt = Math.min(now - last, 100)` 推进 `nightMix`（时长 `620ms`）与 `editAlpha`（时长 `280ms`），并用 smoothstep `const mix = nightMix * nightMix * (3 - 2 * nightMix)` 计算柔和曲线；
  - 绘制策略：
    - 当 `1 - mix > 0.005` 时，`context.globalCompositeOperation = 'source-over'`、`context.globalAlpha = editAlpha * (1 - mix)` 绘制淡紫晨雾；
    - 当 `mix > 0.005` 时，`context.globalCompositeOperation = 'screen'`、`context.globalAlpha = editAlpha * mix` 绘制极光幕布、径向极光带、微星，以及（仅 `!targetEditing && mix > 0.6` 时）流星；
    - 帧末恢复 `context.globalCompositeOperation = 'source-over'`、`context.globalAlpha = 1`；
  - 保留原有 `slowFrames >= 5` 掉帧自保机制（注意在非过渡期或合理阈值下检测，避免标签页切回首帧误判）。
- `update(next)` 仅更新 `targetDark` / `targetEditing`；`stop()` 取消 RAF 并执行 `context.clearRect(0, 0, canvas.width, canvas.height)`。

#### [MODIFY] `src/components/DynamicBackground.vue`

- **拆分 Canvas 生命周期与状态同步（关键！）**：
  - `let controller: VioletSkyController | undefined;`
  - `watchEffect` **仅依赖** `canvas.value`、`reduced.value`、`visibility.value`：仅在启用/暂停或页面显隐变化时调用 `import('@/canvas/violetSky')` 启动或 `controller.stop()`；
  - 独立的 `watch([dark, () => feedback.editing], ([isDark, isEditing]) => controller?.update({ dark: isDark, editing: isEditing }))` 负责无闪断热更新参数。
- **双层天空交叉淡变**：
  - 模板内放 `.sky.sky-day`（常驻底层，使用 `var(--gtab-sky-day)`）与 `.sky.sky-night`（覆盖其上，使用 `var(--gtab-sky-night)`，`opacity: 0` → `:root[data-theme='dark']` 时 `opacity: 1`，`transition: opacity 0.62s var(--gtab-ease)`）。
- **日月天体沿弧线交替升落**：
  - 拆分 `.orb-sun` 与 `.orb-moon`（同处右上天空位 `left: 77%; top: 16%`）：
    - 浅色：`.orb-sun` `opacity: 1; transform: translate3d(0, 0, 0) scale(1)`；`.orb-moon` `opacity: 0; transform: translate3d(18px, 34px, 0) rotate(-18deg) scale(0.72)`；
    - 深色：`.orb-sun` `opacity: 0; transform: translate3d(-16px, 32px, 0) scale(0.76)`；`.orb-moon` `opacity: 1; transform: translate3d(0, 0, 0) rotate(18deg) scale(1)`；
    - 过渡：`opacity 0.62s var(--gtab-ease), transform 0.68s var(--gtab-ease)`。
- **双层山脊平滑暮色渐变**：
  - 在 `.horizon` SVG 内为日景与夜景分别定义唯一渐变 ID（`ridge-far-day` / `ridge-near-day` 与 `ridge-far-night` / `ridge-near-night`），并用 `<g class="horizon-day">` 与 `<g class="horizon-night">` 叠放（可复用 `<defs>` 路径避免重复字节）；
  - `.horizon-night` 平时 `opacity: 0`，深色时 `opacity: 1`，`transition: opacity 0.62s var(--gtab-ease)`。
- **编辑态微点阵平滑淡入**：
  - 将点阵从 `:root[data-editing='true'] .scenery::after` 独立为 `<div class="edit-grid" />`（保留 `.scenery::after` 专注暗角），默认 `opacity: 0`，编辑态 `opacity: 1`，`transition: opacity 0.28s var(--gtab-ease)`。

---

### Phase 2：高频图标按钮「一键直达」与三态主题图标动效

#### [NEW] `src/domain/theme.ts`（或并入 `src/domain/model.ts`）

- 新增纯函数 `nextThemePreference(current: ThemePreference, systemDark: boolean): ThemePreference`：
  ```ts
  import type { ThemePreference } from './model';

  /**
   * Cycles across all 3 theme modes directly on button click (no menu):
   * - When OS is light: system -> dark -> light -> system
   * - When OS is dark:  system -> light -> dark -> system
   * Guarantees:
   * 1. Leaving "system" immediately triggers a visible sky transition on the very first click.
   * 2. All 3 modes (light, dark, system) are always reachable within 3 clicks.
   */
  export function nextThemePreference(
    current: ThemePreference,
    systemDark: boolean,
  ): ThemePreference {
    const order: readonly ThemePreference[] = systemDark
      ? ['system', 'light', 'dark']
      : ['system', 'dark', 'light'];
    const index = order.indexOf(current);
    return order[(index + 1) % order.length] ?? 'system';
  }
  ```

#### [MODIFY] `src/components/HomePage.vue`

1. **右下角主题按钮：点击直接三态循环 + 三态独立图标形变 + 轻柔状态微标**
   - 移除静态 `~icons/lucide/sun-moon`，引入与设置页完全一致的三枚图标：
     - `Sun`（`~icons/lucide/sun` → 浅色 `light`）
     - `Moon`（`~icons/lucide/moon` → 深色 `dark`）
     - `Monitor`（`~icons/lucide/monitor` → 跟随系统 `system`）
   - 引入 `usePreferredDark`（已在 `@vueuse/core` 首屏中复用，零额外包体），计算 `themePref = computed(() => store.workspace.preferences.theme)`；
   - 点击 `theme()` 直接计算 `const target = nextThemePreference(store.workspace.preferences.theme, osDark.value)` 并写入 `store.edit('preferences', (p) => { p.theme = target; })`，**绝不打开任何下拉或上下文菜单**；
   - **三图标交叉旋转形变（`.theme-glyph`）**：
     - 按钮内放 `<span class="theme-glyph" aria-hidden="true">`，同时挂载三枚绝对定位居中的图标，各自绑定 `:data-active="themePref === 'light'"` / `'dark'` / `'system'`；
     - 激活态：`opacity: 1; transform: rotate(0deg) scale(1);`；
     - 非激活态：`opacity: 0;` 且带各具特色的轻旋微缩（`Sun` `-45deg scale(0.55)`、`Moon` `+40deg scale(0.55)`、`Monitor` `translateY(2px) scale(0.62)`）；
     - 过渡：`opacity 0.24s var(--gtab-ease), transform 0.28s var(--gtab-ease)`，连点时丝滑交叉过渡，无空白帧、无抖动；
   - **属性与无障碍**：
     - 保留 `:aria-label="t('ui.theme')"`；
     - 动态 `:title="t('ui.theme') + ' · ' + t('ui.' + themePref)"`；
     - 挂上 `:data-theme-mode="themePref"` 便于样式细调与测试断言；
   - **极轻非阻塞模式微标（`.theme-hint`）**：
     - 每次点击主题按钮后，在按钮正上方以 `position: absolute; bottom: calc(100% + 0.55rem); right: 0; pointer-events: none;` 短暂浮现一枚磨砂微胶囊显示当前模式名称（`浅色` / `深色` / `跟随系统`），`1100ms` 后自动淡出（连点重置计时，使用 `aria-hidden="true"`，不走 Toast，不触发 `role="alert"`）；
     - 作用：当从与系统同色的手动模式切回「跟随系统」时，除了 `Sun/Moon → Monitor` 图标变化外，用户还能一眼看到“跟随系统”已生效，完全消除困惑。

2. **右下角 Dock 几何稳定与编辑/设置微动效**
   - **移除编辑按钮的 `v-if="!editing"`**：保持 3 枚按钮（主题 / 编辑 / 设置）始终在 `.quick-actions` 内，进入/退出编辑态时 Dock 宽度稳如磐石、绝不跳动；
   - 编辑按钮保留 `:aria-label="t('ui.edit')"` 与 `:aria-pressed="editing"`（确保不与顶部编辑栏的 `Done` 按钮冲突），进入编辑态时施加 `.active` 紫罗兰柔和底色与高亮字色，内部 `Edit` / `Check` 使用与主题图标一致的双图标微形变切换；
   - 设置按钮 `.settings-btn:hover svg` 平滑微转 `transform: rotate(32deg)`（`transition: transform 0.3s var(--gtab-ease)`）。

3. **顶部编辑栏与欢迎卡平滑进出场**
   - `<Transition name="edit-bar">` 包裹 `<nav v-if="editing" class="edit-bar glass">`：
     - 桌面端从 `opacity: 0; transform: translate(-50%, -10px) scale(0.96)` 平滑进入至 `translate(-50%, 0) scale(1)`（`220ms var(--gtab-ease)`），移动端（`<= 640px`，`position: static`）对应使用 `translateY(-8px) scale(0.97)`，避免与 `transform: none` 冲突；
   - `<Transition name="welcome-fade">` 包裹 `<WelcomeCard>`：关闭时 `200ms var(--gtab-ease)` 柔和淡出微缩（`opacity: 0; transform: translateY(6px) scale(0.98)`）。

---

### Phase 3：快捷页签滑动胶囊、方向切页与图标/文件夹触感

#### [MODIFY] `src/components/QuickLibrary.vue`

1. **底部页签滑动高亮胶囊（`.page-indicator`）**
   - `.page-tabs` 设为 `position: relative; isolation: isolate;`；
   - 在 `.page-tabs` 内部最前面插入 `<span v-if="indicator.ready" class="page-indicator" aria-hidden="true" :style="indicatorStyle" />`；
   - 通过 `measureIndicator()` 读取当前激活按钮 `tabs.value?.querySelector<HTMLElement>('[aria-current="page"]')` 的 `offsetLeft`、`offsetTop`、`offsetWidth`、`offsetHeight`（基于滚动容器内容坐标，横向滚动多页签时指示器紧贴不偏移！）；
   - 在 `watch([() => page.value.id, () => library.value.pages.map((p) => p.name).join('|')])` 后 `nextTick(measureIndicator)`，并配合 `useResizeObserver(tabs, measureIndicator)` 响应窗口缩放；
   - 当 `indicator.ready` 为 `true` 时给 `.page-tabs` 加 `.has-indicator`，将原 `[aria-current='page']` 的静态背景与描边交由 `.page-indicator` 承载（`transform: translate3d(left, top, 0); width; height; transition: transform 0.24s var(--gtab-ease), width 0.24s var(--gtab-ease)`），字体仍保持 `color: var(--gtab-accent)`；未测量前保留原有静态背景作零闪回退。

2. **轻快方向感切页过渡**
   - 记录切页方向 `pageDirection = ref<1 | -1>(1)`：在 `activate(id)`（及 `watch(() => page.value.id, (next, prev) => ...)`）中比较新旧页在 `library.value.pages` 中的索引更新方向；
   - 外层保留稳定的 `<div v-library-drag="{ pageId: page.id, drop: move }" :data-page-area="page.id" class="page-stage">`（防止拖拽指令在切页过渡期间解绑）；
   - 内层用 `<Transition :name="pageDirection > 0 ? 'page-next' : 'page-prev'" mode="out-in">` 包裹 `<div :key="page.id" class="page-panel">`（内含 `<LinkTiles>` 与空页 `.empty`）；
   - 动画时长克制在 `145ms var(--gtab-ease)`，水平微位移 `±12px` + `opacity`，既具明确空间方向感，又完全不拖慢快速翻页。

3. **图标升级与编辑管理栏柔和显隐**
   - 将 `+`、`←`、`→` 纯文本按钮升级为 Lucide 图标（`~icons/lucide/plus`、`~icons/lucide/arrow-left`、`~icons/lucide/arrow-right`，图标设 `aria-hidden="true"`，按钮保留原有 `aria-label`）；
   - 用 `<Transition name="manage-slide">` 包裹 `<div v-if="feedback.editing" class="actions manage">`（`200ms var(--gtab-ease)` 轻柔下拉淡入/收回）。

#### [MODIFY] `src/components/LinkTiles.vue`

- **图标悬停与按压触感**：
  - `.tile > span:first-child` 过渡：`transform 0.22s var(--gtab-ease), box-shadow 0.22s var(--gtab-ease), border-color 0.22s var(--gtab-ease)`；
  - 非 `reduced-motion` 下：
    - `.tile:hover > span:first-child`：`transform: translateY(-3px) scale(1.03);`
    - `.tile:active > span:first-child`：`transform: translateY(-1px) scale(0.94); transition-duration: 0.1s;`
- **文件夹 2×2 迷你缩略图微展开预览**：
  - 给 `.folder-icon > .site-icon` 加 `transition: transform 0.24s var(--gtab-ease)`；
  - 非 `reduced-motion` 下悬停文件夹 `.tile:hover .folder-icon` 时，内部 4 枚缩略图标按四象限极克制地向外微扩（`gap` 不变，零重排）：
    - 第 1 枚：`translate(-0.8px, -0.8px) scale(1.04)`
    - 第 2 枚：`translate(0.8px, -0.8px) scale(1.04)`
    - 第 3 枚：`translate(-0.8px, 0.8px) scale(1.04)`
    - 第 4 枚：`translate(0.8px, 0.8px) scale(1.04)`
- **FLIP 排序补位缓动升级**：
  - `motion-v` 的 `animate(...)` 配置改为 `{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }`，让拖拽与上下移补位更顺滑柔和。

---

### Phase 4：搜索框、组件、浮层与全站触感细节

#### [MODIFY] `src/components/SearchBar.vue`

- `.search` 增加 `transition: border-color 0.24s var(--gtab-ease), box-shadow 0.24s var(--gtab-ease), background-color 0.24s var(--gtab-ease);`；
- `.engine .chevron` 增加 `transition: transform 0.2s var(--gtab-ease);`，在引擎选择展开时旋转 `180deg`（实现时先检查 `@ui-sdk/vue/select` 的 `SelectTrigger` 实际展开属性，同时兼容 `[aria-expanded='true']` 与 `[data-state='open']`）；
- `.submit` 增加平滑背景、颜色与缩放反馈（`transition: background-color 0.22s var(--gtab-ease), color 0.22s var(--gtab-ease), transform 0.14s var(--gtab-ease)`）；
- 历史建议列表的 `.remove-column button` 默认 `opacity: 0.42`（保证可见与可发现），在 `:hover` / `:focus-visible` 或悬停 `.suggestion-grid` 时平滑升至 `opacity: 1`（`transition: opacity 0.16s, background-color 0.16s`）。

#### [MODIFY] `src/components/WidgetStack.vue` & `src/components/WorkCountdownDisplay.vue`

- `WidgetStack.vue`：
  - 引入 Lucide `ArrowUp`（`~icons/lucide/arrow-up`）与 `ArrowDown`（`~icons/lucide/arrow-down`）替换纯文本 `↑` / `↓`；
  - 编辑态卡片外框（`article`）加柔和过渡，`actions` 用 `<Transition name="manage-slide">` 轻柔显隐。
- `WorkCountdownDisplay.vue`：
  - `working` 状态下的 `.status-dot` 增加极柔和呼吸光环（`@keyframes dot-breathe`，`2.4s ease-in-out infinite`，`box-shadow: 0 0 0 0 rgba(94, 234, 212, 0.45)` → `0 0 0 6px rgba(94, 234, 212, 0)`，`reduced-motion` 下由全局规则自动静止）；
  - `.progress [data-slot='progress-indicator']` 增加 `transition: width 0.6s var(--gtab-ease);`。

#### [MODIFY] `src/styles/base.css` & `src/components/FeedbackHost.vue` & `src/components/SettingsDialog.vue`

- `src/styles/base.css`：
  - `.btn` / `.icon-btn` 过渡补齐 `transform 0.14s var(--gtab-ease)`，增加按压微缩反馈：
    ```css
    :root:not([data-reduced-motion='true']) :is(.btn, .icon-btn):active:not(:disabled) {
      transform: scale(0.94);
    }
    ```
  - `.popup` 增加轻盈入场动画 `animation: popup-in 0.15s var(--gtab-ease);`（`opacity: 0; transform: translateY(-4px) scale(0.98)` → `opacity: 1; transform: none`）；
  - `.tiles [data-drop-intent='inside']` 增强柔和缩放过渡，底部提示胶囊 `::after` 增加轻柔浮现动画（`animation: hint-in 0.16s var(--gtab-ease)`）。
- `src/components/FeedbackHost.vue`：
  - `.notice` 增加轻盈上浮入场动画 `animation: toast-in 0.2s var(--gtab-ease);`（`opacity: 0; transform: translateY(8px) scale(0.96)` → `none`）。
- `src/components/SettingsDialog.vue`：
  - `.categories button` 增加 `transition: background-color 0.18s var(--gtab-ease), color 0.18s var(--gtab-ease), box-shadow 0.18s var(--gtab-ease);`；
  - `.settings-tabs [role='tabpanel']:not([hidden])` 增加柔和内容切换淡入 `animation: tab-in 0.16s var(--gtab-ease);`（`opacity: 0; transform: translateY(3px)` → `none`）。

---

### Phase 5：测试补充与全量验证

#### [NEW] `tests/unit/theme.test.ts`

- 为 `nextThemePreference(current, systemDark)` 补充单元测试：
  - OS 浅色时严格按 `system → dark → light → system` 循环；
  - OS 深色时严格按 `system → light → dark → system` 循环；
  - 确认任意初始态连续点击 3 次覆盖全部三态并回到起点。

#### [MODIFY] `tests/e2e/preferences.spec.ts`（或新增独立用例）

- 新增一条轻量 E2E 校验右下角主题图标按钮：
  - 初始 `system` 下点击主题按钮 3 次：
    - 确认每次点击**直接生效、不弹出任何 `role="menu"` 或 `role="dialog"`**；
    - 确认第 1 次点击立即翻转 `html[data-theme]`（OS 浅色下 `light → dark`），第 2 次翻转回 `light`，第 3 次回到 `data-theme-mode="system"`；
    - 确认 `data-theme-mode` 依次经历 `dark` → `light` → `system` 且按钮图标与持久化偏好同步。

---

## 2. 验收门禁与手工复核清单

### 自动化门禁（全部必须 0 错误通过）

```bash
pnpm check       # ESLint + Prettier + vue-tsc + Vitest
pnpm build:all   # Chrome MV3 + Firefox MV3 + Web 三端构建
pnpm size        # 严格验证三端首屏 <= 150 kB brotlied
pnpm test:e2e    # 全部 E2E（含双主题 axe-core 0 违规）
pnpm zip         # Chrome 商店包
pnpm zip:firefox # Firefox 商店包
```

### 视觉与交互体感复核清单

1. **昼夜自然融合（方案 A）**：
   - 连续快速点击右下角主题按钮，确认天空渐变、Canvas 极光/星辰/晨雾、太阳/弯月弧线升落、双层山脊、时钟光晕、GitHub 单色图标与所有玻璃表面同步流畅过渡，全程零黑帧、零清屏闪断；
   - 刷新页面首帧无闪烁，且首屏加载时不误播主题切换动画；
   - 在 OS 浅色与深色下分别切换，验证三态（浅 / 暗 / 跟随系统）均可直达。
2. **图标按钮直觉操作与三态图标变化**：
   - 点击右下角主题按钮不弹出任何菜单，图标在 `Sun` / `Moon` / `Monitor` 间丝滑交叉形变，按钮上方轻柔微标短暂提示当前模式名称；
   - 进出编辑模式时右下角 Dock 宽度零跳动，顶部编辑栏滑入/收回顺滑，设置齿轮悬停微转。
3. **页签与卡片细节**：
   - 切换快捷页面时底部胶囊指示器顺滑滑动（多页横向滚动时仍精准贴合），链接区按翻页方向轻快切换；
   - 悬停文件夹时 2×2 缩略图标微微向外舒展；按钮按压清脆微缩回弹；下拉菜单、历史建议与 Toast 轻盈进场。
4. **窄屏与无障碍降级**：
   - `390×780` 窄屏与 `900×640` 设置窗无裁切、无横向溢出；
   - 设置中开启「减少动态效果」后，所有过渡、呼吸光环、微位移归零，Canvas 停止绘制并清空。
