# lemon cha 优化交接文档

## 2026-12-05 进度（0.2.10）

- 已完成会话中确认的 **01–08**。包括多窗口合并、Ollama 与流式统计修复、`Esc`、JSON 备份脱敏及入口、模型连接检查和持久错误反馈。
- 已完成会话中确认的 **09–19**。包括共享构建逻辑、旧代理收紧、原生模块和样式拆分、流式 Markdown、局部刷新、搜索与上下文优化、键盘操作、行内重命名、应用内确认、窄屏与思考展示、Markdown 语法及 CSS 校验。
- 下文保留最初基于 **0.2.8** 的审查和路线图。原路线图中提到的页面上下文、历史消息编辑、草稿记忆、多自定义端点仍待确认。当前发布准备状态和验证结果见 [HANDOFF.md](HANDOFF.md)。

> [!NOTE]
> 以下为最初对 0.2.8 源码的只读审查，涵盖架构、潜在缺陷、性能、安全隐私、产品功能和交互，以及当时拟定的执行路线图。

---

## 1. 项目现状概览

- **项目定位与审查版本**：`lemon cha`（`v0.2.8`）是支持 Chrome 与 Firefox 的 Manifest V3 轻量级 AI 对话与翻译工作台扩展。
- **技术栈与构建方式**：无前端打包器（No-bundler）的原生 HTML / CSS / Vanilla JS；通过 [scripts/validate.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/scripts/validate.js) 与 [scripts/build-extension.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/scripts/build-extension.js) 完成语法检查、Manifest 转换与打包（`npm run check`）。
- **核心架构**：
  - **界面承载**：独立标签页工作台与 Chrome Side Panel 共用 [chat.html](https://github.com/Greatub/lemon-cha/blob/v0.2.8/chat.html)、[styles.css](https://github.com/Greatub/lemon-cha/blob/v0.2.8/styles.css) 与 [popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js)，通过 [src/workspace-storage.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/src/workspace-storage.js) 进行跨视图三方合并与 `navigator.locks` 并发写入控制。
  - **后台与模型通信**：[background.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/background.js) 负责标签页/侧边栏管理、OpenAI Chat Completions 兼容接口与本地 Ollama `/api/chat` 流式请求、动态权限校验及 `declarativeNetRequest` 本地 Origin 改写；[src/model-parameters.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/src/model-parameters.js) 封装各厂商参数兼容、思维链开关、上下文轮数与字节预算裁剪。
  - **UI 能力**：内置 8 种界面语言、多配色与字体大小、Prompt 预设、独立翻译模式、文件夹/搜索、Markdown 渲染与流式生成指标统计。

---

## 2. 技术、架构与代码质量优化建议

### 2.1 架构拆分与可维护性 `[P1]`

1. **拆分巨型单文件 [popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js)（5966 行）与 [styles.css](https://github.com/Greatub/lemon-cha/blob/v0.2.8/styles.css)（2969 行）**
   - **现状**：`popup.js` 混杂了 8 语言 i18n 词典、内置 Prompt 模板、存储同步、Markdown 解析、自定义 Select 组件、设置表单、会话管理与流式渲染；`styles.css` 将所有主题变量、布局与组件样式写在单文件中。
   - **建议**：在保持“无前端打包器”的前提下，采用浏览器原生 ES Modules（`<script type="module">`）按职责拆分为：
     - `src/i18n/`（各语言词典与 `t()` 工具）
     - `src/presets/`（内置模型预设与 Prompt 预设）
     - `src/markdown.js`（Markdown 块/行内渲染与代码块组件）
     - `src/components/CustomSelect.js`（自定义下拉选择器）
     - `src/settings.js`、`src/conversations.js`、`src/streaming.js`
     - CSS 按 `tokens.css` / `layout.css` / `components.css` / `settings.css` 拆分（或保持由入口 CSS `@import`）。

### 2.2 重复代码与 DOM 残留清理 `[P0 / P1]`

1. **合并构建与校验脚本中的重复逻辑**
   - [scripts/validate.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/scripts/validate.js#L66-L111) 与 [scripts/build-extension.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/scripts/build-extension.js#L42-L86) 重复实现了 `parseTarget` 和 Firefox `createManifest` 逻辑。建议抽取共用模块（如 `scripts/manifest-utils.js`），消除校验与构建行为漂移风险。
2. **前后台工具函数去重**
   - `estimateTokens` 在 [background.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/background.js#L815-L821) 与 [popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L4806-L4812) 重复定义；语言映射 `languageName`（[background.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/background.js#L858-L870)）与 `NATIVE_LANGUAGE_NAMES`（[popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L347-L356)）重复；`clamp` 函数在两处均有声明但基本已被 `ModelParameters.number` 替代。建议收口至共享模块中。
3. **核对并处理 `popup.js` 绑定但 `chat.html` 缺失的 UI 元素**
   - [popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L2110-L2122) 查询并绑定了 `#testOllama`、`#clearHistory`、`#exportChats`、`#exportMarkdown`、`#importChats`、`#importFile`，且多处引用了 `els.healthStatus`（[L2811](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L2811)、[L3061-L3078](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L3061-L3078)），但 [chat.html](https://github.com/Greatub/lemon-cha/blob/v0.2.8/chat.html) 中当前并无这些节点，导致 [README.md](https://github.com/Greatub/lemon-cha/blob/v0.2.8/README.md#L94-L95) 描述的 JSON 导入/导出、连接检查、测试 Ollama 按钮在界面上不可达。需确认产品意图：补全界面入口，或清理死代码并同步更新文档。

### 2.3 潜在 Bug 与正确性修复 `[P0]`

| 优先级 | 位置 | 问题描述 | 修复建议 |
| :--- | :--- | :--- | :--- |
| **P0** | [src/workspace-storage.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/src/workspace-storage.js#L102-L104) | `storage.set(updates)` 后调用的是 `accept(snapshot)` 而非合并后落盘的数据（`{ ...snapshot, ...updates }`），当合入其他窗口的新增记录时会导致 `baseline` 陈旧；且 `mergeSettings`（[L25-L27](https://github.com/Greatub/lemon-cha/blob/v0.2.8/src/workspace-storage.js#L25-L27)）对 `modelConfigs` 仅做浅层合并，不同窗口修改同一预设下不同字段会相互覆盖。 | 将 `accept` 参数更新为合并后的最终状态，并对 `modelConfigs` 内各预设条目执行字段级 `mergeFields`。 |
| **P0** | [background.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/background.js#L724-L768) | `getLocalOllamaOrigin` 将 `localhost` 替换为 `127.0.0.1` 后生成 `regexFilter`（`^http://127.0.0.1:11434/.*`），若实际请求 URL 仍使用 `http://localhost:...`，则 `declarativeNetRequest` 规则无法匹配，仍可能触发 403。 | 在发起 Ollama 请求前统一将 `localhost` 归一化为 `127.0.0.1`，或让 `regexFilter` 同时匹配 `localhost` 与 `127.0.0.1`。 |
| **P0** | [popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L4687) | 流式回调中对每个片段调用 `stats.completionTokens += estimateTokens(delta)`，而 `estimateTokens` 对任意非空字符串最少返回 `1`，在逐字/短词流式推送且服务端未返回 `usage` 时会导致估算值严重虚高。 | 仅在流结束且未获取服务端精确 `completion_tokens` 时，对完整的 `content + reasoning` 一次性调用 `estimateTokens`。 |
| **P0** | [popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L5107-L5126) | `Escape` 键关闭展开的自定义 Select 与设置弹窗的逻辑被包裹在 `if (isSidePanel)` 内，普通 Tab 模式下按 `Esc` 无效。 | 将关闭自定义 Select 与设置弹窗的 `Escape` 处理移至全局，按层级依次关闭。 |
| **P0** | [background.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/background.js#L356) | 非流式 `handleChatRequest` 仅检查 `config.provider === "ollama"`，与流式 `handleChatStream`（[L458](https://github.com/Greatub/lemon-cha/blob/v0.2.8/background.js#L458) 判断 `provider === "ollama" || apiFormat === "ollama"`）不一致（仅靠 `callCustomApi` 内部兜底）。 | 统一两处的格式判断逻辑，避免后续分支分叉。 |

### 2.4 性能优化 `[P1]`

1. **流式输出改用块级增量渲染与节流**（[popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L3943-L3950)、[L3966-L3984](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L3966-L3984)）
   - **现状**：每个 `requestAnimationFrame` 都对整条消息重新解析 Markdown 并执行 `container.replaceChildren()`，长回复会导致高 CPU 占用、无法在生成期间划词选中文本、代码块横向滚动位置被重置。
   - **建议**：将已闭合的 Markdown 块（段落、列表、已闭合代码块/表格）缓存复用，仅增量更新末尾正在生成的块，并增加 50–80ms 渲染节流。
2. **减少全量 `render()` 与重复调用**
   - 切换思考开关（[popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L5835-L5841)）等轻量操作目前会调用全量 `render()`，重建全部会话列表、消息区、图标和自定义下拉框；此外 `applyLanguage` 中重复调用了两次 `syncComposerMode()`（[L2794](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L2794) 与 [L2818](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L2818)）。建议拆分为精细化的局部更新函数并移除重复调用。
3. **缓存 SVG 图标模板**（[src/components/AppIcon.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/src/components/AppIcon.js#L186-L216)）
   - 改为按图标名称缓存 `<svg>` 模板节点，通过 `cloneNode(true)` 实例化，避免每次渲染都通过临时 `<g>` 执行 `innerHTML` 字符串解析。
4. **优化侧栏搜索与上下文裁剪复杂度**
   - **侧栏搜索**（[popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L2961-L2968)、[L5547-L5551](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L5547-L5551)）：输入事件增加 150–200ms 防抖；匹配函数改用 `messages.some(...)` 短路判定，避免全量 `.map().join(" ")` 拼接。
   - **上下文裁剪**（[src/model-parameters.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/src/model-parameters.js#L116-L124)）：`fitContext` 在 `while` 循环中每次重新实例化 `TextEncoder` 对剩余消息全量编码（O(N²)）。建议复用单个 `TextEncoder` 实例并预先计算每条消息字节长度，以 O(N) 完成裁剪。

### 2.5 安全与隐私 `[P0 / P1]`

1. **JSON 导出脱敏 API Key**（[popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L5579-L5597)）`[P0]`
   - 当前导出 JSON 会直接明文写入 `customApiKey` 与 `modelConfigs[*].apiKey`，存在用户分享备份文件时意外泄露密钥的风险。建议默认剥离/脱敏所有 `apiKey` 字段，仅在用户显式勾选且二次确认风险后才包含密钥。
2. **收紧本地代理脚本安全边界**（[local-ollama-proxy.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/local-ollama-proxy.js#L73-L77)、[L91-L98](https://github.com/Greatub/lemon-cha/blob/v0.2.8/local-ollama-proxy.js#L91-L98)）`[P1]`
   - 尽管主流程已迁移到扩展后台直连，但仓库仍保留 `local-ollama-proxy.js`。其 `Access-Control-Allow-Origin: *` 会允许任意浏览网页向用户本机 Ollama 发送请求，且 `readRequestBody` 未限制请求体大小。建议仅放行 `chrome-extension://` 与 `moz-extension://` Origin 并加上字节上限，或明确标为弃用/移入独立 `tools/` 目录。

### 2.6 工程化与自动化测试 `[P1 / P2]`

- **模型能力配置化**（[src/model-parameters.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/src/model-parameters.js#L15-L60)）：将写死在条件分支里的厂商域名与模型 ID（如上下文窗口、输出字段、思考参数模式）抽离为声明式配置表，并允许用户在高级设置中手动覆盖上下文长度与参数策略。
- **CSS 校验支持嵌套规则**（[scripts/validate.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/scripts/validate.js#L179)）：当前正则 `/([^{}]+)\{([^{}]*)\}/g` 无法正确解析 `@media` / `@supports` 内部规则，建议改用轻量括号深度扫描或轻量 CSS AST 解析。
- **补充 `node --test` 单元测试**：当前 `package.json` 已定义 `"test": "node --test"`，建议为以下核心模块补齐单测作为重构安全网：
  1. `WorkspaceStorage` 三方合并、删除优先与消息并发冲突保留；
  2. `ModelParameters` 归一化、`selectTurns` 轮数截断与 `fitContext` 字节裁剪；
  3. `readServerSentEvents` 跨 chunk 断帧与 `\r\n` 处理；
  4. Markdown 块/行内解析与边界转义。

---

## 3. 产品功能优化建议（Feature Roadmap）

### 3.1 浏览器原生与 Side Panel 伴读场景

1. **显式可控的页面上下文附带（Privacy-first）** `[P1]`
   - 遵循项目在 README 中强调的“不自动抓取网页”原则，在 Side Panel 输入栏提供**显式点击触发**的“附带当前页选中文本 / 当前页正文摘要”芯片（使用 `activeTab` 按需读取，附带后可预览与移除），大幅提升伴读与网页翻译效率。
2. **右键菜单与全局快捷键触发** `[P1]`
   - 选中网页文本后，通过右键菜单“用 lemon cha 翻译 / 总结 / 解释”，直接打开 Side Panel 并填入内容；通过 `manifest.json` 的 `commands` 注册打开工作台或侧边栏的全局快捷键。

### 3.2 对话管理与知识沉淀

1. **恢复数据管理与导出入口** `[P0]`
   - 在设置的“数据与重置”标签页补回 **导出 JSON / 导入 JSON**，并在对话头部/菜单补回或确认 **导出 Markdown** 入口（复用已有逻辑）。
2. **编辑已发送消息并从该节点重生成（Edit & Resend）** `[P1]`
   - 目前仅支持“重生成 / 继续 / 删除”，建议支持直接编辑任意历史 User 消息并就地分叉或重新生成后续回复，减少反复复制粘贴修改的成本。
3. **消息/顶栏模型标识与对话草稿记忆** `[P1]`
   - 在助手消息元数据（`.message-meta`）或工作台顶栏记录并展示生成该条消息时使用的模型名，便于多模型对比；
   - 按 `conversationId` 暂存输入框中未发送的草稿与选中的预设（当前切换对话会直接 `clearComposerInput` 清空未发送内容）。
4. **对话置顶与文件夹折叠状态持久化** `[P2]`
   - 支持对话置顶（Pinned）及侧栏文件夹折叠/展开记忆，提升高频会话检索效率。

### 3.3 模型配置与连接能力

1. **恢复连接检查与 Ollama 模型列表刷新入口** `[P0]`
   - 在模型设置页恢复“测试连接 / 刷新本地模型”按钮及状态指示，确保用户在保存前即可验证 API Key、自定义端点与本地 Ollama 可用性（当前相关逻辑在 `popup.js` 与 `background.js` 中均已实现）。
2. **多自定义端点配置** `[P1]`
   - 当前仅有一个 `custom` 槽位，使用多个中转站或自部署网关的用户需要反复覆盖配置。建议支持新增/命名/删除多个自定义服务商配置。
3. **上下文预算轻量指示** `[P2]`
   - 结合 `ModelParameters.fitContext` 的估算能力，在输入区或底部状态展示当前历史对话占用的上下文比例与截断提示，避免长对话静默丢弃早期轮次时用户不知情。

---

## 4. 人机交互与界面体验建议（HCI & UX）

### 4.1 消除阻塞式原生弹窗 `[P1]`

- **现状**：[popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js) 中多处使用了浏览器原生 `prompt()`（重命名对话/文件夹、新建文件夹）与 `confirm()`（删除、重置、覆盖导入、放弃未保存修改）。在 Side Panel 与高频操作中，原生弹窗会打断视觉连续性且样式与主题割裂。
- **建议**：
  - 对话与文件夹名称改为**侧栏行内编辑（Inline Rename）**，回车确认、`Esc` 取消；
  - 危险操作改为**应用内轻量确认对话框**，或对单条消息/非破坏性删除提供带“撤销（Undo）”按钮的 Toast。

### 4.2 错误反馈分级与可操作化 `[P0 / P1]`

- **现状**：所有系统错误均通过 `pushSystemMessage` 转发为 2.6 秒后自动消失的 Toast（[popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L4879-L4890)）。诸如 401 鉴权失败、404 路径错误、Ollama 403 CORS 命令提示等较长文本一闪而过，用户来不及阅读或复制命令。
- **建议**：区分两类反馈：
  1. **轻量状态 Toast**（已复制、已保存等）：保持短暂自动消失；
  2. **持久内联错误卡片**（请求失败、未配置模型、权限未授予、Ollama 403）：留在消息流底部，提供**“前往模型设置”**、**“重试”**或**“复制环境变量命令”**等一键操作按钮。

### 4.3 Side Panel 窄屏人机工程优化 `[P1]`

- **Composer 工具栏紧凑化**：Side Panel 宽度约 400px，底部 `.composer-actions` 同时容纳模型选择器、Preset 选择器/目标语言选择器、模式切换、思考开关与发送按钮，窄屏下容易换行挤占多行输入框的垂直空间。建议在 `.side-panel` 模式下对次要标签做图标化/紧凑收纳，保证 `textarea` 拥有稳定的可编辑高度。
- **全场景快捷键与键盘可达性（A11y）** `[P0 / P1]`：
  - 将 `Escape` 逐层关闭下拉框/设置弹窗的能力从 `isSidePanel` 扩展到所有视图；
  - 侧栏文件夹与会话菜单触发器及菜单项（[popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L3697-L3709)、[L3781-L3811](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L3781-L3811)）由 `<span>` 改为 `<button type="button">`，支持键盘 `Tab` 聚焦；
  - 自定义 Select 组件（[L3185-L3344](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L3185-L3344)）补齐 `ArrowUp` / `ArrowDown` / `Home` / `End` / `Enter` 键盘导航；
  - 增加高频快捷键：`Cmd/Ctrl + K` 唤醒搜索、`Cmd/Ctrl + Shift + O` 新建对话、输入框空行键入 `/` 快速选择 Prompt 预设。

### 4.4 流式阅读、思考过程与 Markdown 体验 `[P1]`

- **思考过程交互（`<details class="message-reasoning">`）**：流式输出思考内容时提供视觉反馈或默认展开，正文开始输出后可自动折叠（或记忆用户的展开偏好），避免思考文本过长把正文挤出视口。
- **Markdown 渲染补齐**（[popup.js](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L4140-L4295)）：补充斜体（`*text*`）、删除线（`~~text~~`）、引用块（`> ...`）、水平分割线（`---`）、`h4–h6` 及嵌套列表支持；修复单换行被逐行拆分为独立 `<p>` 导致的段落间距过大问题。
- **代码块与剪贴板健壮性**：代码块增加“自动换行（Wrap）”切换；`navigator.clipboard.writeText`（[L4124](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L4124)、[L4957](https://github.com/Greatub/lemon-cha/blob/v0.2.8/popup.js#L4957)）外层增加 `try/catch` 并在失败时提示用户。

---

## 5. 分阶段执行路线图与验收清单

### Phase 1：可靠性、正确性与核心体验修复（P0）
- **目标**：消除数据同步、网络规则、估算精度、密钥安全与缺失入口问题。
- **任务清单**：
  1. 修复 `WorkspaceStorage.save` 的 `accept` 基线更新及 `modelConfigs` 深层合并；
  2. 统一 `background.js` Ollama 路径归一化与 `declarativeNetRequest` `regexFilter` 匹配逻辑，统一 `handleChatRequest` 与 `handleChatStream` 的判断；
  3. 修复流式 `completionTokens` 逐 chunk 累加虚高问题；
  4. 修复普通 Tab 模式下 `Escape` 无法关闭设置与下拉菜单的问题；
  5. JSON 导出默认脱敏 API Key，并在设置/操作区核对补全（或清理）缺失的测试连接、导入/导出入口；
  6. 请求失败改为消息流内持久可操作错误卡片（替代 2.6s 自动消失的 Toast）。
- **验收标准**：`npm run check` 全量通过；多窗口并发保存无误报冲突；`localhost` 与 `127.0.0.1` Ollama 均可正常流式对话；导出文件默认不含明文 Key。

### Phase 2：性能、模块化拆分与核心功能补全（P1）
- **目标**：解除巨型单文件维护瓶颈，显著提升流式输出与键盘交互体验。
- **任务清单**：
  1. 抽取 `scripts/` 共用 Manifest 工具及前后台共享工具函数；
  2. 将 `popup.js` 与 `styles.css` 按职责拆分为原生 ES Modules 与分模块样式表；
  3. 实现 Markdown 块级增量渲染、SVG 模板缓存、搜索防抖/短路及 `fitContext` O(N) 字节计算；
  4. 补充 Markdown 常用语法、`<button>` 菜单无障碍改造及自定义 Select 方向键导航；
  5. 用行内编辑与内置确认弹窗替换 `prompt()` / `confirm()`；
  6. 新增“编辑消息重生成”、按对话保留草稿、多自定义端点与可选“附带页面选中/正文”功能。
- **验收标准**：建立核心模块 `node --test` 单测并全数通过；长代码块流式生成时支持自由划词复制且无滚动条跳动；全功能可纯键盘操作。

### Phase 3：配置可扩展性与高级体验打磨（P2）
- **目标**：提升多模型可配置性与知识管理效率。
- **任务清单**：
  1. 将 `src/model-parameters.js` 厂商规则配置表化并支持高级覆盖；
  2. 升级 `scripts/validate.js` CSS 校验逻辑以兼容嵌套 `@media` / `@supports`；
  3. 增加上下文占用率提示、对话置顶、文件夹折叠持久化及全局快捷键（`commands`）。
- **验收标准**：新增模型预设无需修改条件分支逻辑；`npm run check` 在 Chrome 与 Firefox 目标下均无警告/错误通过。
