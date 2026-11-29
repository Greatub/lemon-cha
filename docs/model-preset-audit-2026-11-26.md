# 模型服务预设与参数审核

审核日期：2026-11-26。基线：v0.2.7 / `075a030`。本次只审核并提供建议，没有修改运行代码、现有配置或已发布安装包。

## 实施更新：0.2.8 本地开发版

用户随后已授权实施。新版新增共享参数模块、更新三家新配置默认型号、保留旧配置、适配原生思考与输出字段、修复温度 0 及上下文轮次、增加保守上下文预算和输出截断提示。以下审计表仍保留 v0.2.7 基线的原始发现，已完成项以根目录 HANDOFF 的 0.2.8 进展为准。

新增默认 OpenAI 模型依据：[GPT-6.1 Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra)。Chat Completions 支持 none/low 等推理强度，项目关闭思考时显式使用 none，开启时使用 low；不发送由模型管理的温度。Kimi 当前强制推理型号使用 low 并保留其历史推理字段；Ollama 动态能力发现和全部服务真实账户验证仍待完成。

## 结论与边界

当前实现将“服务商 + 默认模型 + 通用采样参数”放在一起，缺少按模型区分的能力约束。最高优先级是模型生命周期和真实推理参数适配，其次才是调节默认数值。

证据分为源码确认、官方文档确认、产品建议三类。未使用真实 API Key 请求服务商；公开目录存在不代表所有账号都有调用权限。外部文档动态变化，实施前须复核。

## 当前参数

| 参数 | 当前值 / 实现 | 评价 |
| --- | --- | --- |
| Temperature | 默认 0.7，前后台统一限制在 0–2 | 普通对话的保守起点；不能作为所有模型的强制参数 |
| 最大输出 | 默认 2048；输入控件 128–128000；JS 仅约束至少 1 | 界面与实际校验不一致；没有模型输出上限或上下文预算校验 |
| 上下文 | 默认 12，控件称“轮数” | 实际按 user/assistant 消息条数截取；可能从 assistant 开始 |
| 记忆 | 默认开启，按服务配置保存 | 合理；仍应按完整对话对和 token 预算截取 |
| 系统提示词 | 默认空字符串，按服务保存 | 合理；默认回答语言另行注入系统消息 |
| 默认提示词预设 | 默认不绑定，按服务保存 | 合理；保持显式可取消和发送快照 |
| 思考开关 | 默认关闭，保存为全局设置 | 多数远程接口仅增加“充分分析”的 system 文本，不控制服务端开关；Ollama 仅开启时传 `think:true` |
| 回答语言 | 默认 zh-CN，独立于界面语言 | 属于产品取舍；非中文界面用户也可能默认收到中文，应让首次设置清楚展示 |

源码定位：`popup.js` 的 `DEFAULT_SETTINGS`、`defaultModelConfigForPreset`、`getActiveConfig`、`saveCurrentModelConfig`、`serializeContextMessages`；`background.js` 的 `normalizeConfig`、`callCustomApi`、`streamCustomApi`、`createOllamaChatBody`、`prepareMessages`。

## 服务与默认模型逐项审核

