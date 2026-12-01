# gtab v1.0 开发实施计划（Chrome / Firefox / Web 三端）

> 状态：已确认（定稿）
> 规范来源：[PRODUCT.md](./PRODUCT.md)、[FUNCTIONAL_SPEC.md](./FUNCTIONAL_SPEC.md)（F-01 ~ F-28）、[UI_DESIGN_BRIEF.md](./UI_DESIGN_BRIEF.md)
> 仓库约束：[AGENTS.md](./AGENTS.md)

---

## 0. 执行约定（供实现者遵循）

1. **严格按 M1 → M9 顺序逐阶段推进**，每个里程碑完成后运行 `pnpm check`（ESLint + Prettier + `vue-tsc` + Vitest），全部通过后再进入下一阶段。
2. **先做稳基本框架与核心闭环**：视觉使用高对比度极简默认 Token（通过 `src/styles/tokens.css` 集中管理，便于后续整体换皮），不堆砌过度装饰；首次默认内容保持精简（1 个默认页 `常用` / `Home` + 3 个基础链接 GitHub / Google / Notion + 1 个默认时钟组件）。
3. **禁止手改生成目录**：不得修改 `.wxt/`、`.output/`、`dist-web/`。
4. **验证标准**：每个功能同时覆盖正常路径、空数据、错误输入、保存失败回滚、刷新恢复、键盘操作与深浅主题。

---

## 1. 目标与当前基线

在已完成初始化的 **WXT + Vue 3 + TypeScript + UI SDK** 三端共享脚手架上，实现完整可运行的 **gtab v1.0**（桌面 Chrome/Edge MV3、Firefox MV3、独立 Web 三端）。

### 已就绪基线

- **三端构建**：Chrome MV3（`pnpm build`）、Firefox MV3（`pnpm build:firefox`）、独立 Web（`pnpm build:web`）均已 0 警告打通。
- **平台适配层**：`src/platform/types.ts`、`extension.ts`、`web.ts`、`locks.ts`、`bootMirror.ts`。
- **首屏防闪烁**：`public/theme-init.js`（MV3 CSP 安全的外链同步引导脚本）。
- **质量门禁**：`pnpm check`、`pnpm build:all`、`pnpm size`、`pnpm test:e2e`（Playwright + `@axe-core/playwright`）。

### 总体架构

```mermaid
flowchart TD
  subgraph Entrypoints
    EXT["src/entrypoints/newtab/main.ts (Chrome / Firefox)"]
    WEB["src/web-main.ts (Web)"]
  end

  subgraph UI["UI 层 (src/components + src/styles)"]
    SHELL["App.vue / FatalErrorView / ToastHost / ConfirmDialogHost"]
    BG["DynamicBackground (Canvas 2D + 降级静态)"]
    WIDGETS["WidgetStack (Clock / WorkCountdown)"]
    SEARCH["SearchBar (Autocomplete + Select)"]
    LINKS["QuickLinksGrid + FolderDialog + PageSwitcher + EditToolbar"]
    SETTINGS["SettingsDialog (搜索 / 外观语言 / 数据管理 / 关于)"]
    WELCOME["WelcomeDialog"]
  end

  subgraph State["状态层 (src/stores - Pinia)"]
    S_PREF["usePreferencesStore"]
    S_PAGES["usePagesStore"]
    S_WIDGETS["useWidgetsStore"]
    S_HISTORY["useSearchHistoryStore"]
    S_UI["useUiStore (编辑模式 / Toast / Confirm / 弹窗互斥)"]
  end

  subgraph Domain["纯业务与校验层 (src/domain - 无 DOM / 无框架依赖)"]
    D_SCHEMA["schemas.ts (Valibot v1 校验与容错恢复)"]
    D_URL["url.ts (补全与 http/https 安全过滤)"]
    D_LINKS["quickLinks.ts (排序/建文件夹/自动解散/跨页)"]
    D_WORK["workCountdown.ts (四状态与进度计算)"]
    D_BM["bookmarks.ts (书签树展开/去重/自动分页)"]
    D_BACKUP["backup.ts (导出/校验/恢复摘要)"]
  end

  subgraph Platform["平台层 (src/platform)"]
    P_STORE["storage (wxt/utils/storage | localStorage)"]
    P_LOCK["locks (Web Locks API | 内存队列)"]
    P_BM["bookmarks (wxt/browser 可选权限 | Web 降级)"]
    P_BOOT["bootMirror (同步 localStorage 镜像防闪烁)"]
  end

  EXT --> SHELL
  WEB --> SHELL
  SHELL --> BG & WIDGETS & SEARCH & LINKS & SETTINGS & WELCOME
  UI --> State
  State --> Domain
  State --> Platform
```

