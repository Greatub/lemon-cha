const ModelParameters = (() => {
  const MAX_OUTPUT = 128000;

  function number(value, fallback, min, max) {
    const parsed = value === "" || value === null || value === undefined ? NaN : Number(value);
    return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
  }

  function profile(config) {
    let host = "";
    try { host = new URL(config.endpoint || config.baseUrl).hostname; } catch { /* Custom URLs are validated before sending. */ }
    const model = String(config.modelName || config.model || "");
    const result = { outputField: "max_tokens", maxOutput: MAX_OUTPUT, contextWindow: null, temperatureMax: 2, thinking: "prompt", retired: false };
    if (config.apiFormat === "ollama" || config.provider === "ollama") return { ...result, thinking: "ollama" };
    if (host === "api.deepseek.com") {
      result.retired = ["deepseek-chat", "deepseek-reasoner"].includes(model);
      if (/^deepseek-(?:flash|v4-(?:flash|pro))(?:-|$)/.test(model)) {
        result.thinking = "deepseek";
        result.contextWindow = 1000000;
      }
    } else if (host === "api.moonshot.ai" || host === "api.moonshot.cn") {
      result.retired = /^kimi-k2-(?:0711|0905|turbo)-preview$/.test(model);
      if (["kimi-k3", "kimi-k3.1-pro", "kimi-k3.1-pro-highspeed"].includes(model)) {
        result.thinking = "kimi-required";
        result.preserveReasoning = true;
        result.fixedTemperature = 1;
        result.contextWindow = 1000000;
      } else if (/^kimi-k2\.7-code(?:-|$)/.test(model)) {
        result.thinking = "kimi-required-legacy";
        result.preserveReasoning = true;
        result.fixedTemperature = 1;
        result.contextWindow = 262144;
      } else if (model === "kimi-k2.6") {
        result.thinking = "kimi";
        result.fixedTemperature = config.thinkingEnabled ? 1 : 0.6;
        result.contextWindow = 262144;
      }
    } else if (host === "api.openai.com") {
      result.outputField = "max_completion_tokens";
      result.retired = /^(?:gpt-4o-mini|gpt-4\.1-mini|gpt-5-mini)(?:-|$)/.test(model);
      if (model === "gpt-6.1-terra") {
        result.thinking = "openai";
        result.omitTemperature = true;
        result.contextWindow = 1050000;
      }
      if (/^gpt-4o-mini(?:-|$)/.test(model)) { result.maxOutput = 16384; result.contextWindow = 128000; }
      if (/^gpt-4\.1(?:-|$)/.test(model)) { result.maxOutput = 32768; result.contextWindow = 1047576; }
      if (["o3", "o3-mini", "o4-mini", "gpt-5", "gpt-5-mini", "gpt-5-nano"].includes(model.replace(/-\d{4}-\d{2}-\d{2}$/, ""))) {
        result.thinking = "openai-required";
        result.omitTemperature = true;
      }
    } else if (host === "api.groq.com") {
      result.outputField = "max_completion_tokens";
      if (model === "llama-3.3-70b-versatile") { result.maxOutput = 32768; result.contextWindow = 131072; }
    } else if ((host === "dashscope.aliyuncs.com" || host === "dashscope-intl.aliyuncs.com" || host.endsWith(".maas.aliyuncs.com"))
        && model === "qwen-plus") {
      result.temperatureMax = 1.9;
      result.thinking = "qwen";
    }
    return result;
  }

  function requiresThinking(config) {
    return ["kimi-required", "kimi-required-legacy", "openai-required"].includes(profile(config).thinking);
  }

  function normalize(config) {
    const p = profile(config);
    const thinkingEnabled = requiresThinking(config) || Boolean(config.thinkingEnabled);
    return {
      ...config,
      temperature: p.fixedTemperature ?? number(config.temperature, 0.7, 0, p.temperatureMax),
      maxTokens: Math.floor(number(config.maxTokens, 2048, 1, p.maxOutput)),
      historyLimit: Math.floor(number(config.historyLimit, 12, 1, 30)),
      thinkingEnabled
    };
  }

  function temperatureManaged(config) {
    const p = profile(config);
    return p.fixedTemperature !== undefined || p.omitTemperature || (p.thinking === "deepseek" && config.thinkingEnabled);
  }

  function requestParameters(config) {
    const c = normalize(config);
    const p = profile(c);
    const parameters = { [p.outputField]: c.maxTokens };
    if (!temperatureManaged(c)) parameters.temperature = c.temperature;
    if (p.thinking === "deepseek" || p.thinking === "kimi") parameters.thinking = { type: c.thinkingEnabled ? "enabled" : "disabled" };
    if (p.thinking === "openai") parameters.reasoning_effort = c.thinkingEnabled ? "low" : "none";
    if (p.thinking === "qwen") parameters.enable_thinking = c.thinkingEnabled;
    if (p.thinking === "kimi-required" || p.thinking === "openai-required") parameters.reasoning_effort = "low";
    return parameters;
  }

  function selectTurns(messages, limit) {
    const visible = messages.filter((message) => message.role === "user" || message.role === "assistant");
    const starts = visible.flatMap((message, index) => message.role === "user" ? [index] : []);
    const rounds = Math.floor(number(limit, 12, 1, 30));
    return starts.length ? visible.slice(starts[Math.max(0, starts.length - rounds)]) : [];
  }

  function wireMessages(messages, config) {
    const keepReasoning = profile(config).preserveReasoning;
    return messages.map(({ role, content, reasoning_content }) => ({
      role, content,
      ...(keepReasoning && role === "assistant" && reasoning_content ? { reasoning_content } : {})
    }));
  }

  function fitContext(messages, config) {
    const c = normalize(config);
    const window = profile(c).contextWindow;
    if (!window) return messages;
    // UTF-8 bytes provide a conservative estimate; providers remain the authority on token counts.
    const encoder = new TextEncoder();
    const size = (message) => encoder.encode(String(message.content || "") + String(message.reasoning_content || "")).length + 16;
    const budget = window - c.maxTokens - 1024;
    const system = messages.filter((message) => message.role === "system");
    const conversation = messages.filter((message) => message.role !== "system");
    const sizes = conversation.map(size);
    let total = system.reduce((sum, message) => sum + size(message), 0)
      + sizes.reduce((sum, bytes) => sum + bytes, 0);
    if (total <= budget) return [...system, ...conversation];
    for (let index = 1; index < conversation.length; index += 1) {
      total -= sizes[index - 1];
      if (conversation[index].role === "user" && total <= budget) {
        return [...system, ...conversation.slice(index)];
      }
    }
    throw new RangeError("contextLimitExceeded");
  }

  return { number, profile, normalize, requiresThinking, temperatureManaged, requestParameters, selectTurns, wireMessages, fitContext };
})();

if (typeof module !== "undefined") module.exports = ModelParameters;
