# lemon cha 项目解读与完善建议 (Handoff)

本文档汇总了对 **lemon cha** 浏览器扩展（v0.2.4）的架构解读、已定位的代码逻辑与边界问题、以及后续迭代优化建议，供后续开发或交接使用。

> **2026-11-19 复核更新**：已逐条对照 `background.js`、`popup.js`、`chat.html`、`manifest.json` 核实本文结论，修正了与代码不符的描述（`BG_TEXT` 语言覆盖范围、Token 统计风险、`dist/` 清理项），并补充了新的建议。文中 `Lxxx` 行号仅供参考，代码变动后会漂移，**请以函数名定位**。

---

## 一、项目架构与核心机制概览

### 1. 整体架构
项目采用 **Manifest V3 + 独立标签页工作台（Tab Workspace）+ 后台 Service Worker 代理请求** 的零第三方运行时依赖（Vanilla HTML/CSS/JS）架构，支持构建 Chrome 与 Firefox 双端产物：

- **清单与权限层 (`manifest.json`)**
  - `storage`：持久化保存用户设置、各预设独立的 `modelConfigs`、会话记录、文件夹与自定义提示词模板。
  - `declarativeNetRequestWithHostAccess`：动态重写本地 Ollama 请求的 `Origin` 请求头（规则 ID `11434`），解决浏览器扩展直连本地 Ollama 的 403 CORS 限制。
  - `host_permissions`：包含 `http://localhost/*`、`http://127.0.0.1/*` 及 7 家主流大模型服务商（DeepSeek、OpenAI、OpenRouter、通义千问 DashScope、Kimi Moonshot、SiliconFlow、Groq）。
- **后台通信与网络层 (`background.js`)**
  - 点击扩展图标时通过 `action.onClicked` 打开独立标签页 `chat.html`。
  - 短连接消息 (`runtime.onMessage`)：处理自动生成标题 (`llm:title`)、连接健康检查 (`llm:health`)、Ollama 本地模型列表拉取 (`ollama:tags`)、非流式对话 (`llm:chat`)。
  - 长连接流式通道 (`runtime.onConnect` / `llm-stream`)：通过 `handleChatStream` 和 `AbortController` 管理流式生成与随时中断，兼容 OpenAI SSE (`data: ...`) 与 Ollama NDJSON 流格式，并在流结束时返回耗时与 Token 统计。
- **前端状态与视图层 (`chat.html`、`popup.js`、`styles.css`、`src/components/AppIcon.js`)**
  - 支持「对话模式」与「翻译模式」双模式切换，内置 8 种语言（`zh-CN`、`zh-TW`、`en-US`、`ja-JP`、`ko-KR`、`fr-FR`、`es-ES`、`de-DE`）的界面与内置模板本地化。
  - 支持多会话管理、拖拽归档文件夹、全文搜索会话、单条消息操作（复制、从此处重生成、继续生成、删除）、Markdown 安全 DOM 渲染与导出。
  - 遵循 `docs/design.md` 视觉系统，内置 5 套配色方案与明暗主题切换。
- **构建与校验工具链 (`scripts/build-extension.js`、`scripts/validate.js`)**
  - 构建脚本自动为 Firefox 将 `background.service_worker` 转换为 `background.scripts` 并注入 `browser_specific_settings.gecko`。
  - 校验脚本检查必需文件、JS 语法、HTML 静态引用以及 CSS 交互状态规范（如禁止 `:hover` 使用 `box-shadow`）。

---

## 二、高优先级修复项（已证实的代码缺陷与不一致）

### 1. Ollama 模式下系统提示词與默认回答语言未生效，且思考过程字段未解析
- **涉及位置**：
  - `background.js`：`prepareMessages` (L679-L708)、`createOllamaChatBody` (L649-L665)、`streamOllama` (L532-L561)、`streamCustomApi` (L476-L517)