---

## 2. 强制工程红线

1. **Firefox 可选权限同步触发**：调用 `platform.bookmarks.requestPermission()`（底层为 `browser.permissions.request({ permissions: ['bookmarks'] })`）时，**必须在用户点击事件处理器的同步调用栈内直接触发，前面不得有任何 `await`**，否则 Firefox 会拒绝授权。
2. **MV3 CSP 零内联脚本**：禁止在 HTML 中写 inline `<script>` 或 `eval`/`new Function`；首屏同步逻辑只放在 `public/theme-init.js`。
3. **不做旧版数据迁移**：从 v1.0 Schema 全新起步，不编写旧版 `gtab_settings` 迁移代码；但 v1.0 存储切片与备份 JSON 必须携带 `schemaVersion: 1`。
4. **拖拽与键盘共用纯函数**：所有链接排序、建文件夹、移入/移出文件夹、跨页移动必须统一调用 `src/domain/quickLinks.ts` 的纯函数，严禁拖拽组件和菜单各写一套逻辑。
5. **多标签页并发写入必须加锁**：所有持久化写入（`preferences`、`pages`、`widgets`、`history`、`meta`）必须通过 `platform.locks.withLock(lockName, ...)` 执行「锁内读最新 → 纯函数计算 → 写入 → 失败回滚」。
6. **文案严格对齐规格**：中文成功/失败/校验/确认/空状态文案必须与 `FUNCTIONAL_SPEC.md` §31 保持一致（含中文引号 `「」` 和标点），并同步补齐等价英文翻译；严禁暴露翻译键名或原始异常堆栈。

---

## 3. 已核实的第三方库精确 API 速查

以下导出均已直接核实本仓库已安装的 `node_modules` 类型定义，可直接按路径导入：

### 3.1 `@ui-sdk/vue@0.1.0-beta.23`（按子路径导入）

