# lemon cha Browser Extension

[English (primary)](README.md) · 简体中文

项目文档和发布说明以英文为主，本页提供简体中文辅助说明。功能变化时请以英文 README 为准，并同步更新本页。

lemon cha 是轻量的 Chrome / Firefox 浏览器扩展。当前源码版本为 **0.2.10**，可在独立聊天工作台中连接两类模型服务：

- 自定义 LLM API：默认使用 OpenAI Chat Completions 兼容格式。
- Ollama 本地模型：默认直连 `http://127.0.0.1:11434/api/chat`。
- 请求由浏览器扩展后台上下文发出，并对本地 Ollama 请求提供直连兜底处理。
- 支持流式输出、停止生成、Markdown 展示、代码块复制、多会话保存、文件夹管理、会话重命名、删除单条对话、Markdown 导出，以及 JSON 导入/导出。

## 项目截图

截图为 0.2.10 界面，使用虚构演示内容。Side Panel 以 400px 原始宽度与虚构阅读页组合展示。

![Chat workspace](chrome-store/assets/screenshots/chat-main-1280x800.jpg)

![提示词预设下拉框和输入草稿](chrome-store/assets/screenshots/prompt-presets-1280x800.jpg)

![Translation chat](chrome-store/assets/screenshots/translation-1280x800.jpg)

![Model settings — API key empty](chrome-store/assets/screenshots/settings-models-1280x800.jpg)

![Side Panel beside a demo reading page](chrome-store/assets/screenshots/side-panel-1280x800.jpg)

## 在 Chrome 本地安装

1. 打开 Chrome，进入 `chrome://extensions/`。
2. 开启右上角的“开发者模式”。
3. 点击“加载已解压的扩展程序”。
4. 运行 `npm run build:chrome` 后选择 `dist/lemon-cha`。
5. 点击浏览器工具栏中的扩展图标，打开或聚焦 lemon cha 工作台。点击工作台标题旁的侧边栏按钮，可并排浏览网页和对话。

## 在 Firefox 本地安装

1. 运行 `npm run build:firefox`。
2. 打开 Firefox，进入 `about:debugging#/runtime/this-firefox`。
3. 点击“Load Temporary Add-on...”或“临时载入附加组件”。
4. 选择 `dist/lemon-cha-firefox/manifest.json`。
5. 点击浏览器工具栏里的扩展图标，插件会打开一个独立标签页开始使用。

## 开发验证

本项目不引入前端框架和打包器，使用轻量 npm 脚本做基础校验和构建：

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

- `npm run lint` 检查必要文件、Chrome 和 Firefox Manifest V3 配置、HTML 静态资源引用、JavaScript 语法及 CSS 交互规则，涵盖 `@media` 与 `@supports` 内的规则。
- `npm run typecheck`：当前项目是原生 JavaScript，没有 TypeScript 类型检查；此命令会执行 JavaScript 语法检查，作为轻量替代。
- `npm test` 运行 Node.js 回归测试。
- `npm run build`：复制扩展运行所需文件到 Chrome 产物 `dist/lemon-cha` 和 Firefox 产物 `dist/lemon-cha-firefox`。
- `npm run build:chrome`：只构建 Chrome 版本。
- `npm run build:firefox`：只构建 Firefox 版本。

Firefox 使用同一套运行时代码，但构建时会生成 Firefox 专用 manifest：将 Chrome 的 `background.service_worker` 换成 Firefox 的 `background.scripts`，并补充 Gecko 扩展设置。

## 自定义 API 配置

设置为“自定义 API”后填写：

- 接口地址，例如 `https://api.openai.com/v1/chat/completions`
- 模型名，例如 `gpt-4o-mini`
- API Key，如果服务端不需要鉴权可以留空
- 接口格式：OpenAI Chat Completions 或 Ollama `/api/chat`
- 思考模式相关设置
- 界面语言、默认回答语言和默认翻译目标语言

如果接口格式选择 OpenAI Chat Completions，并且你只填写了域名或 `/v1`，插件会自动补全到 `/v1/chat/completions`。如果服务商使用自己的路径，请填写完整聊天接口地址。

内置预设包括 DeepSeek、OpenAI、通义千问 DashScope、Kimi、SiliconFlow、OpenRouter、Groq 和 Ollama 本地模型。输入框中的模型列表显示各服务实际配置的模型名；填写 API Key 或修改模型名会更新原服务条目。独立配置的自定义接口单独显示，设置中始终保留“自定义”入口。

在 Chrome 中检查或保存内置名单之外的接口时，请按浏览器提示允许访问接口域名。撤销授权后，可再次检查连接或保存接口来恢复访问。

## 模型参数兼容

新配置默认使用 DeepSeek `deepseek-flash`、OpenAI `gpt-6.1-terra`、Kimi `kimi-k3.1-pro`。已有模型、接口和 API Key 保留，陈旧模型标识在设置中提示，不静默替换。

已识别的官方接口按型号适配输出参数、温度限制与原生推理开关。必须推理的 Kimi 模型会显示已启用且不可切换的思考控件；温度由模型或推理模式管理时，输入项禁用并显示说明。未知自定义网关保留通用 OpenAI 兼容请求格式。