- **问题详情**：
  1. `callCustomApi` 和 `streamCustomApi` 调用了 `prepareMessages(config, messages)` 来注入 `systemPrompt`、`answerLanguagePrompt` 和 `thinkingPrompt`。但 `callOllama` 和 `streamOllama` 在调用 `createOllamaChatBody(config, messages, ...)` 时传入的是未经 `prepareMessages` 处理的原始 `messages`，导致用户在设置中为 Ollama 填写的「系统提示词」和「默认回答语言」完全不生效。
  2. 开启思考模式时，`streamOllama` 只读取了 `data?.message?.content || data?.response`，未读取 Ollama 推理模型返回的 `data?.message?.thinking`；`streamCustomApi` 也未解析 OpenAI 兼容推理接口（如 DeepSeek Reasoner / SiliconFlow）返回的 `delta?.reasoning_content`。
  3. **（新增）** 开启思考模式时 `createOllamaChatBody` 会无条件设置 `body.think = true`。对不支持思考的 Ollama 模型，接口会直接返回错误，导致整次请求失败，而不是降级为普通回答。
- **修复建议**：
  - 在 `createOllamaChatBody` 中使用 `prepareMessages(config, messages)` 注入 `systemPrompt` 与 `answerLanguagePrompt`（这是对用户影响最大的缺陷，建议最先修）。
  - 在流式消息协议中增加思考内容增量（或合并展示在可折叠的思考区块中），同时兼容 `delta.reasoning_content` 与 `data.message.thinking`。
  - 捕获「模型不支持 thinking」类错误后，去掉 `think` 字段自动重试一次；或按模型能力决定是否显示思考开关。

### 2. HTML 缺失部分已绑定功能的 DOM 节点 & 多语言字典缺键
- **涉及位置**：
  - `popup.js`：`els` 映射表 (L1893-L1965)
  - `chat.html`：设置面板与头部工具栏
  - `background.js`：`BG_TEXT`（文件顶部，约 L7-L49）与 `bt()`
- **问题详情**：
  1. `popup.js` 中完整实现了 JSON 备份导出 (`#exportChats`)、JSON 导入 (`#importChats` / `#importFile`)、测试 Ollama 连接 (`#testOllama`)、连接健康状态徽标 (`#healthStatus`) 等逻辑，且 `README.zh-CN.md` / `README.md` 均将这些功能列为核心特性，但当前 `chat.html` 中这 5 个 ID 均不存在，导致用户无法在界面上触发 JSON 导入/导出或点击“测试 Ollama”。
     - 注意：`popup.js` 中有 `els.testOllama?.classList.toggle("hidden", true)` 强制隐藏该按钮，说明「测试 Ollama」可能是**有意移除**的，需先确认产品取舍再动手。
  2. **（已更正）** `BG_TEXT` 实际只定义了 `zh-CN` 与 `en-US` 两种语言，其余 6 种语言（`zh-TW`、`ja-JP`、`ko-KR`、`fr-FR`、`es-ES`、`de-DE`）**整套缺失**，并非仅缺 `apiKeyInvalid` 一个键。
  3. **（新增）** `bt()` 的回退链为 `BG_TEXT[lang] → BG_TEXT["zh-CN"] → key`。因此日/韩/法/西/德/繁中用户不仅看到中文报错，**发送给模型的 `titlePrompt`（标题生成）与 `thinkingPrompt` 也是中文**，会影响标题语言与回答质量。
- **修复建议**：
  - 先确认导入/导出、测试 Ollama、健康状态是否保留：
    - 保留：在 `chat.html` 的 `#dataSettingsPanel` 中补齐 JSON 导入/导出按钮及隐藏的 `<input id="importFile" type="file" accept="application/json" class="hidden">`；在 `#modelSettingsPanel` 中补齐 `#testOllama` 按钮与 `#healthStatus` 状态展示，并移除强制隐藏逻辑。
    - 移除：清理 `popup.js` 相关死代码，并同步更新 `README.md` / `README.zh-CN.md` 的功能列表。
  - 将 `bt()` 的回退语言从 `zh-CN` 改为 `en-US`，再为其余 6 种语言补齐完整的 `BG_TEXT` 字典。
  - 在 `scripts/validate.js` 中增加多语言 Key 完整性校验（`popup.js` 与 `background.js` 两处字典都要覆盖）。