| 服务 | 当前默认模型 | 审核及建议 |
| --- | --- | --- |
| DeepSeek | `deepseek-chat` | P0：官方公告规定旧别名在 2026-07-24 后停用；当前 Chat API 列出 `deepseek-flash`、`deepseek-v4-pro`。应验证官方 `/models` 后更新新安装默认值，并提供旧配置迁移提示。先适配 `thinking` / `reasoning_effort`，避免只换模型名导致推理模式与界面不符。[公告](https://api-docs.deepseek.com/news/news260424/)、[当前接口](https://api-docs.deepseek.com/api/create-chat-completion/) |
| OpenAI | `gpt-4o-mini` | 官方模型页已标记相关快照 Deprecated；应核对账号可用模型与退役计划后选择新的轻量默认模型。该页记录输出上限 16384，而界面允许 128000，需按模型限制。更新推理型号前适配 `max_completion_tokens`；不能统一发送 `max_tokens`。[模型页](https://developers.openai.com/api/docs/models/gpt-4o-mini)、[Chat 参数](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) |
| Qwen / DashScope | `qwen-plus` | 官方仍有该模型系列；应保留经济型定位并允许用户选择。区域及工作空间域名要与 API Key 对应，旧固定北京域名不能代表所有用户。兼容接口温度范围为 `[0,2)`，当前控件允许 2 会有兼容风险；推理模式应按型号设置。[模型说明](https://www.alibabacloud.com/help/en/model-studio/qwen-plus)、[域名与区域](https://www.alibabacloud.com/help/en/model-studio/compatibility-of-openai-with-dashscope)、[参数](https://www.alibabacloud.com/help/en/model-studio/qwen-api-via-openai-chat-completions) |
| Kimi | `kimi-k2-0711-preview` | P0：官方当前目录将此型号列为 Deprecated。先验证可用稳定型号和账户权限；不要直接把默认值换成 K3 后继续发送统一 temperature=0.7。官方 K3 参数说明固定温度为 1.0，不接受其他温度，且通过 `reasoning_effort` 控制推理强度。[型号目录](https://platform.kimi.ai/docs/models)、[参数对照](https://platform.kimi.ai/docs/api/models-overview) |
| SiliconFlow | `deepseek-ai/DeepSeek-V3` | 当前值是较旧版本；官方入门示例已使用 V3.2，但这不能证明 V3 对所有账户已经下线。建议先查询账户模型列表，再决定新安装默认型号；不要套用 DeepSeek 官方站的别名或限制。此次详细 Chat 参数页抓取超时，未确认该型号当前完整上限。[官方示例](https://docs.siliconflow.cn/docs/userguide/capabilities/text-generation) |
| OpenRouter | `deepseek/deepseek-chat` | 该 ID 在 OpenRouter 仍对应 V3，并有模型/供应商信息，不能因 DeepSeek 官方旧别名退役就判断此 ID 失效。保留或更新均应作为明确产品选择，并读取路由模型能力和供应商限制。[模型页](https://openrouter.ai/deepseek/deepseek-chat) |
| Groq | `llama-3.3-70b-versatile` | 官方仍提供型号页，标记 Enterprise，输出上限 32768；需核对普通账户权限，不能假定人人可用。官方示例使用 `max_completion_tokens`；温度 0 会映射为很小正数。[型号页](https://console.groq.com/docs/model/llama-3.3-70b-versatile)、[兼容说明](https://console.groq.com/docs/openai)、[文本生成](https://console.groq.com/docs/text-chat) |
| Ollama | `llama3.1` | 本地默认可保留，但应优先提供用户实际安装的模型列表。`num_predict` 控制输出，未设置 `num_ctx`，因此界面“12轮”不代表服务器一定保留这么多 token。开启思考传 true，关闭时省略会回到模型默认，不能保证关闭。能力应从 `/api/show` 读取。[Chat 接口](https://docs.ollama.com/api/chat) |

当前 URL 均来自 `MODEL_PRESETS`；除 Qwen 区域选择问题，不能仅凭公开 URL 判定账号鉴权或模型调用必定成功。切换域名应沿用现有按站点授权，不新增无条件全站权限。

## 源码确认的优先修复项

### P0 — 生命周期与真实参数映射

1. 更新陈旧默认型号前，建立最小能力表，按服务/型号记录温度是否可设、输出字段、输出上限及思考控制方式。不要引入新框架。
2. 远程请求当前总是发送 `temperature` 和 `max_tokens`。有些模型不支持可变温度或需要 `max_completion_tokens`。应按能力省略或映射字段；用户系统提示词不能替代原生推理开关。
3. DeepSeek 当前文档说明缺省 `thinking` 可能开启推理，当前界面“关闭”并未传 disabled；会出现界面与实际行为不一致。关闭时前端还会丢弃 reasoning 增量，用户可能只看到等待或不完整答案。
4. 更新默认模型仅影响新配置；旧配置、用户自定义网关及手工模型名应保留并提供明确迁移入口，不静默覆盖。

### P1 — 参数正确性与预算

1. `defaultModelConfigForPreset` 的旧自定义回退使用 `Number(state.settings.temperature) || 0.7`，会把合法的 0 当成缺失。影响未有独立 `modelConfigs.custom` 的旧配置路径；正常已保存配置的 0 不应笼统判定为都失效。建议用有限数值判断。
2. `serializeContextMessages` 使用 `.slice(-limit)`；12 是消息数，六组历史问答加一条新用户消息共 13 条时会截掉开头 user、留下 assistant。应决定“轮”还是“消息”的产品定义，并按完整对话对截取，再加 token 预算。
3. `maxTokens` 控件范围和 JS 实际保存范围不一致；应在表单保存、导入和后台入口共享校验，并按型号输出上限及剩余上下文限制。对于未知网关不臆测上限，给出明确手动设置。
4. Ollama 的关闭思考、默认行为、支持的值需按能力处理；保留现有 unsupported-think 一次降级逻辑，避免对本不支持该字段的模型反复报错。
5. 自动标题生成覆盖温度为 0.2，并沿用聊天最大输出预算；健康检查固定温度 0、max_tokens=1。两者应复用同一能力映射并使用独立、小且足够的输出预算，避免聊天可用但检查失败或标题无谓消耗大量推理预算。
6. 流式处理中没有向用户明确呈现 `finish_reason=length`。应保留结束原因并区分“完成”与“达到输出上限”，避免把被截断的回答当成正常完整回复。

## 建议默认策略（产品建议，不是服务商硬性标准）

| 场景 | 建议起点 | 说明 |
| --- | --- | --- |
| 普通非推理聊天 | 保留温度 0.7、输出 2048 | 优先控制延迟与消费；允许用户按任务提高输出预算 |
| 总结、翻译、代码审查 | 可在明确需要时试温度 0.2–0.4；输出 2048–4096 | 仅适用于可调温度的非推理模型。先提供建议，避免预设悄悄覆盖用户保存参数 |
| 长代码或规划 | 用户主动选择 4096–8192 输出 | 先检查模型上限和上下文余量，不全局提高默认值 |
| 原生推理模型 | 默认遵循服务商能力；固定参数省略；输出与推理预算单独理解 | 2048 可能被推理消耗，不能保证足够可见文本；以实际型号约束和任务测试确定 |
| 未知自定义服务 | 保留用户明确参数，并提供自动/手动选择 | 不仅凭模型名包含某个字符串就判断服务商或参数协议 |

## 实施与验证顺序

1. 先补请求体测试：普通对话、翻译、流式、非流式、标题、连接检查都使用同一能力映射；覆盖温度 0、固定温度、输出字段转换、显式开启/关闭推理。
2. 修正上下文计数与完整问答边界，验证含 preset snapshot 的长历史及输出预算。
3. 用授权的测试账户逐服务完成模型列表、短对话、较长输出、停止与重生成测试；Ollama 用实际安装型号及 `/api/show` 校验。
4. 执行 lint、typecheck、test、Chrome build。更新型号若只改预设，不强制迁移原有配置。
5. 更新商店截图后再准备下次版本包。当前已发布 v0.2.7 与待审包不得直接覆盖。
