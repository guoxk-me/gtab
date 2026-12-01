# gtab 操作便捷度与交互效率优化计划（UX & Ergonomics Polish）

> 状态：已确认（定稿，供 GPT 逐阶段实现）
> 关联文档：[AGENTS.md](./AGENTS.md) · [PRODUCT.md](./PRODUCT.md) · [FUNCTIONAL_SPEC.md](./FUNCTIONAL_SPEC.md) · [UI_REDESIGN_PLAN.md](./UI_REDESIGN_PLAN.md) · [MOTION_INTERACTION_PLAN.md](./MOTION_INTERACTION_PLAN.md)
> 已定稿核心决策：
>
> 1. **搜索框顺手检索本地快捷链接**：启用。输入关键词时在建议浮层顶部展示跨页匹配的已保存站点（含直接访问显式 URL），点击直达，不影响键盘 `↓` 选历史，平时 0 视觉占位。
> 2. **快捷新增链接入口（方案 A · 首页极静）**：阅读态首页保持极简不新增常驻图标；通过全局快捷键 `N`、**编辑态网格末尾 `+ 添加链接` 虚线磁贴**、以及**文件夹弹层内 `+ 添加链接`**直达。
> 3. **全局效率快捷键与速查卡**：全部采用（`/` 或 `Ctrl/Cmd+K` 聚焦搜索、`1–9` 切页、`[`/`]` 翻页、`T` 切主题、`N` 加链接，编辑态聚焦/选中磁贴支持 `←/→` 调序、`Enter`/双击编辑、`Delete` 删除可撤销），并在「设置 → 关于」底部展示精简快捷键速查卡。

---

## 0. 执行约束（实现前必读）

1. **零业务回归**：不破坏数据模型 schema（保持 `schemaVersion: 1`）、Web Locks 跨标签页并发安全、Firefox 书签同步授权、IME 组合态防误提交、离线运行与本地优先隐私边界。
2. **严守 150 kB 首屏 Brotli 预算（`pnpm size` 必须通过）**：
   - 当前基准：Chrome / Firefox `142.71 kB`、Web `139.50 kB`（余量约 `7.2 kB`）。
   - **禁止引入任何新 npm 依赖**。优先复用已引入的 Lucide 图标（`X`、`Plus`、`Pencil`、`CornerDownLeft` / `ExternalLink` 等），新增快捷键速查卡位于异步加载的 `AboutSettings.vue` 中，不占首屏体积；首屏净增量控制在 `< 1.0 kB brotlied`。
3. **无障碍与现有 E2E 零冲突**：
   - `SearchBar.vue` 中本地快捷链接直达区与直接访问网址条必须放在 `<AutocompleteList>`（`role="listbox"`）**外部上方**，确保 `listbox` 子节点仍全是 `[role="option"]`（0 axe 违规），且 `preferences.spec.ts` 的 `ArrowDown` + `Enter` 仍精准选中第 1 条搜索历史；
   - `LibraryForm.vue` 智能补全名称**仅在名称当前为空**时生效（或将 `http(s)://` 误贴进名称框且网址框为空时分流），不影响 `core-flows.spec.ts` 先填名称再填网址的流程；
   - `QuickLibrary.vue` 「移动至」弹窗按小节分组时保留原有按钮可见文本（如页面名 `Home`、`Create folder · ...`、`Move to · ...`），兼容 `interaction.spec.ts`；
   - 中英文语言包 `src/i18n/locales/zh-CN.json` 与 `src/i18n/locales/en.json` 必须保持键名 100% 一致（满足 `tests/unit/i18n.test.ts`）。
4. **验证门禁**：全部改动完成后必须依次通过 `pnpm check`、`pnpm build:all`、`pnpm size`、`pnpm test:e2e`，并更新 `pnpm zip` 与 `pnpm zip:firefox`。

---

## 1. 分阶段改造明细（Phase 1 ~ Phase 5）

---

### Phase 1：领域纯函数扩展（搜索前缀、网址智能命名、文件夹直存链接）

#### [MODIFY] `src/domain/search.ts`