### 3. SSE 流式解析跨 Chunk 换行兼容与 Token 统计重复累加
- **涉及位置**：
  - `background.js`：`readServerSentEvents` (L768-L790)、`streamCustomApi` (L496-L516)
- **问题详情**：
  1. `readServerSentEvents` 仅使用 `buffer.split("\n\n")` 分割事件，若服务端使用 `\r\n\r\n` 分隔，或最后一帧数据在流关闭前没有尾随双换行，残留在 `buffer` 中的数据会被直接丢弃（对比 `readNewlineJson` 在循环结束后处理了 trailing buffer，而 `readServerSentEvents` 未处理）。
  2. `streamCustomApi` 中若服务端在流式 chunk 中携带了 `parsed.usage.completion_tokens`，同时或后续 chunk 存在 `delta`，代码会执行 `meta.completionTokens += estimateTokens(delta)`，导致精确值被叠加上估算值。
     - **（已更正）** 实际触发概率较低：请求体未携带 `stream_options: { include_usage: true }`，多数 OpenAI 兼容服务在流式模式下根本不返回 `usage`。更普遍的问题是：自定义 API 的 Token 统计**几乎总是估算值**。
- **修复建议**：
  - 在 `readServerSentEvents` 中先将 `\r\n` 规范化为 `\n`，并在 `while` 循环结束后解析 `buffer` 中残留的 `data:` 行。
  - 请求体加入 `stream_options: { include_usage: true }` 以获取精确用量；若个别服务商因未知参数返回 400，则去掉该参数自动重试一次。
  - 引入布尔标记 `hasExactUsage`，一旦收到服务端 `parsed.usage`，不再累加 `estimateTokens(delta)`。
  - 将 `readServerSentEvents` / `readNewlineJson` 抽成可独立测试的模块，并补 `node --test` 用例，覆盖 CRLF、末尾残留帧、跨 chunk 截断的多字节 UTF-8 字符、`[DONE]` 等情况（见「三、6」）。

### 4. 自定义 API 预设访问非白名单域名时的 Host Permission 限制
- **涉及位置**：
  - `manifest.json`：`host_permissions` (L28-L38)
- **问题详情**：
  - `manifest.json` 仅声明了 `localhost`、`127.0.0.1` 和 7 个内置预设域名。当用户使用「自定义 (Custom)」接入自建网关、企业内部推理服务、局域网其他机器上的 Ollama 或其他第三方平台时，若目标服务未返回允许 `chrome-extension://` 的 CORS 头，Service Worker 发起的 `fetch` 会因缺少 Host Permission 失败。
- **修复建议**：
  - 在 `manifest.json` 中添加 `"optional_host_permissions": ["https://*/*", "http://*/*"]`。
  - 当用户在设置中保存非内置白名单的自定义接口地址时，调用 `extensionApi.permissions.request({ origins: [originPattern] })` 动态按需申请对应域名的权限，既符合商店审核的最小权限要求，又能支持任意自定义端点。注意 `permissions.request` 必须在用户手势（如点击「保存」）中同步触发。
  - **（新增）** 局域网 Ollama：`getLocalOllamaOrigin` 只为 `localhost` / `127.0.0.1` 设置 `Origin` 改写规则，局域网其他主机（如 `192.168.x.x:11434`）仍需用户自行配置 `OLLAMA_ORIGINS`，应在报错文案或设置说明中提示。
  - 同步更新 `chrome-store/release/permission-justifications.md` 与隐私政策（见「三、7」）。

---

## 三、架构、性能与交互优化建议

