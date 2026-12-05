# lemon cha 开发交接

更新于 2026-12-05（Asia/Shanghai）。当前进度以本页为准，历史审阅可在 [11 月 19 日交接归档](docs/handoff-archive-2026-11-19.md) 查阅。

## 当前发布状态

- lemon cha 使用原生 HTML、CSS 和 JavaScript，支持构建 Chrome 和 Firefox 扩展。开发遵循 `AGENTS.md` 和 `docs/design.md`。
- `package.json`、`manifest.json` 和两套构建均为 **0.2.10**，发布分支为 `codex/release-0.2.10`。0.2.9 为此前的本地准备版。0.2.10 的 ZIP、校验摘要和发布状态见 [发布记录](chrome-store/release/0.2.10.md)。
- **2026-12-05**，Chrome 商店确认收到 0.2.10 安装包和五张新截图的审核提交。已启用审核通过后自动发布，提交前后台显示公开版本为 0.2.8。源码已通过 [PR #10](https://github.com/Greatub/lemon-cha/pull/10) 合入 `main`，相同 ZIP 见 [GitHub Release v0.2.10](https://github.com/Greatub/lemon-cha/releases/tag/v0.2.10)。
- 2026-11-29 提交 0.2.8 时，商店公开页显示 0.2.7。商店已接收 0.2.8 ZIP 和五张截图，并启用审核通过后自动发布。历史详情见 [0.2.8 发布记录](chrome-store/release/0.2.8.md) 和 [发布清单](chrome-store/release/release-checklist.md)。

## 0.2.10 第一、第二阶段

- **预设空间**：侧栏固定显示「新建对话」和「翻译」，其他预设按聊天记录中的发送次数取前三位。首次使用展示总结、代码审查和问题排查。输入框移除独立的预设标签和展开面板，预设统一从下拉菜单选择或取消。
- **侧栏搜索**：搜索位于设置上方，展开时显示搜索框，折叠时显示放大镜并保留查询。常用预设标题与折叠分隔线占用相同行高。
- **数据与模型**：多窗口保存以落盘快照更新基线，同一模型配置按字段合并。统一 Ollama 请求路径和本地 Origin 匹配，流式统计优先采用服务端用量。模型设置可在保存前检查连接和刷新 Ollama 模型列表。
- **备份与错误反馈**：「数据与重置」提供 JSON 导出、导入，导出移除 API Key，导入覆盖前要求确认。按钮沿用设置页的图标与文字，左侧导出、右侧导入。对话错误持续显示，可按场景进入模型设置或重试。
- **流式阅读与键盘**：已完成的 Markdown 块复用节点，保留选区和代码块滚动位置。支持嵌套列表、引用、标题、删除线和代码块自动换行。下拉框支持方向键、`Home`、`End` 和 `Enter`，会话和文件夹支持行内重命名，危险操作使用应用内确认框。
- **工程与性能**：词典、预设、Markdown、流式请求、下拉框及确认框拆为原生模块；CSS 拆分为页面框架、设置、聊天和侧边栏样式。构建与校验共用 Manifest 逻辑，CSS 校验支持嵌套规则。搜索防抖、SVG 模板缓存和线性上下文裁剪已接入。旧 Ollama 代理仅向扩展来源返回 CORS 授权，限制请求体为 2 MiB。

验收通过 Chrome 和 Firefox lint、语法检查、48 项 Node 测试及双端构建。隔离 Chrome 验证了键盘操作、行内重命名、确认框、流式选区与滚动、JSON 备份恢复以及 1280px 和 400px 布局。连接与代理测试使用本地模拟服务。真实 Ollama 模型、Firefox 运行时和原生侧边栏容器仍待验证。

## 0.2.8 已有能力

- 侧栏直接提供总结、代码审查、问题排查、改写、计划及自定义预设快捷入口，折叠后仅显示图标。
- 输入框内以轻量圆角预设标签显示选中状态；底色随内容收拢，右侧“×”仅取消预设，不清空输入文字。
- 标签支持展开提示词，箭头复用 AppIcon；标签与取消按钮共用悬停、聚焦、按下反馈；标签和预览使用次级文字色。
- 选择、切换、取消预设保留输入与输入框高度；窄屏长标签单行省略。主动展开提示词及长文本自动增高仍可改变高度。
- 八语言预设名称、短输入提示及任务指令优化；完整提示词只在发送时与输入组合。
- 每条用户消息保存发送时预设快照；预设之后修改或删除，历史上下文与重新生成仍沿用当次指令。
- 模型列表显示服务实际配置名称；不再从当前服务临时生成重复自定义条目，独立自定义接口和密钥保留；支持旧 endpoint/model 字段。

## 项目与商店截图

五张 0.2.10 截图放在 `chrome-store/assets/screenshots/`，两个 README 共用。截图展示主对话、预设选择、翻译、模型设置及 Side Panel 布局。全部为 1280×800 RGB JPEG，使用虚构内容，API Key 为空。Side Panel 图将 400px 的扩展界面与虚构阅读页组合展示。

旧 `chrome-store/Untitled-1.png` / `Untitled-2.png` 已由有描述性文件名的新图替代，历史版本可从 Git 追溯。已按用户确认移除两张旧截图并上传五张新图，后台预览与保存成功；v2 图标、小封面和标题图保留。

下次有界面变化时应同步更新截图、README 与商店素材，不能只更新 ZIP。

## 0.2.8 模型参数实施进展

历史发布分支为 `codex/release-0.2.8`。原审核记录见 [模型预设参数审核](docs/model-preset-audit-2026-11-26.md)。

- 0.2.8 验证：38 个 Node 测试通过；独立临时 Chrome 验证 20 项参数界面/迁移行为及桌面、400px 布局，未使用真实密钥。
- 新共享纯模块 `src/model-parameters.js` 用于界面、后台及回归测试；无新框架、依赖或权限。
- 新配置默认 DeepSeek `deepseek-flash`、OpenAI `gpt-6.1-terra`、Kimi `kimi-k3.1-pro`；Kimi 默认输出预算 8192，其余保留普通聊天的 2048。旧配置按原服务归档，保留接口、密钥、型号及合法温度 0。
- 官方 DeepSeek、当前 OpenAI 默认、已识别 Qwen/Kimi 使用原生推理参数；固定温度/强制推理模型给出说明。未知网关不按模型名称冒充官方服务。
- 当前 Kimi K3 与旧 OpenAI 强制推理型号采用低推理强度；Kimi K3 多轮请求保留返回的 reasoning_content。新 OpenAI 默认关闭时显式发送 none，开启时 low。
- `max_tokens` / `max_completion_tokens` 按官方接口映射；前后台统一有限数值和应用上限，已知模型另设输出上限。标题/健康检查复用规则且使用独立较小预算。
- 上下文按用户轮次保留完整问答；已知窗口采用保守 UTF-8 字节预算并保留系统提示词及最新输入。达到输出上限会保存结束原因并提示。
- Ollama 开关显式发送 true/false，并保留不支持 think 时的一次降级；尚未实现 `/api/show` 动态能力发现，不能保证所有本地型号都支持关闭推理。

下一步仍需：真实授权账户验证、未知网关/更多型号能力扩充、区域端点选择、按实际服务器能力修订窗口上限，以及后续界面变化时同步更新截图。新默认模型的可用性和费用取决于用户账户；本次未进行付费调用。

## 待处理项目

- 用户发送短文本 test 时出现 `<ds_safety>…</ds_safety>Safe`：已核查插件不生成该串，并找到 DeepSeek 类似上游报告；尚未捕获用户这次原始响应，也未实现过滤或重试。单纯删除标记不能恢复已经中断的正文。未来修复须兼顾流式跨块、正常代码示例、历史与再次发送，避免无差别删除用户文本。
- API 联网搜索、网页右键菜单、页面上下文、编辑历史消息后重新生成、按对话记忆未发送草稿及多自定义端点仍在待办。
- 高级模型覆盖、上下文占用提示、对话置顶、文件夹折叠记忆和浏览器全局快捷键待逐项确认，见 [优化交接](optimization-handoff.md)。

## 验证与工作区约束

- v0.2.7 发布前：lint、typecheck、28 个 Node 测试、Chrome build、ZIP 内容/摘要校验通过。
- 独立临时 Chrome 验证过八语言预设、取消/预览、键盘/鼠标反馈、桌面与 320/400px 侧栏、高度稳定、模型列表去重与独立配置切换。
- 未进行真实付费服务请求或本地 Ollama 实机测试；不要将 fixture 模拟切换描述为所有服务实测通过。
- 每次开始检查 git 分支与状态，使用 `codex/` 功能分支；不得直接在 main 开发。发布须保证源码、manifest 版本、Release ZIP 与商店包一致。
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