- 新增搜索引擎前缀快捷识别纯函数 `matchEnginePrefix(input: string): Engine | null`：
  - 仅在输入**完整匹配**以下前缀 + 单个半角空格时返回目标引擎（大小写不敏感）：
    - `g ` → `'google'`
    - `b ` → `'bing'`
    - `bd ` → `'baidu'`
    - `d ` → `'duckduckgo'`
  - 其余任意输入（如 `go `、`github `、`prior `）一律返回 `null`，绝不误触发。
- 新增跨页本地链接匹配纯函数 `matchLibraryLinks(library: Slices['pages'], query: string, limit = 4)`：
  - 返回 `Array<{ link: Link; pageId: string; pageName: string }>`；
  - 遍历全部 `library.pages`（含顶层链接与文件夹内链接，可复用 `pageLinks(page)`），按以下优先级排序并截断前 `limit` 条：
    1. 名称前缀匹配 > 主机名（去 `www.`）前缀匹配 > 名称/主机名包含匹配；
    2. 同优先级下当前激活页（`page.id === library.activePageId`）优先于其他页。
  - `query.trim()` 为空时直接返回空数组。

#### [MODIFY] `src/domain/url.ts`

- 新增纯函数 `suggestSiteName(rawUrl: string): string`：
  - 调用 `websiteAddress(rawUrl)` 校验，非法返回 `''`；
  - 提取 `hostname.replace(/^www\./, '').toLowerCase()`：
    - 常见高频品牌小映射表（精简 10~15 项，如 `github.com → GitHub`、`youtube.com → YouTube`、`bilibili.com → Bilibili`、`notion.so / notion.com → Notion`、`figma.com → Figma`、`stackoverflow.com → Stack Overflow`、`npmjs.com → npm`、`chatgpt.com → ChatGPT`、`claude.ai → Claude`、`x.com / twitter.com → X`、`zhihu.com → 知乎`、`juejin.cn → 掘金`）；
    - 未命中时取主标签（如 `docs.vitejs.dev` → 若第一段为 `docs`/`app`/`mail`/`m` 且有多段则取主域 `Vitejs`，否则取去顶级后缀的主名），首字母大写并截断至 `limits.title`（30 字符）；`localhost` 返回 `Localhost`。

#### [MODIFY] `src/domain/library.ts`

- 扩展 `saveLink` 签名支持直接向指定文件夹新增链接：
  ```ts
  export function saveLink(
    page: QuickPage,
    name: string,
    address: string,
    id?: string,
    folderId?: string,
  );
  ```
  - 保持现有编辑（`id` 存在）与顶层新增（`folderId` 未传）行为 100% 不变；
  - 当 `!id && folderId` 时：
    - 通过 `findEntry(page, folderId)` 找到目标文件夹，若不存在或 `entry.kind !== 'folder'` 抛出 `issue('missing')`；
    - 校验 `if (entry.links.length >= limits.folder) issue('folderLimit')`；
    - 向 `entry.links` 追加新链接（同页去重已由 `pageLinks(page)` 统一覆盖）。

---

### Phase 2：搜索框极致顺手化（[SearchBar.vue](file:///f:/I/my-item/gtab/src/components/SearchBar.vue)）

1. **一键清空按钮（`×`）**：
   - 当 `query.length > 0 && !feedback.editing` 时，在 `.submit` 按钮左侧渲染一枚轻量圆形按钮 `.icon-btn.clear-btn`（`type="button"`、`:aria-label="t('ui.clearInput')"`、`@mousedown.prevent`、`@click="clearQuery"`）；
   - `clearQuery()` 清空 `query`，重新 `focus()`；配合极短淡入微缩过渡（`140ms var(--gtab-ease)`），无内容时不占布局。
2. **`Ctrl/Cmd + Enter` 与修饰键点击提交在新标签页打开**：
   - `search(term: string, options?: { newTab?: boolean })`：
     - 普通提交保持 `window.location.assign(targetUrl)`；
     - `options?.newTab` 为 `true`（`event.ctrlKey || event.metaKey`）时，记录搜索历史后执行 `window.open(targetUrl, '_blank', 'noopener,noreferrer')`，保留当前 gtab 页签不跳走；
   - 在 `submit(details)` 与 `.submit` 的 `@click="(event) => search(query, { newTab: event.ctrlKey || event.metaKey })"` 中同步传递修饰键状态。