### 1. 流式输出增量 DOM 渲染（性能优化）
- **现状**：`generateAssistantResponse` (L4039-L4048) 每收到一个流式 `delta` 都会调用 `renderMessages()` (L3369-L3423)，执行 `els.messages.innerHTML = ""` 并全量重建当前会话所有历史消息的 DOM 树与 SVG 图标。在长对话或多代码块场景下会造成高频重排、CPU 占用升高及用户选中文本丢失。
- **建议**（分两步）：
  - **先做（改动最小、收益最大）**：给流式回调中的 `renderMessages()` 加 `requestAnimationFrame` 节流（每帧最多渲染一次），可立即缓解长对话卡顿与选中文本丢失。
  - **再做**：流式接收期间只对当前正在生成的最后一条 `.message.assistant` 节点做内容更新，不再全量重建会话 DOM。
  - 在 `splitMarkdownCodeBlocks` (L3520-L3539) 中支持识别末尾尚未闭合的 ```` ``` ```` 代码块，避免流式输出代码时先以普通段落闪烁、闭合后才跳变为代码块。

### 2. 存储分片与多标签页冲突防护
- **现状**：
  - 点击扩展图标始终新建 `chat.html` 标签页（`background.js` L3-L5），多个标签页各自维护内存 `state`，后写入 `storage.local` 的标签页会覆盖另一标签页的会话变更。
  - 所有会话全量保存在单个 `conversations` 键下，每次流式结束或修改均全量序列化写入，长期使用易触及 `chrome.storage.local` 默认 10MB 配额限制。
- **建议**：
  - 点击扩展图标时先通过 `extensionApi.tabs.query({ url: extensionApi.runtime.getURL("chat.html") })` 查找已打开的标签页，若存在则直接激活该标签页与所属窗口；同时在 `popup.js` 中监听 `extensionApi.storage.onChanged` 同步外部状态变更。
  - **（新增，快速止血）** 在 `manifest.json` 的 `permissions` 中加入 `unlimitedStorage`，几乎零成本解除 10MB 配额风险（需同步更新权限说明）。
  - 长期再将会话元数据列表与单条会话的消息体拆分为独立存储键（如 `conversation_index` 与 `conversation_messages_${id}`），按需读写，降低每次写入的序列化开销。
  - 注意：配额问题可以用 `unlimitedStorage` 缓解，但多标签页互相覆盖的问题仍必须通过「复用标签页 + `storage.onChanged` 同步」解决。

### 3. 浏览器扩展原生场景融合
- **现状**：目前仅能作为独立标签页使用，与用户正在浏览的网页缺乏联动。
- **建议**：
  - **支持 Side Panel（侧边栏模式）**：支持在浏览器侧边栏中打开 `chat.html`，方便用户在阅读网页、文档或代码时并排对话与翻译。
    - **（优先级上调）** 这是最契合「轻量、低压力」产品定位的升级，也能天然减少多标签页冲突，建议放进阶段二。
    - Chrome 使用 `side_panel` + `sidePanel` 权限；Firefox 使用 `sidebar_action`，需在 `scripts/build-extension.js` 中做双端清单转换。
    - `chat.html` 需检查窄宽度（约 320–400px）下的布局，按 `docs/design.md` 收起侧栏会话列表。
  - **支持右键快捷菜单 (`contextMenus`)**：提供「使用 lemon cha 翻译选中文本」「使用 lemon cha 总结选中文本」右键菜单项，点击后自动将选中文本带入工作台对应模式并开始生成。

### 4. UI 细节与无障碍（Accessibility）提升
- **替换浏览器原生弹窗**：
  - 将新建/重命名文件夹、重命名会话、删除确认等处的原生 `prompt()` / `confirm()` 统一替换为基于项目现有 `confirmPromptReplacement` (L4238-L4294) 扩展的轻量自定义模态框或行内编辑，保持 `docs/design.md` 视觉一致性。
- **完善自定义组件键盘可访问性**：
  - `createConversationItem` (L3267-L3297) 中的 `.conversation-menu-toggle` 和 `.conversation-action` 目前使用 `<span>` 标签，无法通过键盘 `Tab` 聚焦；建议改为 `<button type="button">`（注意避免 `<button>` 嵌套 `<button>`，可将外层 `.conversation-item` 改为带标题按钮与操作区兄弟节点的容器）。
  - 为 `enhanceSelects` (L2706-L2739) 生成的 `.custom-select` 补充 `ArrowUp`、`ArrowDown`、`Home`、`End`、`Escape` 键盘导航支持。
- **丰富 Markdown 语法支持**：
  - 在保持安全 DOM 构建（不使用 `innerHTML` 拼接未转义内容）的前提下，为 `renderMarkdownText` 和 `appendInlineMarkdown` 增加引用块（`> `）、斜体（`*text*`）、分割线（`---`）、`h4-h6` 标题以及嵌套列表支持。

### 5. 代码模块化拆分与仓库清理
- **原生 ES Modules 拆分**：
  - `popup.js` 单文件已达 5351 行。由于现代 Chrome / Firefox 扩展均原生支持 `<script type="module">` 与 Service Worker ES Module，无需引入第三方打包器即可按职责拆分为：
    - `src/i18n/messages.js` 与 `src/i18n/templates.js`
    - `src/utils/markdown.js`
    - `src/services/storage.js`
    - `src/components/CustomSelect.js`
  - 建议拆分顺序：先拆 `background.js` 中的流式解析器（体量小、纯函数、最易测试），再拆 `popup.js`。
- **构建产物管理**：
  - **（已更正）** `dist/` 已在 `.gitignore` 中且未被 git 跟踪，无需处理。
- **工作区清理（新增）**：
  - 当前有未跟踪文件：`HANDOFF.md`、`chrome-store/assets/` 下两张中文文件名截图（`ChatGPT Image 2026年6月4日 11_44_57 (1).png` / `(2).png`）。确认用途后提交、重命名为英文文件名，或删除。

### 6. 测试兜底（新增）
- **现状**：`npm run check` 只做文件存在性、JS 语法、HTML 引用与 CSS 规范的静态校验，没有任何行为测试；阶段一的解析器修复缺少回归保护。
- **建议**：
  - 使用 Node 内置 `node --test`（不引入新依赖），新增 `npm test` 并纳入 `npm run check`。
  - 首批用例：`readServerSentEvents`、`readNewlineJson`、`prepareMessages`、`createOllamaChatBody`、`bt()` 回退逻辑、多语言 Key 完整性。

### 7. 商店上架材料同步（新增）
- 新增 `optional_host_permissions`、`unlimitedStorage`、`sidePanel`、`contextMenus` 任一权限时，必须同步更新：
  - `chrome-store/release/permission-justifications.md`
  - `chrome-store/privacy/privacy-policy.md` 与 `privacy-dashboard-answers.md`
  - `chrome-store/release/release-checklist.md` 中的权限检查项
- 否则容易在 Chrome Web Store 审核中被驳回。

---

## 四、建议落地推进顺序

1. **阶段一（缺陷修复与对齐，每项改动都很小）**：
   - Ollama 补调 `prepareMessages`
   - 修复 SSE 的 CRLF 与末尾残留帧
   - `bt()` 回退改为 `en-US` 并补齐 `BG_TEXT` 六种语言
   - 解析思考内容（`reasoning_content` / `message.thinking`），并在 `think` 报错时去掉该字段重试
   - 加 `stream_options.include_usage` 与 `hasExactUsage`
   - 确认导入/导出与测试 Ollama 的去留，并对齐 `chat.html` / `popup.js` / README
   - 补解析器与 i18n 的 `node --test` 用例
2. **阶段二（核心体验与性能）**：
   - 流式渲染 `requestAnimationFrame` 节流，并支持未闭合代码块预览
   - 点击图标复用已有标签页，并监听 `storage.onChanged`
   - 加入 `unlimitedStorage`
   - 接入 `optional_host_permissions` 支持任意自定义域名
   - 接入 Side Panel（侧边栏模式）
   - 同步商店权限说明与隐私政策
3. **阶段三（架构演进与扩展能力）**：
   - 流式渲染改为只更新最后一条消息
   - 将 `background.js` / `popup.js` 拆分为原生 ES Modules，存储按会话分键
   - 替换原生 `prompt` / `confirm` 弹窗，完善键盘无障碍
   - 丰富 Markdown 语法
   - 接入右键菜单快捷翻译/总结