上下文限制按用户轮次计算，并保留对应助手回复。已知上下文窗口使用保守的 UTF-8 字节估算，预留输出预算并按完整轮次移除较早消息；这不是精确 tokenizer。达到输出上限时会在消息信息中提示。Ollama 尽可能显式开启/关闭思考，不支持 `think` 参数时只降级重试一次。

## 对话管理

- 创建新对话。
- 从侧栏切换历史会话。
- 使用文件夹组织聊天记录。
- 在「设置」上方的搜索框查找标题和消息。侧栏折叠时，点击放大镜可展开侧栏并聚焦搜索框。
- 在侧栏行内重命名会话和文件夹，按 `Enter` 保存、`Esc` 取消。
- 从会话菜单将对话导出为 Markdown。
- 在「设置 → 数据与重置 → JSON 备份」导出对话、文件夹、设置和自定义提示词预设，也可以从 JSON 恢复。导入覆盖工作台前会要求确认。备份会自动移除 API Key，恢复后可按需重新填写。
- 在数据设置中清空历史或恢复出厂设置。

### 键盘快捷键

工作台获得焦点时，按 `Cmd/Ctrl+K` 搜索对话，按 `Cmd/Ctrl+Shift+O` 新建对话，在空白聊天输入框内按 `/` 打开提示词预设。下拉框支持 `↑`、`↓`、`Home` 和 `End` 导航，按 `Enter` 选择。`Esc` 关闭当前下拉框或设置页。

## 消息操作

每条消息可使用紧凑操作：

- 复制
- 重新生成
- 从这里继续
- 删除

## 连接检查

在「设置 → 模型设置」可以用表单当前值在保存前检查连接。选择 Ollama 后，可用「刷新本地模型」更新模型列表。

- Ollama 使用 `/api/tags` 检查连接并获取模型列表。
- OpenAI-compatible API 会执行轻量测试请求，验证接口、模型和 Key 是否可用。

## 生成体验

- 发送后流式显示模型回复。
- 生成中可停止请求并保留已生成内容。
- 本地模型响应较慢时会展示动态等待状态。
- 显示本轮耗时、首 token 时间和 token 用量，优先采用服务端统计。
- 第一轮对话完成后自动生成更准确的会话标题。
- Markdown 随回复流式更新，已完成的段落和代码块保留在原位。
- 支持标题、嵌套列表、引用、强调、删除线和表格，代码块可复制并切换自动换行。
- 请求失败会在对话中显示持久提示，可前往模型设置或按提示重试。
- 输入框固定在页面底部。
- 侧栏支持折叠，便于专注阅读。

## Prompt 模板

输入框的下拉菜单提供总结、代码审查、问题排查、润色改写和制定计划等预设。侧栏根据聊天记录显示最常用的三项预设，首次使用时显示默认三项。「新建对话」和「翻译」入口固定显示。

内置模板已适配简体中文、繁體中文、English、日本語、한국어、Français、Español 和 Deutsch。

- 选择或切换预设保留已输入内容。
- 下拉菜单显示当前预设。选择「无预设」即可取消，已输入的文字会保留。
- 输入框提供简短任务提示，选择、切换和取消预设均保持输入框高度稳定。
- 发送时组合提示词与用户输入，并在消息中保存当次使用的预设名称和已解析提示词。预设之后修改或删除，历史上下文与重新生成仍使用原快照。
- 翻译使用设置或输入框中选择的目标语言。

## Ollama 配置

先确认 Ollama 已启动，并已下载模型：

```bash
ollama serve
ollama pull llama3.1
```

默认配置：

- 接口地址：`http://127.0.0.1:11434/api/chat`
- 模型名：`llama3.1`

连接策略：

- `localhost` 会自动规范为 `127.0.0.1`。
- 插件使用 `/api/tags` 获取模型列表和检查连接。
- 插件使用 `/api/chat` 进行多轮对话和流式输出。
- 本地 Ollama 请求由扩展后台上下文发起。

### 浏览器插件请求 Ollama 返回 403

如果 Ollama 拒绝浏览器扩展来源，需要重启 Ollama 并允许扩展 origin。

macOS Ollama App：

```bash
launchctl setenv OLLAMA_ORIGINS "chrome-extension://*,moz-extension://*"
```

然后从菜单栏完全退出 Ollama，再重新打开。

macOS/Linux 命令行启动：

```bash
OLLAMA_ORIGINS="chrome-extension://*,moz-extension://*" ollama serve
```

调试阶段也可以临时放开所有来源：

```bash
OLLAMA_ORIGINS="*" ollama serve
```

Windows PowerShell：

```powershell
$env:OLLAMA_ORIGINS="chrome-extension://*,moz-extension://*,http://localhost:*,http://127.0.0.1:*"
ollama serve
```

## 文件结构

- `manifest.json`：源 Chrome Manifest V3 配置。
- `scripts/build-extension.js`：Chrome 和 Firefox 扩展产物构建脚本。
- `background.js`：后台网络与模型请求逻辑。
- `chat.html`：独立标签页聊天界面。
- `styles.css` 和 `src/styles/` 是样式入口及页面框架、设置、聊天和侧边栏的响应式样式。
- `popup.js` 是工作台状态与界面入口。
- `src/` 包含流式请求、Markdown、预设、界面文案和工作台共享模块。
- `chrome-store/`：Chrome 商店文案、隐私、审核和发布资料。
