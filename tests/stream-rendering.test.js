const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const popup = readFileSync(path.join(__dirname, "..", "popup.js"), "utf8");

test("the JSON download drops both API key fields without changing stored settings", async () => {
  const settings = {
    customApiKey: "fixture-legacy-key",
    modelConfigs: { custom: { apiKey: "fixture-model-key", model: "example" } }
  };
  let download;
  let exportChats;
  const start = popup.indexOf('els.exportChats?.addEventListener("click"');
  const end = popup.indexOf('els.importFile?.addEventListener("change"', start);
  runInNewContext(popup.slice(start, end), {
    state: { settings, conversations: [{ id: "test" }] },
    els: { exportChats: { addEventListener: (_event, callback) => { exportChats = callback; } } },
    document: { createElement: () => ({ click() {} }) },
    Blob,
    URL: { createObjectURL: (blob) => { download = blob; return "blob:backup"; }, revokeObjectURL() {} }
  });
  exportChats();
  assert.deepEqual(JSON.parse(await download.text()), {
    exportedAt: JSON.parse(await download.text()).exportedAt,
    settings: { modelConfigs: { custom: { model: "example" } } },
    conversations: [{ id: "test" }]
  });
  assert.equal(settings.customApiKey, "fixture-legacy-key");
  assert.equal(settings.modelConfigs.custom.apiKey, "fixture-model-key");
});

test("a started code fence is previewed while streaming and closed fences still render normally", async () => {
  const { splitMarkdownCodeBlocks: split } = await import("../src/markdown.mjs");
  const opening = "Intro\n```js\nconst x = 1;";
  assert.deepEqual(structuredClone(split(opening, true)), [
    { type: "text", text: "Intro" },
    { type: "code", lang: "js", code: "const x = 1;" }
  ]);
  assert.deepEqual(structuredClone(split(opening)), [{ type: "text", text: opening }]);
  assert.equal(split(opening + "\n```").at(-1).code.trim(), "const x = 1;");
});

test("streaming only commits complete paragraphs and closed fences", async () => {
  const { stableMarkdownLength } = await import("../src/markdown.mjs");
  const paragraph = "Complete paragraph\n\n";
  const code = "```js\nconst one = 1;\n\nconst two = 2;\n";
  assert.equal(stableMarkdownLength(paragraph + code), paragraph.length);
  const closed = paragraph + code + "```";
  assert.equal(stableMarkdownLength(closed + "\nNext paragraph"), closed.length);
  assert.equal(stableMarkdownLength("First line\r\n\r\nSecond line"), "First line\r\n\r\n".length);
});

test("streaming updates only the active assistant message and inserts reasoning as text", () => {
  const history = { textContent: "Earlier message" };
  const content = {
    children: [],
    replaceChildren() { this.children = []; }
  };
  let details = null;
  const assistant = {
    prepend(node) { details = node; },
    querySelector(selector) {
      return selector === ".message-content" ? content : details?.children[1];
    }
  };
  const messages = {
    scrollHeight: 480,
    scrollTop: 100,
    querySelector(selector) {
      assert.equal(selector, '.message.assistant[data-index="1"]');
      return assistant;
    }
  };
  const message = { role: "assistant", content: "Hello", reasoning: "<b>Plan</b>" };
  const conversation = { messages: [history, message] };
  let activeConversation = null;
  const context = {
    els: { messages },
    document: {
      createElement(tagName) {
        return { tagName, addEventListener() {}, append(...children) { this.children = children; } };
      }
    },
    t: () => "Think",
    reasoningPreferences: new WeakMap(),
    getActiveConversation: () => activeConversation,
    isMessagesNearBottom: () => true,
    updateScrollToBottomButton() {},
    renderMessageContent(node, answer, role, streaming) {
      node.children.push({ answer, role, streaming });
    }
  };
  const end = popup.indexOf("function createMessageMeta(");
  const start = popup.indexOf("function renderMessageBody(");
  const render = runInNewContext(`${popup.slice(start, end)}\nrenderStreamingMessage`, context);

  render(conversation, message);
  assert.equal(details, null);
  activeConversation = conversation;
  render(conversation, message);
  const originalDetails = details;
  assert.equal(details.tagName, "details");
  assert.equal(details.children[1].textContent, "<b>Plan</b>");
  assert.equal(content.children[0].answer, "Hello");
  assert.equal(content.children[0].streaming, true);
  assert.equal(messages.scrollTop, messages.scrollHeight);
  assert.equal(history.textContent, "Earlier message");

  message.reasoning += " Continued";
  render(conversation, message);
  assert.equal(details, originalDetails);
  assert.equal(details.children[1].textContent, "<b>Plan</b> Continued");
});

test("saving a custom endpoint requests a single host and rejects a changed or denied grant", async () => {
  const input = { value: "https://api.example.test:8443/v1/chat/completions" };
  const notices = [];
  const requestedOrigins = [];
  let grant = () => true;
  const globals = {
    URL,
    els: { endpointInput: input, customFormatInput: { value: "openai" } },
    extensionApi: {
      permissions: {
        async request({ origins }) {
          requestedOrigins.push(...origins);
          return grant();
        }
      }
    },
    pushSystemMessage: (text) => notices.push(text),
    t: (key) => key
  };
  const start = popup.indexOf("function configuredEndpointHostPattern(");
  const end = popup.indexOf("async function withConversationEdit(");
  const request = runInNewContext(`${popup.slice(start, end)}\nrequestConfiguredEndpointPermission`, globals);
  assert.equal(await request(), true);
  grant = () => false;
  assert.equal(await request(), false);
  grant = () => {
    input.value = "https://changed.example.test/";
    return true;
  };
  assert.equal(await request(), false);
  assert.deepEqual(requestedOrigins, Array(3).fill("https://api.example.test/*"));
  assert.deepEqual(notices, ["endpointPermissionRequired", "endpointPermissionRequired"]);
});