| 场景                  | 精确导入路径                                                                        | 已核实导出                                                                                                                                                                                                                                                              |
| --------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 搜索框与历史建议      | `@ui-sdk/vue/autocomplete`                                                          | `Autocomplete`, `AutocompleteInput`, `AutocompleteContent`, `AutocompleteList`, `AutocompleteItem`, `AutocompleteItemText`（内置 `<mark>` 高亮）, `AutocompleteEmpty`, `AutocompleteClear`；支持 `v-model`, `openOnFocus`, `submitOnSelect`, `autoHighlight`, `@submit` |
| 搜索引擎下拉          | `@ui-sdk/vue/select`                                                                | `Select`, `SelectTrigger`, `SelectValue`, `SelectValueIcon`, `SelectContent`, `SelectItem`, `SelectItemText`, `SelectItemIcon`, `SelectItemIndicator`                                                                                                                   |
| 普通弹窗              | `@ui-sdk/vue/dialog`                                                                | `Dialog`, `DialogTrigger`, `DialogBackdrop`, `DialogContent`（支持 `initialFocus`, `finalFocus`）, `DialogTitle`, `DialogDescription`, `DialogClose`（支持异步 `action`）, `createDialogController`                                                                     |
| 高风险二次确认        | `@ui-sdk/vue/alert-dialog`                                                          | `AlertDialog`, `AlertDialogBackdrop`, `AlertDialogContent`, `AlertDialogTitle`, `AlertDialogDescription`, `AlertDialogClose`, `createAlertDialogController`, `createConfirm`                                                                                            |
| 轻提示与撤销提示      | `@ui-sdk/vue/toast`                                                                 | `createToaster`, `toast`, `ToastRegion`, `Toast`, `ToastTitle`, `ToastDescription`, `ToastAction`, `ToastClose`                                                                                                                                                         |
| 更多操作与右键菜单    | `@ui-sdk/vue/menu`                                                                  | `Menu`, `MenuTrigger`, `MenuContextTrigger`（右键 + `Shift+F10`）, `MenuContent`, `MenuItem`（支持 `destructive`, `closeOnSelect`, `@select`）, `MenuSeparator`, `MenuSub`, `MenuSubTrigger`, `MenuSubContent`                                                          |
| 设置分类 / 快捷页面签 | `@ui-sdk/vue/tabs`                                                                  | `Tabs`, `TabsList`, `TabsTab`, `TabsIndicator`, `TabsPanel`                                                                                                                                                                                                             |
| 三态选择器            | `@ui-sdk/vue/segmented-control`                                                     | `SegmentedControl`, `SegmentedControlItem`, `SegmentedControlIndicator`                                                                                                                                                                                                 |
| 其余表单与展示原语    | `@ui-sdk/vue/switch`, `./checkbox`, `./radio`, `./progress`, `./tooltip`, `./field` | 用于时钟秒钟开关、工作日选择、导入模式、倒计时进度条、悬停完整名、表单错误关联                                                                                                                                                                                          |

### 3.2 `@atlaskit/pragmatic-drag-and-drop@4.0.0` + `hitbox@3.0.0`

- `@atlaskit/pragmatic-drag-and-drop/element/adapter`：`draggable`, `dropTargetForElements`, `monitorForElements`
- `@atlaskit/pragmatic-drag-and-drop/combine`：`combine`
- `@atlaskit/pragmatic-drag-and-drop/reorder`：`reorder`
- `@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge`：`attachClosestEdge`, `extractClosestEdge`
- `@atlaskit/pragmatic-drag-and-drop-hitbox/util/get-reorder-destination-index`：`getReorderDestinationIndex`

### 3.3 `@iconify-json/logos` 与 `unplugin-icons`

- **已核实存在的 logos 图标**（`~icons/logos/<name>`）：`google-icon`、`bing`、`duckduckgo`、`github-icon`、`youtube-icon`、`notion-icon`、`figma`、`vercel-icon`、`stackoverflow-icon`、`reddit-icon`、`x`、`npm-icon`、`vue`、`typescript-icon`、`docker-icon`、`gitlab-icon`、`linear-icon`、`slack-icon`、`discord-icon`。
- **注意**：`@iconify-json/logos` **不包含 `baidu`**，百度搜索引擎图标需单独提供轻量内联 SVG 组件（`src/components/icons/BaiduIcon.vue`）；其余未命中品牌映射的站点统一使用「确定性配色 + 名称首字符」回退组件。

---

## 4. 分阶段开发任务（M1 ~ M9）

### M1：核心数据模型、Valibot Schema、安全 URL 与并发持久化层（F-01 / F-26）

#### 存储 Key 规划（分 Key 独立存储，避免清空历史影响其他数据）

