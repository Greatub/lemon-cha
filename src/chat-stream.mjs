export function createChatStreamRequest({ extensionApi, state, t }) {
  function requestChatCompletionStream(config, messages, onDelta) {
    return new Promise((resolve, reject) => {
      const port = extensionApi.runtime.connect({ name: "llm-stream" });
      state.activePort = port;

      port.onMessage.addListener((message) => {
        if (message?.type === "delta" || message?.type === "reasoning") {
          onDelta(message.content || "", message.type);
          return;
        }

        if (message?.type === "done") {
          state.activePort = null;
          port.disconnect();
          resolve(message.meta || null);
          return;
        }

        if (message?.type === "aborted") {
          state.activePort = null;
          port.disconnect();
          reject(new DOMException(t("stoppedGeneration"), "AbortError"));
          return;
        }

        if (message?.type === "error") {
          state.activePort = null;
          port.disconnect();
          reject(new Error(message.error || t("backendFailed")));
        }
      });

      port.onDisconnect.addListener(() => {
        if (state.activePort === port) {
          state.activePort = null;
          reject(new Error(t("backendFailed")));
        }
      });

      port.postMessage({
        type: "llm:chat:stream",
        payload: {
          config,
          messages
        }
      });
    });
  }

  return requestChatCompletionStream;
}