3. **输入前缀瞬切引擎 + 引擎触发器滚轮轻切**：
   - 监听 `query`（或在 `input` 回调中，且仅 `!composing.value && !feedback.editing` 时）：调用 `matchEnginePrefix(query.value)`，命中后立刻清空 `query.value = ''` 并调用 `switchEngine(matched)`（保持输入框焦点不丢失）；
   - 在引擎触发器 `SelectTrigger` 上监听 `@wheel.prevent`（防抖 `220ms`，仅非编辑态）：滚轮上下可直接循环切换 4 个引擎，鼠标点开下拉依然完整可用。
4. **下拉顶部跨页本地快捷链接直达 + 显式 URL 直接访问**：
   - 计算属性：
     - `matchedLinks = computed(() => matchLibraryLinks(store.workspace.pages, query.value, 4))`；
     - `directUrl = computed(() => (/^https?:\/\//i.test(query.value.trim()) ? websiteAddress(query.value) : null))`；
   - 位置与无障碍隔离（**关键**）：
     - 在 `.suggestions` 内部、`.suggestion-grid`（`<AutocompleteList>`）**上方**新增 `<div v-if="directUrl || matchedLinks.length" class="quick-jumps">`；
     - 若有 `directUrl`：渲染一条原生 `<a :href="directUrl" class="jump-chip direct-jump">`（图标 + `t('ui.visitUrl')` + 去协议后的精简域名），支持原生点击/中键/`Ctrl+Click`；
     - 若有 `matchedLinks.length`：渲染一行紧凑换行的原生 `<a v-for="hit in matchedLinks" :key="hit.link.id" :href="hit.link.url" class="jump-chip">`，内含 `<WebsiteIcon :link="hit.link" size="sm" />`、`<span>{{ hit.link.name }}</span>`，若 `hit.pageId !== store.workspace.pages.activePageId` 则附一枚柔和页名微标 `<small>{{ hit.pageName }}</small>`；
     - 若同时存在 `.quick-jumps` 与 `suggestions.length`，中间以一条极淡 `1px solid var(--gtab-border)` 分隔；
     - 仅当 `!suggestions.length && !matchedLinks.length && !directUrl` 时才显示 `noMatches` / `noHistory` 提示，避免已匹配到本地链接却提示“没有匹配的搜索记录”。

---

### Phase 3：链接、文件夹、表单与拖拽的零摩擦提效

#### [MODIFY] `src/components/LibraryForm.vue`

1. **支持直存文件夹**：
   - `LibraryDraft` 增加可选 `folderId?: string`；
   - `save()` 中将 `props.draft.folderId` 传给 `saveLink(page, name.value, address.value, id, folderId)`。
2. **智能网址粘贴与自动填名**：
   - 给网址 `<input>` 绑定 `ref="addressField"`，URL 为空或校验失败时自动 `addressField.value?.focus()`；
   - 在 `checkAddress()`（以及网址 `@paste` / `@input`）中：当 `address` 是有效网址且 `!name.value.trim()` 时，自动将 `suggestSiteName(url)` 填入 `name.value`（**绝不覆盖用户已输入的名称**）；
   - **防误贴分流**：监听名称输入框的 `@paste`（或在名称变更检查中），若用户粘贴整段以 `http://` 或 `https://` 开头的文本、且当前 `draft.kind === 'link'` 且 `!address.value.trim()`，拦截并自动将 URL 填入 `address.value`，同时把 `suggestSiteName(pasted)` 填入 `name.value`，体验一步到位。

#### [MODIFY] `src/components/LinkTiles.vue` & `src/components/QuickLibrary.vue`