| Key           | 内容                                                                | 说明                                 |
| ------------- | ------------------------------------------------------------------- | ------------------------------------ |
| `preferences` | `schemaVersion`, `searchEngine`, `theme`, `locale`, `reducedMotion` | 单项即时保存                         |
| `pages`       | `schemaVersion`, `activePageId`, `pages: QuickPage[]`               | 快捷页面、链接与文件夹               |
| `widgets`     | `schemaVersion`, `widgets: WidgetInstance[]`                        | 轻量组件及其配置                     |
| `history`     | `schemaVersion`, `items: SearchHistoryItem[]`                       | 最多 50 条，独立清空且不进入备份导出 |
| `meta`        | `schemaVersion`, `welcomed: boolean`, `editTipSeen: boolean`        | 一次性引导标记                       |

#### 文件与实现要点

- **[NEW] `src/domain/types.ts`**
  - `SCHEMA_VERSION = 1`
  - `LIMITS = { MAX_PAGES: 12, MAX_PAGE_ITEMS: 48, MAX_FOLDER_LINKS: 24, MAX_HISTORY: 50, MAX_HISTORY_SUGGESTIONS: 8, MAX_LINK_TITLE: 30, MAX_FOLDER_TITLE: 20, MAX_PAGE_TITLE: 12 }`
  - 定义 `SearchEngineId`, `ThemePreference`, `ReducedMotionPreference`, `QuickLinkItem`, `QuickFolderItem`, `QuickPageItem`, `QuickPage`, `ClockWidgetConfig`, `WorkCountdownWidgetConfig`, `WidgetInstance`, `SearchHistoryItem`, `PreferencesData`, `PagesData`, `WidgetsData`, `HistoryData`, `MetaData`。
- **[NEW] `src/domain/url.ts`**
  - `normalizeUrl(input)`：trim；无协议时补 `https://`；显式协议仅允许 `http:` / `https:`，拦截 `javascript:` / `file:` / `data:` / `chrome:` / `about:`；校验合法 host（支持 `localhost`、IP 和带 `.` 域名）。
  - `isSafeHttpUrl(raw)`、`canonicalizeUrlForDedup(url)`（小写 scheme+host，规范末尾 `/`）。
- **[NEW] `src/domain/schemas.ts`**
  - Valibot Schema 校验所有 5 个切片；
  - `parseAndSanitizePages(raw)`：过滤不安全链接并返回 `skippedUnsafeLinks`，去重 ID，保证至少 1 页且 `activePageId` 有效，单项损坏时标记 `corrupted: true` 并保底默认值；
  - `parseAndSanitizePreferences(raw)`：引擎不支持时回退 `'google'` 并标记 `fallbackEngine: true`。
- **[NEW] `src/domain/defaults.ts`**
  - 极简默认数据：1 个页面（`常用` / `Home`）、3 个基础链接（GitHub、Google、Notion）、1 个时钟组件（`showSeconds: true`）、默认偏好（`google`, `system`, `system`, `system`）。
- **[NEW] `src/services/persistence.ts`**
  - `StorageErrorKind = 'quota' | 'disabled' | 'write-failed' | 'read-failed'`（识别 `QuotaExceededError` / `QUOTA_BYTES` / `SecurityError`）。
  - `loadAllSlices(platform)`：并行读取 5 个 Key，检测存储可用性与部分损坏。
  - `mutateSliceWithLock<T>(platform, options)`：锁内读最新 → 纯函数变更 → 写入 → 失败返回错误类型供 Store 回滚。
- **[NEW] 单元测试**：`tests/unit/domain/url.test.ts`、`tests/unit/domain/schemas.test.ts`、`tests/unit/services/persistence.test.ts`。

---

### M2：完整 i18n 文案、全局反馈系统（Toast + Confirm）与外观偏好控制（F-16 / F-17 / F-18 / F-24）

- **[MODIFY] `src/i18n/locales/zh-CN.json` & `src/i18n/locales/en.json`**
  - 完整录入 F-01 ~ F-28 全部文案（对齐 `FUNCTIONAL_SPEC.md` §31 的 S01–S22、E01–E14、V01–V11、弹窗与空状态），中英文 Key 严格对称。
