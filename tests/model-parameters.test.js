const assert = require("node:assert/strict");
const { test } = require("node:test");
const M = require("../src/model-parameters.js");
const deepseek = { endpoint: "https://api.deepseek.com/chat/completions", model: "deepseek-flash", maxTokens: 2048, temperature: 0 };

test("known native thinking switches are explicit, and gateways keep the compatible protocol", () => {
  assert.deepEqual(M.requestParameters(deepseek), { max_tokens: 2048, temperature: 0, thinking: { type: "disabled" } });
  assert.deepEqual(M.requestParameters({ ...deepseek, thinkingEnabled: true }), { max_tokens: 2048, thinking: { type: "enabled" } });
  assert.deepEqual(M.requestParameters({ ...deepseek, endpoint: "https://gateway.test/v1/chat/completions" }), { max_tokens: 2048, temperature: 0 });
  const qwen = { ...deepseek, endpoint: "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions", model: "qwen-plus", temperature: 2 };
  assert.equal(M.requestParameters(qwen).temperature, 1.9);
  assert.equal(M.requestParameters(qwen).enable_thinking, false);
});

test("fixed-temperature Kimi models omit unsupported sampling and preserve native reasoning history", () => {
  const kimi = { ...deepseek, endpoint: "https://api.moonshot.ai/v1/chat/completions", model: "kimi-k3.1-pro" };
  assert.equal(M.normalize(kimi).thinkingEnabled, true);
  assert.equal(M.normalize(kimi).temperature, 1);
  assert.deepEqual(M.requestParameters(kimi), { max_tokens: 2048, reasoning_effort: "low" });
  const messages = [{ role: "assistant", content: "Answer", reasoning_content: "Prior reasoning" }];
  assert.equal(M.wireMessages(messages, kimi)[0].reasoning_content, "Prior reasoning");
  assert.equal(M.wireMessages(messages, deepseek)[0].reasoning_content, undefined);
});

test("output fields and limits follow the endpoint and model; finite numeric values are enforced", () => {
  const openai = { ...deepseek, endpoint: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini", maxTokens: 999999 };
  assert.deepEqual(M.requestParameters(openai), { max_completion_tokens: 16384, temperature: 0 });
  assert.equal(M.normalize({ ...deepseek, maxTokens: Infinity }).maxTokens, 2048);
  assert.equal(M.normalize({ ...deepseek, maxTokens: -10 }).maxTokens, 1);
  assert.equal(M.normalize({ ...deepseek, temperature: "" }).temperature, 0.7);
  assert.equal(M.normalize({ ...deepseek, historyLimit: Infinity }).historyLimit, 12);
});

test("context counts user turns and never starts with an orphan assistant", () => {
  const messages = [{ role: "assistant", content: "orphan" }];
  for (let i = 0; i < 12; i++) messages.push({ role: "user", content: String(i) }, { role: "assistant", content: "reply" });
  messages.push({ role: "user", content: "next" });
  const context = M.selectTurns(messages, 12);
  assert.equal(context.length, 23);
  assert.equal(context[0].role, "user");
  assert.equal(context[0].content, "1");
  assert.deepEqual(M.selectTurns(messages, 1), [messages.at(-1)]);
  assert.deepEqual(M.selectTurns([{ role: "assistant", content: "alone" }], 12), []);
});

test("context budgeting drops complete old turns and rejects oversized current input without mutation", () => {
  const config = { endpoint: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini", maxTokens: 16384 };
  const messages = [{ role: "system", content: "Keep this" }, { role: "user", content: "a".repeat(110000) }, { role: "assistant", content: "old answer" }, { role: "user", content: "b".repeat(2000) }];
  const reduced = M.fitContext(messages, config);
  assert.deepEqual(reduced, [messages[0], messages[3]]);
  assert.equal(messages.length, 4);
  assert.throws(() => M.fitContext([{ role: "user", content: "x".repeat(128000) }], config), /contextLimitExceeded/);
});

test("the current OpenAI default has explicit reasoning off/on and omits model-managed temperature", () => {
  const config = { ...deepseek, endpoint: "https://api.openai.com/v1/chat/completions", model: "gpt-6.1-terra" };
  assert.deepEqual(M.requestParameters(config), { max_completion_tokens: 2048, reasoning_effort: "none" });
  assert.equal(M.requestParameters({ ...config, thinkingEnabled: true }).reasoning_effort, "low");
});
