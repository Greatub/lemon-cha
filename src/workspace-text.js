const WorkspaceText = (() => {
  const NATIVE_LANGUAGE_NAMES = {
    "zh-CN": "简体中文",
    "zh-TW": "繁體中文",
    "en-US": "English",
    "ja-JP": "日本語",
    "ko-KR": "한국어",
    "fr-FR": "Français",
    "es-ES": "Español",
    "de-DE": "Deutsch"
  };

  function estimateTokens(text) {
    const value = String(text || "").trim();
    if (!value) return 0;
    const cjk = (value.match(/[\u4e00-\u9fff]/g) || []).length;
    const words = (value.replace(/[\u4e00-\u9fff]/g, " ").match(/[A-Za-z0-9_]+/g) || []).length;
    return Math.max(1, Math.ceil(cjk * 0.6 + words * 1.3));
  }

  function languageName(language) {
    return Object.hasOwn(NATIVE_LANGUAGE_NAMES, language) ? NATIVE_LANGUAGE_NAMES[language] : "";
  }

  return { estimateTokens, languageName };
})();

if (typeof module !== "undefined") module.exports = WorkspaceText;