- **[NEW] `src/stores/ui.ts`**
  - 瞬态 UI 状态：`isEditMode`、`hasEditChanges`、`hasOpenForm`、`activeDialog`（弹窗互斥）、`storageDisabled`、`partialCorrupted`。
  - Toast 服务（`@ui-sdk/vue/toast`）：单条替换、底部居中不遮挡控件、不抢键盘焦点；成功 2s，错误 5s 可关闭，删除撤销 5s（连续删除仅保留最新一条）。
  - Confirm 服务（`@ui-sdk/vue/alert-dialog`）：支持二按钮、三按钮（文件夹解散/删除）以及带复选框与辅助按钮的确认（恢复默认）。
- **[NEW] `src/stores/preferences.ts`**
  - 管理 `searchEngine` / `theme` / `locale` / `reducedMotion`；结合 `@vueuse/core` 的 `usePreferredDark` 和 `usePreferredReducedMotion` 计算 `resolvedTheme`、`resolvedLocale`、`isReducedMotion`。
  - 变更即时同步 `document.documentElement`（`data-theme`、`colorScheme`、`data-reduced-motion`、`lang`）、Vue I18n `locale` 与 `platform.runtime.syncBootMirror(...)`，再加锁持久化；失败按 F-16/17/18 反馈。
  - 监听 `platform.storage.watch('preferences', ...)` 跨标签页同步。
- **[NEW] 组件**：`src/components/ToastHost.vue`、`src/components/ConfirmDialogHost.vue`、`src/components/StorageWarningBanner.vue`。
- **[MODIFY] `src/styles/tokens.css` & `src/styles/base.css`**：补全语义化深浅主题 Token（表面、边框、状态色、阴影、z-index、高可见度焦点环，满足 WCAG AA 对比度）。
- **[NEW] 单元测试**：`tests/unit/stores/preferences.test.ts`、`tests/unit/i18n.test.ts`（校验中英文 Key 100% 对齐）。

---

### M3：搜索框、搜索引擎切换与搜索历史（F-02 / F-03 / F-04）

- **[NEW] `src/domain/searchEngines.ts`**：定义 `google`、`bing`、`baidu`、`duckduckgo` 与 `buildSearchUrl(engineId, rawQuery)`。
- **[NEW] `src/components/icons/BaiduIcon.vue`**：百度轻量 SVG 图标。
- **[NEW] `src/stores/searchHistory.ts`**：独立 Key `history` 存储，最多 50 条，去重置顶，支持单条删除（失败恢复）、清空全部（失败保底）、模糊匹配 Top 8（空输入返回最近 8 条）、读取失败降级（不影响搜索）。
- **[NEW] `src/components/SearchBar.vue`**
  - 左侧引擎切换：`@ui-sdk/vue/select`，切换保存默认引擎并保留输入内容与焦点，提示 `已切换到 {搜索引擎名称}`。
  - 搜索与历史建议：`@ui-sdk/vue/autocomplete`（`AutocompleteItemText` 高亮匹配词）：
    - **IME 保护**：检查 `compositionstart/end`、`event.isComposing`、`event.keyCode === 229`，拼音选词回车绝不提交搜索。
    - 方向键选历史回车仅提交一次；空输入/纯空格回车静默不抖动。
    - `Esc` 先关建议列表，列表已关时清空输入。
    - 每条建议悬停/聚焦显示单条删除按钮（点击不触发选中、不丢失焦点）。
    - 打开新标签页默认聚焦（但弹窗关闭返回或欢迎卡展示时不抢焦点）；编辑模式下禁用并显示 `完成编辑后可继续搜索`。
- **[NEW] 单元测试**：`tests/unit/components/SearchBar.test.ts`、`tests/unit/stores/searchHistory.test.ts`。

---

### M4：快捷链接、文件夹、快捷页面与编辑模式（F-05 / F-06 / F-07 / F-08 / F-10 / F-11）

