# lemon cha 开发交接

更新日期：2026-11-29（Asia/Shanghai）。本文件是当前交接入口；[旧审阅文档](docs/handoff-archive-2026-11-19.md)仅供追溯，其中大量“待修复”项已完成，不能作为当前缺陷列表直接执行。

## 当前发布状态

- 项目：Chrome AI 聊天扩展 lemon cha，原生 HTML/CSS/JS，零第三方运行时依赖；遵循 `AGENTS.md` 与 `docs/design.md`。
- 版本：源码与 Chrome ZIP 均为 0.2.8，发布分支 `codex/release-0.2.8`；GitHub 发布入口：[Release v0.2.8](https://github.com/Greatub/lemon-cha/releases/tag/v0.2.8)，附件与商店使用相同 ZIP。
- 2026-11-29 已确认商店公开版为 0.2.7；商店已接收 0.2.8 ZIP 与五张新截图，并显示“Your extension was submitted for review”；已启用审核通过后自动发布。公开页需等待审核完成。
- ZIP：`dist/lemon-cha-extension-0.2.8.zip`，3,263,928 bytes，14 个运行文件，SHA-256 `aff752d978dd664b3f1683b04fe52ab990f59eaf16de4fb3227a5c1a685a58a2`。逐文件匹配本次构建；无新增权限，敏感信息扫描未发现密钥、邮箱、个人路径或测试凭据。
- [0.2.8 发布记录](chrome-store/release/0.2.8.md)、[发布清单](chrome-store/release/release-checklist.md)。Firefox 暂不推进，仅发布 Chrome 包。

## 本次已完成

- 侧栏直接提供总结、代码审查、问题排查、改写、计划及自定义预设快捷入口，折叠后仅显示图标。
- 输入框内以轻量圆角预设标签显示选中状态；底色随内容收拢，右侧“×”仅取消预设，不清空输入文字。
- 标签支持展开提示词，箭头复用 AppIcon；标签与取消按钮共用悬停、聚焦、按下反馈；标签和预览使用次级文字色。
- 选择、切换、取消预设保留输入与输入框高度；窄屏长标签单行省略。主动展开提示词及长文本自动增高仍可改变高度。
- 八语言预设名称、短输入提示及任务指令优化；完整提示词只在发送时与输入组合。
- 每条用户消息保存发送时预设快照；预设之后修改或删除，历史上下文与重新生成仍沿用当次指令。
- 模型列表显示服务实际配置名称；不再从当前服务临时生成重复自定义条目，独立自定义接口和密钥保留；支持旧 endpoint/model 字段。

## 项目与商店截图

五张 0.2.8 截图已生成并逐张审核，统一放在 `chrome-store/assets/screenshots/`，两个 README 共用。主对话、预设预览、翻译、模型设置和 Side Panel 均使用虚构内容，API Key 为空。全部为 1280×800 RGB JPEG，满足后台最多五张的要求。Side Panel 为真实 400px 界面与虚构阅读页的组合示意，不代表自动读取网页。

旧 `chrome-store/Untitled-1.png` / `Untitled-2.png` 已由有描述性文件名的新图替代，历史版本可从 Git 追溯。已按用户确认移除两张旧截图并上传五张新图，后台预览与保存成功；v2 图标、小封面和标题图保留。

下次有界面变化时应同步更新截图、README 与商店素材，不能只更新 ZIP。

## 0.2.8 模型参数实施进展

当前发布分支 `codex/release-0.2.8`。原审核记录见 [模型预设参数审核](docs/model-preset-audit-2026-11-26.md)，以下为本地已实施内容。

- 0.2.8 验证：38 个 Node 测试通过；独立临时 Chrome 验证 20 项参数界面/迁移行为及桌面、400px 布局，未使用真实密钥。
- 新共享纯模块 `src/model-parameters.js` 用于界面、后台及回归测试；无新框架、依赖或权限。
- 新配置默认 DeepSeek `deepseek-flash`、OpenAI `gpt-6.1-terra`、Kimi `kimi-k3.1-pro`；Kimi 默认输出预算 8192，其余保留普通聊天的 2048。旧配置按原服务归档，保留接口、密钥、型号及合法温度 0。
- 官方 DeepSeek、当前 OpenAI 默认、已识别 Qwen/Kimi 使用原生推理参数；固定温度/强制推理模型给出说明。未知网关不按模型名称冒充官方服务。
- 当前 Kimi K3 与旧 OpenAI 强制推理型号采用低推理强度；Kimi K3 多轮请求保留返回的 reasoning_content。新 OpenAI 默认关闭时显式发送 none，开启时 low。
- `max_tokens` / `max_completion_tokens` 按官方接口映射；前后台统一有限数值和应用上限，已知模型另设输出上限。标题/健康检查复用规则且使用独立较小预算。
- 上下文按用户轮次保留完整问答；已知窗口采用保守 UTF-8 字节预算并保留系统提示词及最新输入。达到输出上限会保存结束原因并提示。
- Ollama 开关显式发送 true/false，并保留不支持 think 时的一次降级；尚未实现 `/api/show` 动态能力发现，不能保证所有本地型号都支持关闭推理。

下一步仍需：真实授权账户验证、未知网关/更多型号能力扩充、区域端点选择、按实际服务器能力修订窗口上限，以及后续界面变化时同步更新截图。新默认模型的可用性和费用取决于用户账户；本次未进行付费调用。

## 尚未修复 / 不要误认为已完成

- 用户发送短文本 test 时出现 `<ds_safety>…</ds_safety>Safe`：已核查插件不生成该串，并找到 DeepSeek 类似上游报告；尚未捕获用户这次原始响应，也未实现过滤或重试。单纯删除标记不能恢复已经中断的正文。未来修复须兼顾流式跨块、正常代码示例、历史与再次发送，避免无差别删除用户文本。
- JSON 备份、手动连接测试入口保留现状，不借本次任务增加或删除入口。
- 无 API 联网搜索开关；不要把服务商现在支持搜索等同于插件已经接入工具调用。
- 不推进 Firefox、架构整体重写或新增权限；右键菜单、模块化、存储分片属于后续独立任务。

## 验证与工作区约束

- v0.2.7 发布前：lint、typecheck、28 个 Node 测试、Chrome build、ZIP 内容/摘要校验通过。
- 独立临时 Chrome 验证过八语言预设、取消/预览、键盘/鼠标反馈、桌面与 320/400px 侧栏、高度稳定、模型列表去重与独立配置切换。
- 未进行真实付费服务请求或本地 Ollama 实机测试；不要将 fixture 模拟切换描述为所有服务实测通过。
- 每次开始检查 git 分支与状态，使用 `codex/` 功能分支；不得直接在 main 开发。发布须保证源码、manifest 版本、Release ZIP 与商店包一致。
- 交接文档在本地保留；本次参数实施分支为 `codex/model-parameters-0.2.8`，未主动推送或上传。
- 工作区另有两张中文文件名历史 PNG，未跟踪且未包含在发布 ZIP。本地 dist 中仍可见旧 ZIP；不要把过去的清理意图当作已经清理完成，也不要擅自删除。
- 打开 Chrome 商店时若要求重新登录，由用户自行输入密码及完成验证；不要索要密码或从浏览器资料提取密钥。

常用检查：

```sh
pnpm --config.verify-deps-before-run=ignore --config.update-notifier=false run lint
pnpm --config.verify-deps-before-run=ignore --config.update-notifier=false run typecheck
pnpm --config.verify-deps-before-run=ignore --config.update-notifier=false run test
pnpm --config.verify-deps-before-run=ignore --config.update-notifier=false run build:chrome
```

旧 handoff 的 SSE/Ollama 提示词/多语言/Side Panel/多视图同步等问题已有实现或测试覆盖。后续任务以当前源码和本次审核证据为准，避免重复回滚或重新实现。