1. **编辑态磁贴交互盘活（双击编辑 + 选中态键盘快操作 + 末尾 `+` 磁贴）**：
   - `LinkTiles.vue`：
     - 编辑态下双击链接磁贴（`@dblclick="editing && entry.kind === 'link' && emit('action', 'edit', entry)"`）直接打开编辑弹窗；
     - 编辑态下在磁贴 `<li>` 上监听键盘操作（仅当 `editing` 为真且事件源位于磁贴按钮上、未打开菜单时）：
       - `ArrowLeft` → `emit('action', 'up', entry)`（前移，并保持焦点跟随）；
       - `ArrowRight` → `emit('action', 'down', entry)`（后移，并保持焦点跟随）；
       - `Delete` / `Backspace` → `emit('action', 'remove', entry)`（删除并弹出可撤销 Toast）；
       - `Enter`（仅针对**已选中**的链接磁贴 `selectedId === entry.id`）→ `emit('action', 'edit', entry)`（避免第一次点选即误弹窗，二次确认或双击立即进入编辑）。
     - **方案 A · 编辑态网格末尾 `+ 添加链接` 磁贴**：
       - 在 `LinkTiles.vue` 增加可选 prop `canAdd?: boolean` 与事件 `add: []`；
       - 仅当 `editing && canAdd`（阅读态不显示，严守首页极静原则）时，在 `<ul>` 末尾追加一枚等尺寸虚线磨砂按钮磁贴（`<Plus aria-hidden="true" />` + `t('ui.addLink')`），点击触发 `emit('add')`。
   - `QuickLibrary.vue`：
     - 退出编辑态或切换页面时清空 `selectedId.value = ''`；
     - 顶层 `<LinkTiles>` 传入 `:can-add="page.items.length < limits.entries"` 与 `@add="newLink()"`；
     - 暴露 `switchPageByIndex(index: number)` 给 `HomePage.vue` 供 `1–9` 快捷键使用。