- **[NEW] `src/domain/quickLinks.ts`**（纯函数，无副作用）：
  - 链接：`addLink`、`updateLink`、`deleteLink`（返回完整 `UndoSnapshot`）、`restoreLink`、`reorderPageItems`、`moveLinkToPage`。
  - 文件夹：`mergeLinksIntoFolder`（默认名 `新建文件夹`）、`renameFolder`、`moveLinkIntoFolder`、`reorderFolderLinks`、`moveLinkOutOfFolder`（仅剩 1 条链接时**自动解散**并放回文件夹原位）、`dissolveFolderKeepingLinks`、`deleteFolderWithLinks`。
  - 页面：`addPage`（重名拦截、上限 12）、`renamePage`、`reorderPages`、`deletePage`（至少留 1 页，返回相邻激活页与链接/文件夹统计）。
  - 严格执行长度与数量上限（名称 30/20/12，页内 48 项，文件夹 24 链接，同页 URL 去重、跨页允许重复）。
- **[NEW] `src/domain/siteIcons.ts`**：hostname 映射至已核实 `@iconify-json/logos` 组件，未命中返回确定性配色 + 首字符。
- **[NEW] `src/stores/pages.ts`**：通过 `mutateSliceWithLock('pages', ...)` 原子保存，内置最近一次删除的 5 秒撤销恢复与 `storage.watch` 多标签页同步。
- **[NEW] 组件**：
  - `src/components/EditToolbar.vue`：顶部编辑栏（`添加链接`、`添加页面`、`添加组件`、`完成`），首次进入提示一次，未完成表单拦截退出，保存失败提供 `重试保存`。
  - `src/components/QuickLinksGrid.vue`、`QuickLinkCard.vue`、`QuickFolderCard.vue`：普通态使用原生 `<a>` 支持单击/组合键/中键与无效地址拦截；编辑态防误跳并提供「更多」菜单与右键菜单（`@ui-sdk/vue/menu`，含全套非拖拽移动替代操作）；空页显示 `这个页面还是空的` + `添加链接` / `导入书签`。
  - `src/components/LinkFormDialog.vue`：自动聚焦/选中名称、地址失焦补全协议与就地校验、`Enter` 保存、`Esc` 取消。
  - `src/components/FolderDialog.vue`：居中弹层、就地重命名（新建后自动进入编辑态）、链接网格、异常空文件夹提示 `这个文件夹还是空的` + `解散文件夹`、关闭后焦点回原文件夹。
  - `src/components/PageSwitcher.vue`、`PageFormDialog.vue`、`src/composables/usePageSwipe.ts`：超过 5 页横向滚动且当前项始终可见、末尾 `+` 新建、编辑态排序/改名/删除确认（展示链接与文件夹数量）、滚轮/触控板防抖切页不连跳。
- **[NEW] 单元测试**：`tests/unit/domain/quickLinks.test.ts`、`tests/unit/components/LinkFormDialog.test.ts`。

---

### M5：快捷链接拖拽排序、中央建文件夹与跨页移动（F-09 / F-10 / F-11）

- **双意图落点规则**：
  - 卡片水平外侧 **25%**（左 0–25% / 右 75–100%）→ 排序插入线（`reorder-before` / `reorder-after`）。
  - 卡片水平中央 **50%**（25–75%）→ 若目标为链接，持续悬停 `>= 120ms` 激活合并建文件夹高亮与提示 `松手创建文件夹`（避免快速划过误合并）；若目标为文件夹，激活移入文件夹高亮。
- **跨容器拖拽**：支持文件夹内排序、拖出文件夹回页面（触发自动解散判定）、拖到 `PageSwitcher` 页签实现跨页移动（提示 `已移到「{页面名称}」`）。
- **防误触与取消**：普通模式需超过移动距离阈值；`Esc` 或放至无效区恢复原位；保存失败回滚并提示 `排序保存失败，已恢复原顺序。`。
- **动效边界**：`motion-v` 仅在非拖拽态/松手后做补位过渡，减少动态效果开启时关闭位移动画。
- **[NEW] `src/composables/useQuickLinkDnd.ts`**（及纯函数 `src/domain/dndIntent.ts`）+ 接入 `QuickLinksGrid.vue` / `FolderDialog.vue` / `PageSwitcher.vue`。
- **[NEW] 单元测试**：`tests/unit/domain/dndIntent.test.ts`。

---

### M6：轻量组件系统——时钟、下班倒计时与组件管理（F-13 / F-14 / F-15）

- **[NEW] `src/domain/workCountdown.ts`**：纯函数状态机（`before-work` / `working` / `after-work` / `rest-day`），保证剩余时间恒 `>= 0`、`working` 进度 `0..100%`、临界点无缝切换、配置校验（`endTime > startTime`、至少选 1 个工作日）。
- **[NEW] `src/stores/widgets.ts`**：增、配、排、删与 5 秒撤销；同类组件限 1 个。
- **[NEW] 组件**：
  - `src/components/widgets/WidgetStack.vue`：一列纵向布局，无组件自动收起；编辑态支持拖拽与上移/下移/配置/删除。
  - `src/components/widgets/ClockWidget.vue`：`tabular-nums` 防抖动、可选秒钟（关闭秒钟按分钟边界刷新）、后台切回即时校准、`Intl.DateTimeFormat` 跟随语言实时更新。
  - `src/components/widgets/WorkCountdownWidget.vue`：四状态文案 + `@ui-sdk/vue/progress` 进度条。
  - `src/components/widgets/WidgetAddDialog.vue`、`WidgetConfigDialog.vue`：已添加时按钮禁用并显示提示。
- **[NEW] 单元测试**：`tests/unit/domain/workCountdown.test.ts`、`tests/unit/stores/widgets.test.ts`。

---

### M7：设置面板、浏览器书签导入与动态背景（F-12 / F-19 / F-27）

- **[NEW] `src/domain/bookmarks.ts`**：展开 `BookmarkNode[]`，过滤非 `http/https` 与重复地址，支持 `merge` / `replace`，超出每页 48 项自动生成 `导入 1` / `导入 2`...（总页数不超过 12）。
- **[NEW] `src/components/settings/`**：
  - `SettingsDialog.vue`（`@ui-sdk/vue/dialog` + `@ui-sdk/vue/tabs`，宽屏左导航右内容、窄屏顶部标签，打开前自动退出编辑模式，关闭焦点回设置按钮）。
  - `SearchSettingsTab.vue`、`AppearanceSettingsTab.vue`、`DataSettingsTab.vue`（含书签导入：点击导入按钮时**同步调用** `platform.bookmarks.requestPermission()` 满足 Firefox 约束；替换模式二次确认与失败全量回滚；Web 端展示 `当前环境无法读取浏览器书签。` + `从备份恢复` 入口）。
- **[NEW] `src/components/DynamicBackground.vue` & `src/canvas/ambientBackground.ts`**：
  - 轻量 Canvas 2D 动态背景，适配深浅主题与编辑态降强度；
  - `useDocumentVisibility` 后台暂停、`isReducedMotion` 切静态、初始化异常或连续掉帧自动降级静态且不弹窗。
- **[NEW] 单元测试**：`tests/unit/domain/bookmarks.test.ts`。

---

### M8：P1 闭环——配置导出/恢复、恢复默认、首次欢迎卡与关于页（F-20 / F-21 / F-22 / F-23 / F-28）

- **[NEW] `src/domain/backup.ts`**：
  - 导出 `gtab-backup-YYYY-MM-DD.json`（含 `schemaVersion`, `exportedAt`, `appVersion`, `preferences`, `pages`, `widgets`，**严格不含搜索历史**）。
  - 恢复校验：区分非 JSON、字段不完整、更新版本（拒绝）、超限、危险协议过滤，返回精确恢复摘要 `{ pageCount, linkCount, folderCount, widgetCount, skippedUnsafeLinks }`。