2. **文件夹弹层一站式管理（[QuickLibrary.vue](file:///f:/I/my-item/gtab/src/components/QuickLibrary.vue)）**：
   - 新增 `newLinkInFolder(targetFolderId: string)`：`draft.value = { kind: 'link', pageId: page.value.id, folderId: targetFolderId }`；
   - 新增 `renameCurrentFolder(targetFolder)`：复用 `action('edit', targetFolder)`；
   - 在文件夹 `TaskDialog` 内：
     - `<LinkTiles>` 支持编辑态末尾 `+` 磁贴（`:can-add="folder.links.length < limits.folder"`，`@add="newLinkInFolder(folder.id)"`）；
     - 底部操作行（`.folder-actions`）提供：
       - `+ 添加链接`（`.btn-primary`，`folder.links.length < limits.folder` 时可用，**阅读态和编辑态均可直达**，彻底解决“往文件夹加链接必须先关弹窗再拖入”的痛点！）；
       - `重命名`（`.btn-secondary`，编辑态或随时快捷改文件夹名）；
       - `解散文件夹`（`.btn-secondary`，保持原有条件与功能）。
   - 因为文件夹弹层条件是 `v-if="folder && !draft && !moving"`，`LibraryForm` 关闭（`draft = undefined`）后文件夹弹层会自动回到视野并展示最新内容。
3. **编辑态双击页签快速重命名 & 「移动至」弹窗清晰分组**：
   - 页签 `<button>` 在 `feedback.editing` 时支持 `@dblclick="renamePageById(p.id)"` 直接重命名对应页面；
   - 「移动至」弹窗（`v-if="moving"`）拆分为两个语义小节（仅在有可选项时显示小节标题）：
     - `<h3>{{ t('ui.moveToPage') }}</h3>`：列出其他可移入页面按钮（按钮文本仍为 `{{ p.name }}`，兼容 E2E）；
     - `<h3>{{ t('ui.moveToFolder') }}</h3>`：列出同页可合并的链接/文件夹按钮（按钮文本仍为 `{{ t(target.kind === 'link' ? 'ui.group' : 'ui.move') }} · {{ target.name }}`）。

#### [MODIFY] `src/composables/use-library-drag.ts` & `src/styles/base.css` & `src/components/QuickLibrary.vue`

1. **拖拽悬停页签/跨页接收带可见高亮**：
   - 在 `use-library-drag.ts` 的 `getData` 中处理 `!current.entryId`（页面页签与文件夹跨页接收带）：
     - 若目标元素具备 `data-page-tab` 或位于 `.folder-drops` 中，且（`source.data.page !== current.pageId` 或 `source.data.nested === true`），设置 `element.dataset.dropIntent = 'page'`；
     - 在 `draggable` 的 `getInitialData` 中补充 `nested: Boolean(bindings.get(element)?.nested)`；
     - `onDragLeave` / `onDrop` 继续由 `reset()` 清理 `data-drop-intent`。
   - 样式反馈：
     - `:root[data-dragging='true'] [data-page-tab]` 叠加极淡虚线边框提示可放置；
     - `[data-page-tab][data-drop-intent='page']` 与 `.folder-drops span[data-drop-intent='page']` 呈紫罗兰实线光环 + 柔紫底色 + 轻微放大（`scale(1.05)`，`reduced-motion` 下仅改颜色不缩放）。
2. **修复垂直可滚页面上的滚轮误翻页（`QuickLibrary.vue`）**：
   - 在 `swipe(event: WheelEvent)` 中：若页面存在纵向溢出（`document.documentElement.scrollHeight > window.innerHeight + 4`），且本次滚轮为纵向主导（`Math.abs(event.deltaY) >= Math.abs(event.deltaX)` 且未按 `event.shiftKey`），直接 `return` 放行原生页面滚动；横向触控板滑动、`Shift + 滚轮` 或无垂直溢出时仍正常翻页。

---

### Phase 4：全局效率快捷键、小组件直配与弹窗一致性

#### [MODIFY] `src/components/HomePage.vue`

1. **搜索框聚焦暴露**：
   - 扩展 `SearchBar.vue` 的 `focus(selectAll = false)`：当 `selectAll` 为 `true` 时在 `focus()` 后调用 `input.select()`，方便用户按 `/` 或 `Ctrl/Cmd+K` 后直接覆写新词。
2. **全局效率快捷键升级**：
   - **`Ctrl/Cmd + K`**：即使焦点在搜索框内也可随时唤醒并全选搜索框（仅在无弹窗/菜单打开且非编辑态时拦截 `preventDefault()`）；
   - 在现有守卫（`store.ready && !isComposing && !hasDialog && !editingInput`）之后新增：
     - `/`（无修饰键、非编辑态）：聚焦并全选搜索框；
     - `1`–`9`（无修饰键）：调用 `library.value?.switchPageByIndex(Number(event.key) - 1)` 直切第 1~9 页；
     - `[` / `]`（无修饰键）：调用 `library.value?.switchPage(-1 / 1)` 切上/下一页；
     - `t`（无修饰键）：调用 `cycleTheme()` 一键三态切主题；
     - `n`（无修饰键）：调用 `library.value?.newLink()` 快速打开「添加链接」表单。
   - 保留原有 `e`（编辑）、`,` / `Ctrl/Cmd+,`（设置）、`PageUp`/`PageDown`（翻页）、`Escape`（退出编辑）。

#### [MODIFY] `src/components/AboutSettings.vue`

- 在隐私说明卡下方新增一张精致紧凑的「键盘快捷键」卡片（`.section-card.shortcuts-card`）：
  - 以两列网格展示核心快捷键与 `<kbd>` 磨砂键帽：
    - `/` · `Ctrl/Cmd+K`：聚焦搜索
    - `Ctrl/Cmd+Enter`：新标签页搜索
    - `1–9` · `[` `]`：切换快捷页面
    - `N`：添加链接
    - `T`：切换主题
    - `E`：进入/退出编辑
    - `,`：打开设置
    - `Esc`：退出编辑 / 关闭弹窗
  - 平时完全隐藏在设置关于页中，首页保持 0 视觉噪音。

#### [MODIFY] `src/components/WidgetStack.vue` & `src/components/WidgetDialog.vue`

1. **编辑态点击组件主体直进配置（`WidgetStack.vue`）**：
   - 在 `feedback.editing` 状态下，组件展示区包裹层绑定点击直接 `configure(widget)`，并给 `article[draggable='true']` 悬停柔和边框高亮，操作更顺手（仍保留下方「配置 · xxx」按钮与键盘可达性）。
2. **下班倒计时快捷预设 & 补齐取消按钮（`WidgetDialog.vue`）**：
   - 时间输入下方新增 3 枚紧凑班次预设胶囊（`09:00–18:00`、`09:30–18:30`、`10:00–19:00`），点击一键填入 `start`/`end`；
   - 工作日标题右侧增加 2 枚极轻快捷按钮：`工作日`（`[1,2,3,4,5]`）与 `全周`（`[1,2,3,4,5,6,0]`）；
   - 底部 `.dialog-actions` 补齐 `<button type="button" class="btn btn-ghost" :disabled="busy" @click="emit('close')">{{ t('ui.cancel') }}</button>`，与 `LibraryForm.vue` 保持完全一致。

#### [MODIFY] `src/i18n/locales/zh-CN.json` & `src/i18n/locales/en.json`

同步新增以下键值（双语严格对称）：

- `ui.clearInput`：`清空输入` / `Clear search`
- `ui.quickJump`：`快捷直达` / `Quick jump`
- `ui.visitUrl`：`访问网址` / `Open URL`
- `ui.moveToPage`：`移动到页面` / `Move to page`
- `ui.moveToFolder`：`移入或创建文件夹` / `Move into or create folder`
- `ui.weekdays`：`工作日` / `Weekdays`
- `ui.everyday`：`全周` / `Every day`
- `ui.shortcutsTitle`：`键盘快捷键` / `Keyboard shortcuts`
- `ui.shortcutSearch`：`聚焦搜索框` / `Focus search`
- `ui.shortcutNewTab`：`新标签页搜索` / `Search in new tab`
- `ui.shortcutPages`：`切换快捷页面` / `Switch pages`
- `ui.shortcutAddLink`：`添加快捷链接` / `Add quick link`
- `ui.shortcutTheme`：`切换主题` / `Switch theme`
- `ui.shortcutEdit`：`进入或退出编辑` / `Toggle edit mode`
- `ui.shortcutSettings`：`打开设置` / `Open settings`

---

### Phase 5：单元测试、E2E 覆盖与全量验证

#### [NEW / MODIFY] 单元测试

- `tests/unit/search.test.ts`：
  - 覆盖 `matchEnginePrefix`（`g ` / `b ` / `bd ` / `d ` 大小写命中，以及 `go ` / `github ` 不误触发）；
  - 覆盖 `matchLibraryLinks`（跨页与文件夹内检索、前缀优先、当前页优先、空词返回空）。
- `tests/unit/library.test.ts`：
  - 覆盖 `suggestSiteName`（常见品牌名、多级域名、`localhost`、非法地址返回空）；
  - 覆盖 `saveLink(..., folderId)` 直接向文件夹添加链接、同页去重及达到 `limits.folder` 抛 `folderLimit`。

#### [MODIFY] 端到端测试（`tests/e2e/preferences.spec.ts` / `tests/e2e/interaction.spec.ts`）

- 搜索增强验证：
  - 输入关键词后显示本地匹配快捷链接直达项、不干扰 `ArrowDown + Enter` 提交搜索历史；
  - 点击清空 `×` 按钮清空并保持输入框聚焦；
  - 输入 `b ` 自动切换到 Bing 并清空输入。
- 便捷新增与整理验证：
  - 快捷键 `n` 直接弹出「添加链接」表单，粘贴 URL 自动补全建议名称；
  - 打开文件夹后点击「添加链接」直接将新网站写入该文件夹；
  - 快捷键 `t` 切换主题、`1`/`2` 切换页面、`/` 聚焦搜索框；
  - 拖拽链接悬停在另一页签上时该页签出现 `data-drop-intent="page"` 高亮属性。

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

### 手工交互体感复核清单

1. **搜索与直达**：输入 `not` 能直接在下拉顶部看到 `Notion` 点击即开；输入 `bd ` 立刻切到百度；点 `×` 瞬间清空；按 `Ctrl/Cmd+Enter` 在新标签页打开搜索。
2. **添加与整理零阻力**：按 `N` 直接开表单，贴 `https://figma.com` 自动填出 `Figma`；打开文件夹可直接添加新链接或改名；编辑态双击链接直进编辑、选中后 `←/→` 流畅调序、`Delete` 秒删可撤销；拖拽链接经过其他页签时页签亮起紫罗兰光环。
3. **首页安静感与细节**：阅读态网格无多余加号按钮；长页面纵向滚动不误翻页；下班倒计时弹窗有常用班次预设和「取消」按钮；「设置 → 关于」底部可查全部快捷键；开启「减少动态效果」时一切过渡平稳关闭。