- **[MODIFY] `src/components/settings/DataSettingsTab.vue`**：接入导出备份、选择文件校验与预览确认恢复（锁内全切片覆盖，失败完整回滚，成功免刷新生效）、恢复默认设置（含默认不选的「同时清空搜索历史」与「先导出备份」入口）。
- **[NEW] `src/components/WelcomeDialog.vue`**：`meta.welcomed === false` 时展示轻量欢迎卡（`导入浏览器书签` / `添加第一个链接` / `先看看` + 隐私说明），关闭后不再自动出现。
- **[NEW] `src/components/settings/AboutSettingsTab.vue`**：版本号（来自 `platform.runtime.version`）、隐私与书签权限说明、「复制版本信息」（仅复制版本号/浏览器/系统，失败降级展示可选文本）、可选外部链接（未配置不展示）。
- **[NEW] 单元测试**：`tests/unit/domain/backup.test.ts`。

---

### M9：全局快捷键、错误边界、首页总装与全量 E2E / 无障碍验收（F-01 / F-24 / F-25）

- **[NEW] `src/composables/useGlobalShortcuts.ts`**：处理 `E`（编辑模式）、`Cmd/Ctrl + ,` / `,`（设置）、`PageUp` / `PageDown`（切页）、`Esc`（退出编辑），输入态或有活动弹窗时自动忽略。
- **[NEW] `src/components/QuickActionsBar.vue`**：右下角精简 3 按钮（主题快切、编辑、设置），全部提供可读 `aria-label` 与 Tooltip。
- **[NEW] `src/components/FatalErrorView.vue`**：不可恢复错误降级页（`gtab 暂时无法加载，请刷新页面重试。` + `刷新页面`）。
- **[MODIFY] `src/App.vue`**：总装全部区域与全局弹窗宿主，并接入 `onErrorCaptured` 边界。
- **[MODIFY] `.size-limit.json`**：按首屏真实产物更新并锁定预算（非首屏重弹窗按需懒加载）。
- **[NEW] E2E 测试**：
  - `tests/e2e/core-flows.spec.ts`：搜索自动聚焦、IME 组合期回车不误提交、切换引擎、历史管理、编辑模式增删改撤销、建页/建文件夹、倒计时配置、备份导出恢复闭环。
  - `tests/e2e/multi-tab.spec.ts`：双标签页并发修改快捷页不互相覆盖。
  - `tests/e2e/a11y.spec.ts`：浅色/深色首页、编辑模式、文件夹弹层、设置各分类 `@axe-core/playwright` 0 违规 + 纯键盘全链路验证。

---

## 5. 验证与验收命令

### 自动化验证

```bash
# 1. Lint + Prettier + vue-tsc + Vitest
pnpm check

# 2. Chrome MV3 / Firefox MV3 / Web 三端构建
pnpm build:all

# 3. 首屏体积预算校验
pnpm size

# 4. E2E 与无障碍测试（首次需先执行 pnpm exec playwright install chromium）
pnpm test:e2e

# 5. 扩展发布包生成
pnpm zip && pnpm zip:firefox
```

### 三端手工验收要点

1. **Chrome（`.output/chrome-mv3`）**：断网打开正常、深色模式刷新无白屏闪烁、书签可选权限申请/拒绝重授/合并与替换导入正常。
2. **Firefox（`.output/firefox-mv3/manifest.json`）**：新标签页正常替换、点击「导入浏览器书签」能稳定弹出权限框（未被手势策略拦截）。
3. **Web（`pnpm dev:web` / `dist-web/`）**：书签导入优雅降级至「从备份恢复」，双标签页打开实时同步。
4. **中文输入法与窄窗**：拼音选词按 `Enter` 不误跳；`900×640` 窗口下设置面板与确认按钮可完整滚动访问。
