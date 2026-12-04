import { UI_TEXT } from "./src/ui-text.mjs";
import {
  MODEL_PRESETS, TRANSLATION_PROMPT_TEMPLATE, BUILT_IN_PROMPT_TEMPLATES,
  BUILT_IN_PROMPT_TEMPLATE_LOCALES, VISIBLE_BUILT_IN_PROMPT_TEMPLATES, topSidebarPresets
} from "./src/presets.mjs";
import { createMarkdownRenderer } from "./src/markdown.mjs";
import { createChatStreamRequest } from "./src/chat-stream.mjs";
import { createCustomSelects } from "./src/components/CustomSelect.mjs";
import { confirmWorkspaceAction } from "./src/components/WorkspaceConfirmation.mjs";

const renderMessageContent = createMarkdownRenderer({ t, createIcon, setTooltip, notify: pushSystemMessage });
const reasoningPreferences = new WeakMap();

const extensionApi = globalThis.browser || globalThis.chrome;
const workspaceStorage = WorkspaceStorage.create(extensionApi.storage.local, navigator.locks);
const SHARED_WORKSPACE_KEYS = ["settings", "conversations", "conversationFolders", "promptTemplates", "activeConversationId"];
let sharedWorkspaceReady = false;
let sharedWorkspaceRefreshId = 0;
let failedHistoryWrite = false;
let workspaceTab = null;
let isSidePanel = false;
let workspacePanelOpen = false;
let workspacePanelRevision = 0;
let workspacePanelBusy = false;

const DIRECT_OLLAMA_ENDPOINT = "http://127.0.0.1:11434/api/chat";
const LEGACY_OLLAMA_PROXY_ENDPOINT = "http://127.0.0.1:8787/api/chat";
const SUPPORTED_LANGUAGES = ["zh-CN", "zh-TW", "en-US", "ja-JP", "ko-KR", "fr-FR", "es-ES", "de-DE"];
const BROWSER_LANGUAGE_FALLBACKS = {
  en: "en-US",
  ja: "ja-JP",
  ko: "ko-KR",
  fr: "fr-FR",
  es: "es-ES",
  de: "de-DE"
};

function normalizeBrowserLanguage(language = "") {
  const normalized = String(language).replace("_", "-");
  const exactMatch = SUPPORTED_LANGUAGES.find((item) => item.toLowerCase() === normalized.toLowerCase());
  if (exactMatch) {
    return exactMatch;
  }

  const [base, region = ""] = normalized.toLowerCase().split("-");
  if (base === "zh") {
    return ["tw", "hk", "mo"].includes(region) ? "zh-TW" : "zh-CN";
  }

  return BROWSER_LANGUAGE_FALLBACKS[base] || "";
}

function defaultInterfaceLanguage() {
  const browserLanguage = extensionApi?.i18n?.getUILanguage?.() || globalThis.navigator?.language || "";
  return normalizeBrowserLanguage(browserLanguage) || "en-US";
}

const DEFAULT_SETTINGS = {
  provider: "custom",
  preset: "deepseek",
  customEndpoint: MODEL_PRESETS.deepseek.endpoint,
  customModel: MODEL_PRESETS.deepseek.model,
  customApiKey: "",
  customFormat: "openai",
  modelConfigs: {},
  ollamaEndpoint: DIRECT_OLLAMA_ENDPOINT,
  ollamaModel: "llama3.1",
  temperature: 0.7,
  maxTokens: 2048,
  historyLimit: 12,
  systemPrompt: "",
  defaultPresetId: "",
  memoryEnabled: true,
  thinkingEnabled: false,
  language: defaultInterfaceLanguage(),
  answerLanguage: "zh-CN",
  translationLanguage: "en-US",
  translationStyle: "balanced",
  fontSize: "small",
  colorScheme: "llmon",
  theme: "light"
};

const COLOR_SCHEMES = ["llmon", "leaf", "citrus", "blue", "gray"];
const FONT_SIZES = ["small", "large"];
const TRANSLATION_STYLES = ["balanced", "faithful", "polished", "professional"];
const DEFAULT_TRANSLATION_LANGUAGE_VARIABLES = [
  "{defaultTranslationLanguage}",
  "{targetLanguage}",
  "{目标语言}"
];
const TRANSLATION_STYLE_VARIABLES = [
  "{translationStyle}",
  "{翻译风格}"
];
const LANGUAGE_UI_FALLBACK = {};

const state = {
  settings: { ...DEFAULT_SETTINGS },
  conversations: [],
  draftConversation: null,
  conversationFolders: [],
  promptTemplates: [],
  activeConversationId: "",
  sending: false,
  activePort: null,
  streamingMessage: null,
  requestErrors: new Map(),
  sidebarCollapsed: false,
  conversationSearchQuery: "",
  settingsPageOpen: false,
  settingsSnapshot: null,
  settingsDirtySections: {
    general: false,
    model: false
  },
  promptTemplateDirty: false,
  lastPromptTemplateManageValue: "",
  composerMode: "chat"
};

const requestChatCompletionStream = createChatStreamRequest({ extensionApi, state, t });

const els = {
  workspace: document.querySelector(".workspace"),
  sidebar: document.querySelector(".sidebar"),
  panelSidebarBackdrop: document.querySelector("#panelSidebarBackdrop"),
  workspaceSurfaceToggle: document.querySelector("#workspaceSurfaceToggle"),
  sidebarPromptPresets: document.querySelector("#sidebarPromptPresets"),
  chatTitle: document.querySelector("#chatTitle"),
  toolbarModelSelect: document.querySelector("#toolbarModelSelect"),
  healthStatus: document.querySelector("#healthStatus"),
  checkHealth: document.querySelector("#checkHealth"),
  sidebarToggle: document.querySelector("#sidebarToggle"),
  themeToggle: document.querySelector("#themeToggle"),
  settingsToggle: document.querySelector("#settingsToggle"),
  openSettings: document.querySelector("#openSettings"),
  closeSettings: document.querySelector("#closeSettings"),
  settingsTabs: document.querySelector(".settings-tabs"),
  settingsTabButtons: [...document.querySelectorAll(".settings-tab")],
  settingsTabPanels: [...document.querySelectorAll(".settings-tab-panel")],
  settingsFooterActions: document.querySelector(".settings-footer-actions"),
  settingsPanel: document.querySelector("#settingsPanel"),
  toast: document.querySelector("#toast"),
  settingsForm: document.querySelector("#settingsForm"),
  presetField: document.querySelector("#presetField"),
  presetInput: document.querySelector("#presetInput"),
  endpointInput: document.querySelector("#endpointInput"),
  modelInput: document.querySelector("#modelInput"),
  ollamaModelField: document.querySelector("#ollamaModelField"),
  ollamaModelSelect: document.querySelector("#ollamaModelSelect"),
  customFormatField: document.querySelector("#customFormatField"),
  customFormatInput: document.querySelector("#customFormatInput"),
  apiKeyField: document.querySelector("#apiKeyField"),
  apiKeyInput: document.querySelector("#apiKeyInput"),
  temperatureInput: document.querySelector("#temperatureInput"),
  maxTokensInput: document.querySelector("#maxTokensInput"),
  historyLimitInput: document.querySelector("#historyLimitInput"),
  systemPromptInput: document.querySelector("#systemPromptInput"),
  defaultPresetInput: document.querySelector("#defaultPresetInput"),
  memoryEnabledInput: document.querySelector("#memoryEnabledInput"),
  thinkingToggle: document.querySelector("#thinkingToggle"),
  languageInput: document.querySelector("#languageInput"),
  answerLanguageInput: document.querySelector("#answerLanguageInput"),
  translationStyleInput: document.querySelector("#translationStyleInput"),
  fontSizeInput: document.querySelector("#fontSizeInput"),
  colorSchemeInput: document.querySelector("#colorSchemeInput"),
  resetGeneralSettings: document.querySelector("#resetGeneralSettings"),
  resetCurrentModelSettings: document.querySelector("#resetCurrentModelSettings"),
  resetCurrentPromptTemplate: document.querySelector("#resetCurrentPromptTemplate"),
  clearHistorySettings: document.querySelector("#clearHistorySettings"),
  factoryResetSettings: document.querySelector("#factoryResetSettings"),
  testOllama: document.querySelector("#testOllama"),
  conversationList: document.querySelector("#conversationList"),
  newChat: document.querySelector("#newChat"),
  sidebarTranslateTool: document.querySelector("#sidebarTranslateTool"),
  conversationSearchToggle: document.querySelector("#conversationSearchToggle"),
  conversationSearchInput: document.querySelector("#conversationSearchInput"),
  clearHistory: document.querySelector("#clearHistory"),
  newFolder: document.querySelector("#newFolder"),
  exportChats: document.querySelector("#exportChats"),
  exportMarkdown: document.querySelector("#exportMarkdown"),
  importChats: document.querySelector("#importChats"),
  importFile: document.querySelector("#importFile"),
  messages: document.querySelector("#messages"),
  chatForm: document.querySelector("#chatForm"),
  scrollToBottom: document.querySelector("#scrollToBottom"),
  composerModeToggle: document.querySelector("#composerModeToggle"),
  promptTemplateSelect: document.querySelector("#promptTemplateSelect"),
  translationTargetSelect: document.querySelector("#translationTargetSelect"),
  promptTemplateManageSelect: document.querySelector("#promptTemplateManageSelect"),
  promptTemplateNameInput: document.querySelector("#promptTemplateNameInput"),
  promptTemplateContentInput: document.querySelector("#promptTemplateContentInput"),
  savePromptTemplate: document.querySelector("#savePromptTemplate"),
  savePromptTemplateAs: document.querySelector("#savePromptTemplateAs"),
  deletePromptTemplate: document.querySelector("#deletePromptTemplate"),
  promptInput: document.querySelector("#promptInput"),
  sendButton: document.querySelector("#sendButton"),
  stopButton: document.querySelector("#stopButton")
};

let toastTimer = null;
let promptInputComposing = false;
const {
  customSelects, enhanceSelects, syncCustomSelects, toggleCustomSelect, closeCustomSelects, iconForSelectOption
} = createCustomSelects({ setButtonContent, isSidePanel: () => isSidePanel });
const systemThemeQuery = window.matchMedia?.("(prefers-color-scheme: dark)");
const THEME_MODES = ["light", "dark", "system"];
const GENERAL_SETTINGS_KEYS = ["language", "answerLanguage", "translationStyle", "fontSize", "colorScheme", "theme"];
const MODEL_SETTINGS_KEYS = [
  "provider",
  "preset",
  "customEndpoint",
  "customModel",
  "customApiKey",
  "customFormat",
  "modelConfigs",
  "ollamaEndpoint",
  "ollamaModel",
  "temperature",
  "maxTokens",
  "historyLimit",
  "systemPrompt",
  "defaultPresetId",
  "memoryEnabled"
];
const MESSAGE_BOTTOM_THRESHOLD = 160;

const ACTION_ICON_MAP = {
  copy: "copy",
  regenerate: "refreshCw",
  continue: "route",
  delete: "trash"
};

function createIcon(name, options = {}) {
  if (window.AppIcon?.create) {
    return window.AppIcon.create(name, options);
  }
  const fallback = document.createElement("span");
  fallback.className = "app-icon";
  fallback.setAttribute("aria-hidden", "true");
  return fallback;
}

function mountIconSlot(slot, iconName = slot?.dataset.icon) {
  if (!slot || !iconName) return;
  slot.textContent = "";
  slot.append(createIcon(iconName, { size: Number(slot.dataset.size) || undefined }));
}

function mountStaticIcons(root = document) {
  for (const slot of root.querySelectorAll(".icon-slot[data-icon]")) {
    mountIconSlot(slot);
  }
}

function setIconOnly(button, iconName) {
  const slot = button?.querySelector(".icon-slot");
  if (!slot) return;
  slot.dataset.icon = iconName;
  mountIconSlot(slot, iconName);
}

function setTooltip(node, label) {
  if (!node || !label) return;
  node.removeAttribute("title");
  node.dataset.tooltip = label;
  node.setAttribute("aria-label", label);
}

function clearTooltip(node, label = "") {
  if (!node) return;
  node.removeAttribute("title");
  delete node.dataset.tooltip;
  if (label) {
    node.setAttribute("aria-label", label);
  }
}

function syncSidebarActionTooltips() {
  const actions = [
    [els.newChat, t("newChat")],
    [els.sidebarTranslateTool, t("newTranslation")],
    [els.conversationSearchToggle, t("searchConversations")],
    [els.settingsToggle, t("settingsTitle")]
  ];

  for (const button of els.sidebarPromptPresets.querySelectorAll("button")) {
    actions.push([button, button.getAttribute("aria-label")]);
  }

  for (const [button, label] of actions) {
    if (state.sidebarCollapsed) {
      setTooltip(button, label);
    } else {
      clearTooltip(button, label);
    }
  }
}

function setButtonContent(button, label, iconName = "") {
  if (!button) return;
  button.textContent = "";
  if (iconName) {
    button.append(createIcon(iconName));
  }
  const text = document.createElement("span");
  text.className = "button-label";
  text.textContent = label;
  button.append(text);
}

function setIconButtonContent(button, label, iconName) {
  if (!button) return;
  button.textContent = "";
  button.append(createIcon(iconName));
  const text = document.createElement("span");
  text.className = "visually-hidden";
  text.textContent = label;
  button.append(text);
  setTooltip(button, label);
}

function setIconContent(node, iconName, label = "") {
  if (!node) return;
  node.textContent = "";
  node.append(createIcon(iconName, { size: 16 }));
  if (label) {
    setTooltip(node, label);
    const text = document.createElement("span");
    text.className = "visually-hidden";
    text.textContent = label;
    node.append(text);
  }
}

async function loadState() {
  if (extensionApi.sidePanel?.open) {
    workspaceTab = await extensionApi.tabs.getCurrent();
    isSidePanel = !workspaceTab;
    document.body.classList.toggle("side-panel", isSidePanel);
    if (workspaceTab && extensionApi.sidePanel.close) {
      await watchWorkspaceSidePanel();
    }
    els.workspaceSurfaceToggle.classList.remove("hidden");
  }

  const stored = await extensionApi.storage.local.get([...SHARED_WORKSPACE_KEYS, "messages", "sidebarCollapsed"]);
  state.settings = { ...DEFAULT_SETTINGS, ...(stored.settings || {}) };
  state.settings.modelConfigs = { ...(stored.settings?.modelConfigs || {}) };
  state.sidebarCollapsed = isSidePanel || Boolean(stored.sidebarCollapsed);
  state.conversations = readStoredConversations(stored.conversations);
  state.conversationFolders = Array.isArray(stored.conversationFolders) ? stored.conversationFolders : [];
  state.promptTemplates = Array.isArray(stored.promptTemplates) ? stored.promptTemplates : [];
  state.activeConversationId = stored.activeConversationId || "";
  workspaceStorage.accept(Object.fromEntries(SHARED_WORKSPACE_KEYS.map((key) => [key, state[key]])));
  migrateOllamaSettings();
  preserveLegacyModelConfig(stored.settings);
  try {
    await saveSettings();
  } catch {
    pushSystemMessage(t("settingsSaveFailed"));
  }

  if (!stored.conversations?.length && stored.activeConversationId !== ""
      && Array.isArray(stored.messages) && stored.messages.length) {
    const migrated = createConversation(t("importedChat"), stored.messages);
    state.conversations = [migrated];
    state.activeConversationId = migrated.id;
    await saveConversations();
  }

  state.composerMode = getConversationMode(getActiveConversation());
  applyTheme();
  applySidebarState(false);
  syncSettingsToForm();
  enhanceSelects();
  render();
  sharedWorkspaceReady = true;
  refreshSharedWorkspace();
  requestAnimationFrame(() => {
    resizePromptInput({ keepCaretVisible: true });
    updateComposerSafeSpace();
  });
  maybeAutoCheckLocalModel();
}

function migrateOllamaSettings() {
  if (state.settings.ollamaEndpoint === LEGACY_OLLAMA_PROXY_ENDPOINT) {
    state.settings.ollamaEndpoint = DIRECT_OLLAMA_ENDPOINT;
  }

  if (state.settings.provider === "ollama") {
    state.settings.provider = "custom";
    state.settings.customEndpoint = state.settings.ollamaEndpoint || DEFAULT_SETTINGS.ollamaEndpoint;
    state.settings.customModel = state.settings.ollamaModel || DEFAULT_SETTINGS.ollamaModel;
    state.settings.customFormat = "ollama";
  }

  if (state.settings.preset === "ollama-proxy" || state.settings.customFormat === "ollama") {
    state.settings.preset = "ollama-proxy";
    if (state.settings.customEndpoint === LEGACY_OLLAMA_PROXY_ENDPOINT) {
      state.settings.customEndpoint = DIRECT_OLLAMA_ENDPOINT;
    }
  }
}

async function saveSettings() {
  await workspaceStorage.save({ settings: state.settings });
  refreshSharedWorkspace();
}

async function saveConversations({ replaceHistory = false } = {}) {
  const conversations = state.streamingMessage
    ? state.conversations.map((item) => item.messages.includes(state.streamingMessage) ? {
      ...item, messages: item.messages.filter((message) => message !== state.streamingMessage)
    } : item)
    : state.conversations;
  try {
    const values = {
      conversations,
      conversationFolders: state.conversationFolders
    };
    if (state.activeConversationId || replaceHistory || !conversations.length) {
      values.activeConversationId = state.activeConversationId;
    }
    const conflict = await workspaceStorage.save(values, {
      replace: replaceHistory ? ["conversations", "conversationFolders", "activeConversationId"] : []
    });
    failedHistoryWrite = false;
    if (conflict) pushSystemMessage(t("workspaceConflict"));
    await refreshSharedWorkspace();
  } catch {
    failedHistoryWrite = true;
    pushSystemMessage(t("workspaceStorageFailed"));
  }
}

async function savePromptTemplates() {
  await workspaceStorage.save({ promptTemplates: state.promptTemplates });
  refreshSharedWorkspace();
}

async function replaceSharedWorkspace() {
  const values = Object.fromEntries(SHARED_WORKSPACE_KEYS.map((key) => [key, state[key]]));
  await workspaceStorage.save(values, { replace: SHARED_WORKSPACE_KEYS });
  failedHistoryWrite = false;
  await extensionApi.storage.local.remove("messages");
}

async function refreshSharedWorkspace() {
  if (!sharedWorkspaceReady || workspaceStorage.pending || state.sending || failedHistoryWrite) return;
  const refreshId = ++sharedWorkspaceRefreshId;
  const revision = workspaceStorage.revision;
  try {
    const stored = await extensionApi.storage.local.get(SHARED_WORKSPACE_KEYS);
    if (refreshId !== sharedWorkspaceRefreshId || revision !== workspaceStorage.revision
        || workspaceStorage.pending || state.sending || failedHistoryWrite) return;

    const settings = { ...DEFAULT_SETTINGS, ...(stored.settings || {}), modelConfigs: stored.settings?.modelConfigs || {} };
    const templates = Array.isArray(stored.promptTemplates) ? stored.promptTemplates : [];
    const settingsChanged = !state.settingsPageOpen && !WorkspaceStorage.equal(state.settings, settings);
    const templatesChanged = !state.promptTemplateDirty && !WorkspaceStorage.equal(state.promptTemplates, templates);
    if (settingsChanged) {
      state.settings = settings;
      workspaceStorage.accept({ settings });
    }
    if (templatesChanged) {
      state.promptTemplates = templates;
      workspaceStorage.accept({ promptTemplates: templates });
    }

    const conversations = readStoredConversations(stored.conversations);
    const conversationFolders = Array.isArray(stored.conversationFolders) ? stored.conversationFolders : [];
    const previousId = state.activeConversationId;
    const previous = state.conversations.find((item) => item.id === previousId);
    const incoming = conversations.find((item) => item.id === previousId);
    const viewingDraft = !previousId && Boolean(state.draftConversation);
    const activeRemoved = !viewingDraft && !incoming;
    const activeChanged = activeRemoved || (incoming && !WorkspaceStorage.equal(previous, incoming));
    const listChanged = !WorkspaceStorage.equal(state.conversations, conversations)
      || !WorkspaceStorage.equal(state.conversationFolders, conversationFolders);
    // Keep references captured by in-flight title requests and event handlers.
    if (listChanged) {
      const existing = new Map(state.conversations.map((item) => [item.id, item]));
      state.conversations = conversations.map((item) => {
        const previousItem = existing.get(item.id);
        if (!previousItem) return item;
        for (const key of Object.keys(previousItem)) {
          if (!Object.hasOwn(item, key)) delete previousItem[key];
        }
        return Object.assign(previousItem, item);
      });
      state.conversationFolders = conversationFolders;
    }
    if (activeRemoved) {
      state.activeConversationId = stored.activeConversationId || "";
      state.composerMode = getConversationMode(getActiveConversation());
      clearComposerInput();
    }
    if (listChanged || activeRemoved) {
      workspaceStorage.accept({
        conversations,
        conversationFolders,
        activeConversationId: state.activeConversationId || stored.activeConversationId || ""
      });
    }
    if (settingsChanged) {
      render();
    } else {
      if (templatesChanged) {
        renderPromptTemplates();
        syncCustomSelects();
      }
      if (listChanged) {
        renderSidebarPromptPresets();
        renderConversations();
      }
      if (activeChanged) {
        updateChatTitle();
        renderMessages();
        if (activeRemoved) syncComposerMode();
      }
    }
  } catch {
    pushSystemMessage(t("workspaceStorageFailed"));
  }
}

function normalizeConversationMode(mode) {
  return mode === "translate" ? "translate" : "chat";
}

function createConversation(title = t("newChatTitle"), messages = [], mode = "chat") {
  const now = Date.now();
  return {
    id: `${now}-${Math.random().toString(16).slice(2)}`,
    title,
    mode: normalizeConversationMode(mode),
    messages,
    createdAt: now,
    updatedAt: now
  };
}

function createConversationFolder(name = t("folderName")) {
  const now = Date.now();
  return {
    id: `folder-${now}-${Math.random().toString(16).slice(2)}`,
    name,
    createdAt: now,
    updatedAt: now
  };
}

function readStoredConversations(conversations) {
  if (!Array.isArray(conversations)) return [];
  return conversations.filter((conversation) => {
    if (conversation.messages?.length !== 0 || conversation.folderId
        || conversation.createdAt !== conversation.updatedAt) return true;
    // Older versions wrote an untouched placeholder as soon as a blank chat opened.
    return !Object.values(UI_TEXT).some(({ newChatTitle, translateMode }) =>
      conversation.title === newChatTitle || conversation.title === translateMode);
  });
}

function startConversationDraft(mode = "chat") {
  if (state.draftConversation) state.requestErrors.delete(state.draftConversation.id);
  const title = t(mode === "translate" ? "translateMode" : "newChatTitle");
  state.draftConversation = createConversation(title, [], mode);
  state.activeConversationId = "";
  state.composerMode = mode;
  return state.draftConversation;
}

function getActiveConversation() {
  if (!state.activeConversationId && state.draftConversation) return state.draftConversation;
  const active = state.conversations.find((conversation) => conversation.id === state.activeConversationId);
  if (active) return active;
  const latest = state.conversations[0];
  if (!latest) return startConversationDraft();
  state.activeConversationId = latest.id;
  state.composerMode = getConversationMode(latest);
  return latest;
}

function getConversationMode(conversation) {
  return normalizeConversationMode(conversation?.mode);
}

function getActiveMessages() {
  return getActiveConversation()?.messages || [];
}

function getActiveConfig() {
  const config = getModelConfigForPreset(state.settings.preset || "custom");
  return ModelParameters.normalize({
    provider: config.provider || "custom",
    endpoint: config.baseUrl || config.endpoint || state.settings.customEndpoint,
    baseUrl: config.baseUrl || config.endpoint || state.settings.customEndpoint,
    model: config.modelName || config.model || state.settings.customModel,
    modelName: config.modelName || config.model || state.settings.customModel,
    apiKey: config.apiKey || "",
    apiFormat: config.apiFormat === "ollama" ? "ollama" : "openai",
    temperature: config.temperature,
    maxTokens: config.maxTokens,
    historyLimit: state.settings.historyLimit,
    systemPrompt: config.systemPrompt || "",
    defaultPresetId: config.defaultPresetId || "",
    memoryEnabled: config.memoryEnabled !== false,
    thinkingEnabled: Boolean(state.settings.thinkingEnabled),
    language: normalizeLanguage(state.settings.language),
    answerLanguage: normalizeLanguage(state.settings.answerLanguage),
    translationLanguage: normalizeLanguage(state.settings.translationLanguage)
  });
}

function preserveLegacyModelConfig(storedSettings) {
  if (!storedSettings?.customEndpoint || !storedSettings.customModel) return;
  const key = state.settings.preset || "custom";
  const configs = ensureModelConfigs();
  if (configs[key]) return;
  configs[key] = {
    ...defaultModelConfigForPreset(key, false),
    endpoint: state.settings.customEndpoint, baseUrl: state.settings.customEndpoint,
    model: state.settings.customModel, modelName: state.settings.customModel,
    apiKey: state.settings.customApiKey || "", apiFormat: state.settings.customFormat,
    temperature: ModelParameters.number(state.settings.temperature, 0.7, 0, 2),
    maxTokens: state.settings.maxTokens, systemPrompt: state.settings.systemPrompt || "",
    defaultPresetId: state.settings.defaultPresetId || "", memoryEnabled: state.settings.memoryEnabled !== false
  };
}

function ensureModelConfigs() {
  if (!state.settings.modelConfigs || typeof state.settings.modelConfigs !== "object") {
    state.settings.modelConfigs = {};
  }
  return state.settings.modelConfigs;
}

function defaultModelConfigForPreset(presetKey, useStateFallback = true) {
  const preset = MODEL_PRESETS[presetKey];
  const base = {
    provider: "custom",
    apiKey: "",
    temperature: DEFAULT_SETTINGS.temperature,
    maxTokens: DEFAULT_SETTINGS.maxTokens,
    systemPrompt: "",
    defaultPresetId: "",
    memoryEnabled: true,
    apiFormat: DEFAULT_SETTINGS.customFormat
  };

  if (preset) {
    return {
      ...base,
      maxTokens: preset.maxTokens || base.maxTokens,
      provider: preset.provider,
      baseUrl: preset.endpoint,
      endpoint: preset.endpoint,
      modelName: preset.model,
      model: preset.model,
      apiFormat: preset.apiFormat
    };
  }

  return {
    ...base,
    provider: useStateFallback ? state.settings.provider || "custom" : "custom",
    baseUrl: useStateFallback ? state.settings.customEndpoint || DEFAULT_SETTINGS.customEndpoint : DEFAULT_SETTINGS.customEndpoint,
    endpoint: useStateFallback ? state.settings.customEndpoint || DEFAULT_SETTINGS.customEndpoint : DEFAULT_SETTINGS.customEndpoint,
    modelName: useStateFallback ? state.settings.customModel || DEFAULT_SETTINGS.customModel : DEFAULT_SETTINGS.customModel,
    model: useStateFallback ? state.settings.customModel || DEFAULT_SETTINGS.customModel : DEFAULT_SETTINGS.customModel,
    apiKey: useStateFallback ? state.settings.customApiKey || "" : "",
    apiFormat: useStateFallback ? state.settings.customFormat || DEFAULT_SETTINGS.customFormat : DEFAULT_SETTINGS.customFormat,
    temperature: useStateFallback ? ModelParameters.number(state.settings.temperature, DEFAULT_SETTINGS.temperature, 0, 2) : DEFAULT_SETTINGS.temperature,
    maxTokens: useStateFallback ? Number(state.settings.maxTokens) || DEFAULT_SETTINGS.maxTokens : DEFAULT_SETTINGS.maxTokens,
    systemPrompt: useStateFallback ? state.settings.systemPrompt || "" : "",
    defaultPresetId: useStateFallback ? state.settings.defaultPresetId || "" : "",
    memoryEnabled: useStateFallback ? state.settings.memoryEnabled !== false : true
  };
}

function getModelConfigForPreset(presetKey) {
  const configs = ensureModelConfigs();
  const defaults = defaultModelConfigForPreset(presetKey, presetKey === (state.settings.preset || "custom"));
  const saved = configs[presetKey] || {};
  return {
    ...defaults,
    ...saved,
    baseUrl: saved.baseUrl || saved.endpoint || defaults.baseUrl,
    endpoint: saved.endpoint || saved.baseUrl || defaults.endpoint,
    modelName: saved.modelName || saved.model || defaults.modelName,
    model: saved.model || saved.modelName || defaults.model
  };
}

function readModelFormConfig() {
  const apiFormat = els.customFormatInput.value === "ollama" ? "ollama" : "openai";
  const parameters = ModelParameters.normalize({
    endpoint: els.endpointInput.value.trim(), model: els.modelInput.value.trim(), apiFormat,
    temperature: els.temperatureInput.value, maxTokens: els.maxTokensInput.value,
    thinkingEnabled: state.settings.thinkingEnabled
  });
  const baseUrl = apiFormat === "ollama"
    ? normalizeOllamaEndpoint(els.endpointInput.value.trim() || DEFAULT_SETTINGS.ollamaEndpoint)
    : normalizeOpenAiEndpoint(els.endpointInput.value.trim() || DEFAULT_SETTINGS.customEndpoint);
  const modelName = els.modelInput.value.trim();
  return {
    provider: apiFormat === "ollama" ? "ollama" : "custom",
    baseUrl,
    endpoint: baseUrl,
    modelName,
    model: modelName,
    apiKey: els.apiKeyInput.value.trim(),
    apiFormat,
    temperature: parameters.temperature,
    maxTokens: parameters.maxTokens,
    systemPrompt: els.systemPromptInput.value.trim(),
    defaultPresetId: els.defaultPresetInput.value || "",
    memoryEnabled: Boolean(els.memoryEnabledInput.checked)
  };
}

function saveCurrentModelConfig(presetKey = state.settings.preset || "custom") {
  ensureModelConfigs()[presetKey] = readModelFormConfig();
}

function applyModelConfigToSettings(config) {
  state.settings.customEndpoint = config.baseUrl || config.endpoint;
  state.settings.customModel = config.modelName || config.model;
  state.settings.customApiKey = config.apiKey;
  state.settings.customFormat = config.apiFormat;
  state.settings.temperature = config.temperature;
  state.settings.maxTokens = config.maxTokens;
  state.settings.systemPrompt = config.systemPrompt || "";
  state.settings.defaultPresetId = config.defaultPresetId || "";
  state.settings.memoryEnabled = config.memoryEnabled !== false;
}

function syncSettingsToForm() {
  const config = getActiveConfig();
  els.endpointInput.value = config.endpoint;
  els.modelInput.value = config.model;
  els.presetInput.value = state.settings.preset || "custom";
  els.customFormatInput.value = config.apiFormat;
  els.apiKeyInput.value = config.apiKey;
  els.temperatureInput.value = config.temperature;
  els.maxTokensInput.value = config.maxTokens;
  els.historyLimitInput.value = config.historyLimit;
  els.systemPromptInput.value = config.systemPrompt;
  els.defaultPresetInput.value = config.defaultPresetId || "";
  els.memoryEnabledInput.checked = config.memoryEnabled;
  syncThinkingToggle();
  els.languageInput.value = normalizeLanguage(state.settings.language);
  els.answerLanguageInput.value = normalizeLanguage(state.settings.answerLanguage);
  els.translationStyleInput.value = TRANSLATION_STYLES.includes(state.settings.translationStyle)
    ? state.settings.translationStyle
    : DEFAULT_SETTINGS.translationStyle;
  if (els.translationTargetSelect) {
    els.translationTargetSelect.value = normalizeLanguage(state.settings.translationLanguage, DEFAULT_SETTINGS.translationLanguage);
  }
  els.fontSizeInput.value = FONT_SIZES.includes(state.settings.fontSize) ? state.settings.fontSize : DEFAULT_SETTINGS.fontSize;
  els.colorSchemeInput.value = state.settings.colorScheme || DEFAULT_SETTINGS.colorScheme;
  els.ollamaModelField.classList.toggle("hidden", config.apiFormat !== "ollama");
  els.testOllama?.classList.toggle("hidden", config.apiFormat !== "ollama");
  renderToolbarModelOptions(config);
  syncModelParameterControls(config);
}

function syncModelParameterControls(config = getActiveConfig()) {
  const profile = ModelParameters.profile(config);
  const managed = ModelParameters.temperatureManaged(config);
  els.temperatureInput.disabled = managed;
  if (profile.fixedTemperature !== undefined) els.temperatureInput.value = config.temperature;
  els.temperatureInput.max = String(profile.temperatureMax);
  els.temperatureInput.title = managed ? t("temperatureManaged") : "";
  els.maxTokensInput.max = String(profile.maxOutput);
  const notices = [];
  if (profile.retired) notices.push(t("outdatedModel"));
  if (ModelParameters.requiresThinking(config)) notices.push(t("thinkingRequired"));
  if (managed) notices.push(t("temperatureManaged"));
  const notice = document.querySelector("#modelParameterNotice");
  notice.textContent = notices.join(" ");
  notice.classList.toggle("hidden", !notices.length);
}

function presetLabel(preset) {
  const selected = els.presetInput?.querySelector(`option[value="${preset}"]`);
  return selected?.textContent || t("customApi");
}

function normalizeLanguage(language, fallback = DEFAULT_SETTINGS.language) {
  return SUPPORTED_LANGUAGES.includes(language) ? language : fallback;
}

function uiLanguage(language = state.settings.language) {
  const normalized = normalizeLanguage(language);
  return UI_TEXT[normalized] ? normalized : LANGUAGE_UI_FALLBACK[normalized] || DEFAULT_SETTINGS.language;
}

function t(key, replacements = {}) {
  const lang = uiLanguage();
  const template = UI_TEXT[lang]?.[key] || UI_TEXT["zh-CN"][key] || key;
  return Object.entries(replacements).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
    template
  );
}

function applyLanguage() {
  document.documentElement.lang = state.settings.language || DEFAULT_SETTINGS.language;
  for (const node of document.querySelectorAll("[data-i18n]")) {
    node.textContent = t(node.dataset.i18n);
  }
  for (const node of document.querySelectorAll("[data-i18n-placeholder]")) {
    node.placeholder = t(node.dataset.i18nPlaceholder);
  }
  setMenuLabel(els.newChat, t("newChat"));
  setMenuLabel(els.sidebarTranslateTool, t("newTranslation"));
  setMenuLabel(els.settingsToggle, t("settingsTitle"));
  setIconOnly(els.settingsToggle, "settings");
  setMenuLabel(els.newFolder, t("newFolder"));
  setMenuLabel(els.clearHistory, t("clearHistory"));
  setMenuLabel(els.exportMarkdown, t("exportMarkdown"));
  setMenuLabel(els.openSettings, t("openSettings"));
  if (els.closeSettings) {
    els.closeSettings.textContent = t("closeSettings");
    setButtonContent(els.closeSettings, t("closeSettings"), "chevronLeft");
  }
  setTooltip(els.sidebarToggle, state.sidebarCollapsed ? t("showSidebar") : t("hideSidebar"));
  setIconOnly(els.sidebarToggle, "panelLeft");
  if (extensionApi.sidePanel?.open) {
    renderWorkspaceSurfaceToggle();
  }
  syncSidebarActionTooltips();
  els.conversationSearchInput.placeholder = t("searchConversationsPlaceholder");
  els.conversationSearchInput.setAttribute("aria-label", t("searchConversations"));
  syncConversationSearchState();
  clearTooltip(els.newFolder, t("newFolder"));
  setTooltip(els.clearHistory, t("clearHistory"));
  setTooltip(els.exportMarkdown, t("exportMarkdown"));
  updateThemeButton();
  setButtonContent(els.checkHealth, t("checkHealth"), "route");
  if (els.testOllama) {
    setButtonContent(els.testOllama, els.testOllama.disabled ? t("testing") : t("testOllama"), "refreshCw");
  }
  setButtonContent(document.querySelector("#saveSettings"), t("saveSettings"), "save");
  setButtonContent(els.resetGeneralSettings, t("resetCurrentSettings"), "refreshCw");
  setButtonContent(els.resetCurrentModelSettings, t("resetCurrentSettings"), "refreshCw");
  setButtonContent(els.resetCurrentPromptTemplate, t("resetCurrentSettings"), "refreshCw");
  setButtonContent(els.exportChats, t("exportChats"), "download");
  setButtonContent(els.importChats, t("importChats"), "upload");
  setButtonContent(els.clearHistorySettings, t("clearHistorySettings"), "trash");
  setButtonContent(els.factoryResetSettings, t("factoryResetSettings"), "alertTriangle");
  syncThinkingToggle();
  setButtonContent(els.sendButton, t("send"), "send");
  setButtonContent(els.stopButton, t("stop"), "square");
  syncPromptPreset();
  els.promptTemplateSelect?.setAttribute("aria-label", t("promptPresetAria"));
  els.translationTargetSelect?.setAttribute("aria-label", t("targetLanguageAria"));
  els.toolbarModelSelect?.setAttribute("aria-label", t("currentModelAria"));
  setTooltip(els.scrollToBottom, t("scrollToBottom"));
  setButtonContent(els.savePromptTemplate, t("savePromptTemplate"), "save");
  setButtonContent(els.savePromptTemplateAs, t("savePromptTemplateAs"), "copyPlus");
  setButtonContent(els.deletePromptTemplate, t("deletePromptTemplate"), "trash");
  document.querySelector(".sidebar")?.setAttribute("aria-label", t("sidebarHistory"));
  els.conversationList.setAttribute("aria-label", t("conversationList"));
  els.settingsPanel.setAttribute("aria-label", t("modelSettings"));
  els.settingsTabs.setAttribute("aria-label", t("settingsTabs"));
  els.settingsToggle.setAttribute("aria-expanded", String(state.settingsPageOpen));
  if (els.healthStatus) {
    if (els.healthStatus.classList.contains("unknown")) {
      updateHealthLabel(t("healthUnknown"));
    } else if (els.healthStatus.classList.contains("checking")) {
      updateHealthLabel(t("healthChecking"));
    }
  }
  syncComposerMode();
  mountStaticIcons();
}

function renderWorkspaceSurfaceToggle() {
  const button = els.workspaceSurfaceToggle;
  const label = isSidePanel ? "openWorkspaceTab" : workspacePanelOpen ? "hideSidebar" : "showSidebar";
  setIconButtonContent(button, t(label), isSidePanel ? "monitor" : "panelRight");
  if (!isSidePanel) {
    button.setAttribute("aria-description", "Chrome Side Panel");
    if (extensionApi.sidePanel.close) button.setAttribute("aria-expanded", String(workspacePanelOpen));
  }
}

function updateWorkspaceSidePanel(open) {
  workspacePanelRevision += 1;
  workspacePanelOpen = open;
  renderWorkspaceSurfaceToggle();
}

async function refreshWorkspaceSidePanel() {
  const revision = ++workspacePanelRevision;
  const key = `workspaceSidePanel:${workspaceTab.windowId}`;
  try {
    const values = await extensionApi.storage.session.get(key);
    let open = Boolean(values[key]);
    if (open && !extensionApi.sidePanel.onClosed) {
      const contexts = await extensionApi.runtime.getContexts({ contextTypes: ["SIDE_PANEL"] });
      open = contexts.length > 0;
    }
    if (revision === workspacePanelRevision) updateWorkspaceSidePanel(open);
  } catch {
    // A context lookup can race with the tab moving to a different window.
  }
}

function watchWorkspaceSidePanel() {
  const { sidePanel, tabs } = extensionApi;
  tabs.onAttached.addListener((tabId, { newWindowId }) => {
    if (tabId !== workspaceTab.id) return;
    workspaceTab.windowId = newWindowId;
    refreshWorkspaceSidePanel();
  });
  if (!sidePanel.onClosed) window.addEventListener("focus", refreshWorkspaceSidePanel);
  return refreshWorkspaceSidePanel();
}

async function toggleWorkspaceSidePanel() {
  if (workspacePanelBusy) return;
  workspacePanelBusy = true;
  const revision = ++workspacePanelRevision;
  const open = !workspacePanelOpen;
  try {
    // The extension uses a global panel, which Chrome closes by window ID.
    const { sidePanel } = extensionApi;
    const target = { windowId: workspaceTab.windowId };
    if (open) await sidePanel.open(target);
    else {
      await sidePanel.close(target);
      if (!sidePanel.onClosed) await extensionApi.storage.session.remove(`workspaceSidePanel:${target.windowId}`);
    }
    if (sidePanel.close && workspacePanelRevision === revision) updateWorkspaceSidePanel(open);
  } catch {
    pushSystemMessage(t("backendFailed"));
  } finally {
    workspacePanelBusy = false;
  }
}

function setMenuLabel(button, label) {
  if (!button) return;
  const labelNode = button.querySelector(".menu-label");
  if (labelNode) {
    labelNode.textContent = label;
  } else {
    button.textContent = label;
  }
}

function applySidebarState(persist = true) {
  document.body.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
  const panelDrawerOpen = isSidePanel && !state.sidebarCollapsed;
  els.workspace.inert = panelDrawerOpen;
  els.panelSidebarBackdrop.classList.toggle("hidden", !panelDrawerOpen);
  els.sidebarToggle.setAttribute("aria-expanded", String(!state.sidebarCollapsed));
  setTooltip(els.sidebarToggle, state.sidebarCollapsed ? t("showSidebar") : t("hideSidebar"));
  syncSidebarActionTooltips();
  syncConversationSearchState();
  setIconOnly(els.sidebarToggle, "panelLeft");
  if (state.sidebarCollapsed) {
    closeSettingsMenu();
  }
  if (persist && !isSidePanel) {
    extensionApi.storage.local.set({ sidebarCollapsed: state.sidebarCollapsed });
  }
}

function collapsePanelSidebar({ restoreFocus = false } = {}) {
  if (!isSidePanel || state.sidebarCollapsed) return;
  state.sidebarCollapsed = true;
  applySidebarState(false);
  if (restoreFocus) els.sidebarToggle.focus();
}

function syncConversationSearchState() {
  els.conversationSearchToggle.classList.toggle("active", Boolean(state.conversationSearchQuery.trim()));
  if (els.conversationSearchInput.value !== state.conversationSearchQuery) {
    els.conversationSearchInput.value = state.conversationSearchQuery;
  }
}

function focusConversationSearch() {
  if (state.sidebarCollapsed) {
    state.sidebarCollapsed = false;
    applySidebarState();
  }
  els.conversationSearchInput.focus();
}

let conversationSearchTimer;

function clearConversationSearch() {
  clearTimeout(conversationSearchTimer);
  state.conversationSearchQuery = "";
  syncConversationSearchState();
}

function normalizeSearchText(value = "") {
  return value.toLocaleLowerCase().trim();
}

function conversationMatchesSearch(conversation, query) {
  if (!query) return true;
  const title = conversation.title || t("newChatTitle");
  let suffix = title.toLocaleLowerCase();
  if (suffix.includes(query)) return true;
  return Array.isArray(conversation.messages) && conversation.messages.some((message) => {
    const overlap = query.length > 1 ? suffix.slice(1 - query.length) : "";
    suffix = `${overlap} ${String(message.content || "").toLocaleLowerCase()}`;
    return suffix.includes(query);
  });
}

function applyTheme() {
  const isDark = getResolvedThemeMode() === "dark";
  const colorScheme = COLOR_SCHEMES.includes(state.settings.colorScheme)
    ? state.settings.colorScheme
    : DEFAULT_SETTINGS.colorScheme;
  document.body.classList.toggle("dark-mode", isDark);
  document.documentElement.dataset.fontSize = FONT_SIZES.includes(state.settings.fontSize)
    ? state.settings.fontSize
    : DEFAULT_SETTINGS.fontSize;
  document.body.dataset.themeMode = getThemeMode();
  document.body.dataset.colorScheme = colorScheme;
  updateThemeButton();
}

function updateThemeButton() {
  if (!els.themeToggle) return;
  const mode = getThemeMode();
  const label = mode === "system"
    ? t("systemMode")
    : mode === "dark"
      ? t("darkMode")
      : t("lightMode");
  const icon = mode === "system" ? "monitor" : mode === "dark" ? "moon" : "sun";
  setTooltip(els.themeToggle, label);
  els.themeToggle.setAttribute("aria-pressed", mode === "system" ? "mixed" : String(mode === "dark"));
  setIconOnly(els.themeToggle, icon);
}

function getThemeMode() {
  return THEME_MODES.includes(state.settings.theme) ? state.settings.theme : DEFAULT_SETTINGS.theme;
}

function getResolvedThemeMode() {
  const mode = getThemeMode();
  if (mode !== "system") return mode;
  return systemThemeQuery?.matches ? "dark" : "light";
}

function getNextThemeMode() {
  const index = THEME_MODES.indexOf(getThemeMode());
  return THEME_MODES[(index + 1) % THEME_MODES.length];
}

function closeSettingsMenu() {
  els.settingsToggle.setAttribute("aria-expanded", "false");
}

function showSettingsPage(show) {
  const wasOpen = state.settingsPageOpen;
  if (show && !wasOpen) {
    captureSettingsSnapshot();
  }
  state.settingsPageOpen = show;
  els.settingsPanel.classList.toggle("hidden", !show);
  els.workspace.classList.toggle("settings-open", show);
  document.body.classList.toggle("settings-open", show);
  els.settingsToggle.setAttribute("aria-expanded", String(show));
  if (show !== wasOpen) {
    if (isSidePanel) {
      els.sidebar.inert = show;
      els.chatForm.inert = show;
      els.messages.inert = show;
      els.workspaceSurfaceToggle.inert = show;
    }
    (show ? els.closeSettings : els.settingsToggle).focus();
  }
}

async function requestCloseSettingsPage() {
  if (!await confirmDiscardAllSettingsChanges()) {
    return false;
  }
  showSettingsPage(false);
  refreshSharedWorkspace();
  return true;
}

function activateSettingsTab(tabName) {
  els.settingsPanel.dataset.activeTab = tabName;
  for (const button of els.settingsTabButtons) {
    const active = button.dataset.tab === tabName;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  }

  for (const panel of els.settingsTabPanels) {
    const active = panel.id === `${tabName}SettingsPanel`;
    panel.classList.toggle("active", active);
    panel.classList.toggle("hidden", !active);
  }
  els.settingsFooterActions?.classList.toggle("hidden", tabName === "general" || tabName === "data");
}

function setHealthStatus(status, detail = "") {
  if (!els.healthStatus) return;
  els.healthStatus.className = `model-connection-status wide-field ${status}`;
  if (status === "checking") {
    updateHealthLabel(t("healthChecking"));
  } else if (status === "ok") {
    updateHealthLabel(detail || t("healthOk"));
  } else if (status === "bad") {
    updateHealthLabel(detail || t("healthBad"));
  } else {
    updateHealthLabel(t("healthUnknown"));
  }
}

let healthCheckRevision = 0;

function resetHealthStatus() {
  healthCheckRevision += 1;
  setHealthStatus("unknown");
}

function updateHealthLabel(label) {
  if (!els.healthStatus) return;
  els.healthStatus.textContent = label;
}

function maybeAutoCheckLocalModel() {
  const config = getActiveConfig();
  if (config.apiFormat !== "ollama" || !config.endpoint || !config.model) {
    resetHealthStatus();
    return;
  }
  checkModelHealth(config);
}

function render() {
  applyTheme();
  applyLanguage();
  showSettingsPage(state.settingsPageOpen);
  updateChatTitle();
  renderPromptTemplates();
  syncSettingsToForm();
  renderConversations();
  renderMessages();
  syncCustomSelects();
  syncSendingControls();
}

function syncSendingControls() {
  els.sendButton.disabled = state.sending;
  els.promptInput.disabled = state.sending;
  els.sendButton.classList.toggle("hidden", state.sending);
  els.stopButton.classList.toggle("hidden", !state.sending);
}

function updateChatTitle() {
  if (!els.chatTitle) return;
  const conversation = getActiveConversation();
  const title = conversation?.title || t("newChatTitle");
  els.chatTitle.textContent = title;
  els.chatTitle.title = title;
}

function setComposerMode(mode) {
  state.composerMode = mode === "translate" ? "translate" : "chat";
  syncComposerMode();
  els.promptInput.focus();
}

function toggleComposerMode() {
  setComposerMode(state.composerMode === "translate" ? "chat" : "translate");
}

function syncComposerMode() {
  const mode = state.composerMode === "translate" ? "translate" : "chat";
  if (els.composerModeToggle) {
    const label = mode === "translate" ? t("translateMode") : t("chatMode");
    const icon = mode === "translate" ? "languages" : "messageCircle";
    els.composerModeToggle.classList.toggle("active", mode === "translate");
    els.composerModeToggle.setAttribute("aria-pressed", String(mode === "translate"));
    setIconButtonContent(els.composerModeToggle, label, icon);
  }

  const promptShell = els.promptTemplateSelect ? customSelects.get(els.promptTemplateSelect)?.shell : null;
  const targetShell = els.translationTargetSelect ? customSelects.get(els.translationTargetSelect)?.shell : null;
  promptShell?.classList.toggle("hidden", mode !== "chat");
  targetShell?.classList.toggle("hidden", mode !== "translate");
  els.promptTemplateSelect?.classList.toggle("hidden", mode !== "chat");
  els.translationTargetSelect?.classList.toggle("hidden", mode !== "translate");
  closeCustomSelects();
  syncPromptPreset();
}

function syncPromptPreset() {
  const template = state.composerMode === "translate" ? null : getPromptTemplate(els.promptTemplateSelect.value);
  els.promptInput.placeholder = template
    ? BUILT_IN_PROMPT_TEMPLATE_LOCALES[template.id]?.[uiLanguage()]?.hint
      || (uiLanguage() === "en-US" ? template.hintEn : template.hint)
      || t("presetInputHint")
    : t("promptPlaceholder");
  updateComposerSafeSpace();
}

function selectedPromptPresetSnapshot() {
  if (state.composerMode === "translate") return null;
  const template = getPromptTemplate(els.promptTemplateSelect.value);
  return template ? {
    id: template.id,
    name: localizedTemplateName(template),
    content: resolvePromptTemplateVariables(localizedTemplateContent(template))
  } : null;
}

function composePresetPrompt(content, preset) {
  return preset ? `${preset.content}\n\n${content}` : content;
}

function syncThinkingToggle() {
  if (!els.thinkingToggle) return;
  const config = getActiveConfig();
  const required = ModelParameters.requiresThinking(config);
  const enabled = config.thinkingEnabled;
  els.thinkingToggle.disabled = required;
  els.thinkingToggle.classList.toggle("active", enabled);
  els.thinkingToggle.setAttribute("aria-pressed", String(enabled));
  setIconButtonContent(els.thinkingToggle, required ? t("thinkingRequired") : t("thinkingMode"), "brain");
}

function renderPromptTemplates() {
  renderSidebarPromptPresets();
  const currentValue = els.promptTemplateSelect.value;
  const currentManageValue = els.promptTemplateManageSelect.value;
  const currentDefaultValue = els.defaultPresetInput?.value || "";
  els.promptTemplateSelect.innerHTML = "";
  els.promptTemplateManageSelect.innerHTML = "";
  if (els.defaultPresetInput) {
    els.defaultPresetInput.innerHTML = "";
  }

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = t("promptTemplatePlaceholder");
  els.promptTemplateSelect.append(placeholder);

  const managePlaceholder = document.createElement("option");
  managePlaceholder.value = "";
  managePlaceholder.textContent = t("newPromptTemplate");
  els.promptTemplateManageSelect.append(managePlaceholder);

  if (els.defaultPresetInput) {
    const defaultPlaceholder = document.createElement("option");
    defaultPlaceholder.value = "";
    defaultPlaceholder.textContent = t("noDefaultPreset");
    els.defaultPresetInput.append(defaultPlaceholder);
  }

  appendPromptTemplateGroup(t("builtInTemplates"), VISIBLE_BUILT_IN_PROMPT_TEMPLATES);
  appendPromptTemplateGroup(t("customTemplates"), state.promptTemplates);
  appendPromptTemplateGroup(t("builtInTemplates"), VISIBLE_BUILT_IN_PROMPT_TEMPLATES, els.promptTemplateManageSelect);
  appendPromptTemplateGroup(t("customTemplates"), state.promptTemplates, els.promptTemplateManageSelect);
  if (els.defaultPresetInput) {
    appendPromptTemplateGroup(t("builtInTemplates"), VISIBLE_BUILT_IN_PROMPT_TEMPLATES, els.defaultPresetInput);
    appendPromptTemplateGroup(t("customTemplates"), state.promptTemplates, els.defaultPresetInput);
  }

  els.promptTemplateSelect.value = currentValue;
  if (!els.promptTemplateSelect.value) {
    els.promptTemplateSelect.value = "";
  }
  syncPromptPreset();
  els.promptTemplateManageSelect.value = currentManageValue;
  if (!els.promptTemplateManageSelect.value) {
    els.promptTemplateManageSelect.value = "";
  }
  if (els.defaultPresetInput) {
    els.defaultPresetInput.value = currentDefaultValue;
    if (!els.defaultPresetInput.value) {
      els.defaultPresetInput.value = "";
    }
  }
}

function renderSidebarPromptPresets() {
  els.sidebarPromptPresets.replaceChildren();
  for (const template of topSidebarPresets(state.conversations, state.promptTemplates)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sidebar-text-button sidebar-prompt-button";
    const label = localizedTemplateName(template);
    button.setAttribute("aria-label", label);
    const icon = document.createElement("span");
    icon.className = "icon-slot";
    icon.setAttribute("aria-hidden", "true");
    icon.append(createIcon(iconForSelectOption(els.promptTemplateSelect, { value: template.id })));
    const text = document.createElement("span");
    text.className = "menu-label";
    text.textContent = label;
    button.append(icon, text);
    button.addEventListener("click", async () => {
      if (await requestCloseSettingsPage()) applyPromptPreset(template.id, { fromSidebar: true });
    });
    els.sidebarPromptPresets.append(button);
  }
  syncSidebarActionTooltips();
}

function appendPromptTemplateGroup(label, templates, select = els.promptTemplateSelect) {
  if (!templates.length) {
    return;
  }

  const group = document.createElement("optgroup");
  group.label = label;

  for (const template of templates) {
    const option = document.createElement("option");
    option.value = template.id;
    option.textContent = localizedTemplateName(template);
    option.dataset.custom = template.custom ? "true" : "false";
    group.append(option);
  }

  select.append(group);
}

function getPromptTemplate(id) {
  return [...BUILT_IN_PROMPT_TEMPLATES, ...state.promptTemplates].find((template) => template.id === id);
}

function countVisibleMessages(messages) {
  return messages.filter((message) => message.role !== "system").length;
}

function localizedTemplateName(template) {
  const language = uiLanguage();
  return BUILT_IN_PROMPT_TEMPLATE_LOCALES[template.id]?.[language]?.name
    || (language === "en-US" && template.nameEn ? template.nameEn : template.name);
}

function localizedTemplateContent(template) {
  const language = uiLanguage();
  return BUILT_IN_PROMPT_TEMPLATE_LOCALES[template.id]?.[language]?.content
    || (language === "en-US" && template.contentEn ? template.contentEn : template.content);
}

function defaultTranslationLanguageName() {
  const language = normalizeLanguage(state.settings.translationLanguage, DEFAULT_SETTINGS.translationLanguage);
  return WorkspaceText.languageName(language) || WorkspaceText.languageName(DEFAULT_SETTINGS.translationLanguage);
}

function resolvePromptTemplateVariables(content) {
  const withLanguage = DEFAULT_TRANSLATION_LANGUAGE_VARIABLES.reduce(
    (resolved, variable) => resolved.split(variable).join(defaultTranslationLanguageName()),
    content
  );
  return TRANSLATION_STYLE_VARIABLES.reduce(
    (resolved, variable) => resolved.split(variable).join(translationStyleInstruction()),
    withLanguage
  );
}

function translationStyleInstruction() {
  const style = TRANSLATION_STYLES.includes(state.settings.translationStyle)
    ? state.settings.translationStyle
    : DEFAULT_SETTINGS.translationStyle;
  const instructions = {
    balanced: "Natural and accurate, balancing source meaning with target-language fluency.",
    faithful: "Faithful to the source, preserving structure, terminology, tone, and nuance where possible.",
    polished: "Polished and fluent, improving readability and flow without changing meaning.",
    professional: "Professional and formal, suitable for business, academic, research, or other formal contexts."
  };

  return instructions[style] || instructions.balanced;
}

function fillPromptTemplateEditor(template = null) {
  els.promptTemplateNameInput.value = template ? localizedTemplateName(template) : "";
  els.promptTemplateContentInput.value = template ? localizedTemplateContent(template) : "";
  state.lastPromptTemplateManageValue = template?.id || "";
  setPromptTemplateDirty(false);
}

function setPromptTemplateDirty(dirty) {
  state.promptTemplateDirty = Boolean(dirty);
  els.promptTemplateContentInput?.classList.toggle("dirty", state.promptTemplateDirty);
  els.promptTemplateNameInput?.classList.toggle("dirty", state.promptTemplateDirty);
}

function cloneSettings(settings) {
  if (settings === undefined) {
    return undefined;
  }
  return JSON.parse(JSON.stringify(settings || {}));
}

function captureSettingsSnapshot({ resetPrompt = true } = {}) {
  state.settingsSnapshot = cloneSettings(state.settings);
  setSettingsSectionDirty("general", false);
  setSettingsSectionDirty("model", false);
  if (resetPrompt) {
    setPromptTemplateDirty(false);
  }
}

function setSettingsSectionDirty(section, dirty) {
  if (section === "prompt") {
    setPromptTemplateDirty(dirty);
    return;
  }
  state.settingsDirtySections[section] = Boolean(dirty);
  document.querySelector(`#${section}SettingsPanel`)?.classList.toggle("dirty", Boolean(dirty));
}

function isSettingsSectionDirty(section) {
  return section === "prompt" ? state.promptTemplateDirty : Boolean(state.settingsDirtySections[section]);
}

function restoreSettingsKeys(keys) {
  if (!state.settingsSnapshot) return;
  for (const key of keys) {
    if (key === "modelConfigs") {
      state.settings.modelConfigs = cloneSettings(state.settingsSnapshot.modelConfigs || {});
    } else {
      state.settings[key] = cloneSettings(state.settingsSnapshot[key]);
    }
  }
}

function updateSettingsSnapshotKeys(keys) {
  if (!state.settingsSnapshot) {
    state.settingsSnapshot = cloneSettings(state.settings);
    return;
  }
  for (const key of keys) {
    state.settingsSnapshot[key] = cloneSettings(state.settings[key]);
  }
}

function discardSettingsSection(section) {
  if (section === "general") {
    restoreSettingsKeys(GENERAL_SETTINGS_KEYS);
    applyTheme();
    render();
  } else if (section === "model") {
    restoreSettingsKeys(MODEL_SETTINGS_KEYS);
    syncSettingsToForm();
    renderToolbarModelOptions(getActiveConfig());
    maybeAutoCheckLocalModel();
    syncCustomSelects();
  } else if (section === "prompt") {
    fillPromptTemplateEditor(getPromptTemplate(els.promptTemplateManageSelect.value));
  }
  setSettingsSectionDirty(section, false);
}

async function autoSaveGeneralSettings(applyChange, afterChange = () => {}) {
  const previousSettings = cloneSettings(state.settings);
  try {
    applyChange();
    afterChange();
    await saveSettings();
    updateSettingsSnapshotKeys(GENERAL_SETTINGS_KEYS);
    setSettingsSectionDirty("general", false);
    pushSystemMessage(t("settingsAutoSaved"));
  } catch (error) {
    state.settings = previousSettings;
    syncSettingsToForm();
    applyTheme();
    render();
    syncCustomSelects();
    pushSystemMessage(t("settingsSaveFailed"));
  }
}

async function confirmDiscardSettingsSection(section) {
  if (!isSettingsSectionDirty(section)) {
    return true;
  }

  const shouldDiscard = await confirmWorkspaceAction(section === "prompt" ? t("promptTemplateUnsaved") : t("settingsUnsaved"));
  if (shouldDiscard) {
    discardSettingsSection(section);
  }
  return shouldDiscard;
}

async function confirmDiscardAllSettingsChanges() {
  for (const section of ["general", "model", "prompt"]) {
    if (!await confirmDiscardSettingsSection(section)) {
      return false;
    }
  }
  return true;
}

function confirmDiscardPromptTemplateChanges() {
  return confirmDiscardSettingsSection("prompt");
}

function currentPromptTemplateDraft() {
  return {
    name: els.promptTemplateNameInput.value.trim(),
    content: els.promptTemplateContentInput.value.trim()
  };
}

function makePromptTemplateId() {
  return `custom-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function savePromptTemplateDraft({ forceNew = false } = {}) {
  const { name, content } = currentPromptTemplateDraft();
  if (!content) {
    pushSystemMessage(t("promptTemplateEmpty"));
    return "";
  }

  if (!name) {
    pushSystemMessage(t("promptTemplateName"));
    return "";
  }

  const selected = !forceNew
    ? state.promptTemplates.find((item) => item.id === els.promptTemplateManageSelect.value)
    : null;
  let savedId = selected?.id || makePromptTemplateId();
  if (selected) {
    selected.name = name.slice(0, 40);
    selected.content = content;
  } else {
    state.promptTemplates.push({
      id: savedId,
      name: name.slice(0, 40),
      content,
      custom: true
    });
  }

  await savePromptTemplates();
  renderPromptTemplates();
  els.promptTemplateManageSelect.value = savedId;
  state.lastPromptTemplateManageValue = savedId;
  setPromptTemplateDirty(false);
  syncCustomSelects();
  return savedId;
}

let cancelSidebarEdit;

function renderConversations() {
  cancelSidebarEdit?.();
  els.conversationList.innerHTML = "";
  const searchQuery = normalizeSearchText(state.conversationSearchQuery);
  let renderedCount = 0;

  for (const folder of state.conversationFolders) {
    const folderConversations = state.conversations.filter((conversation) => conversation.folderId === folder.id);
    const visibleFolderConversations = folderConversations.filter((conversation) => conversationMatchesSearch(conversation, searchQuery));
    if (searchQuery && !visibleFolderConversations.length) {
      continue;
    }
    const group = document.createElement("section");
    group.className = "conversation-folder";
    group.dataset.folderId = folder.id;

    const header = document.createElement("div");
    header.className = "conversation-folder-header";
    header.dataset.folderId = folder.id;

    const icon = document.createElement("span");
    icon.className = "conversation-icon";
    icon.append(createIcon("folder", { size: 16 }));

    const title = document.createElement("span");
    title.className = "conversation-title";
    title.textContent = folder.name || t("folderName");

    const meta = document.createElement("span");
    meta.className = "conversation-meta";
    meta.textContent = t("folderMessagesCount", { count: folderConversations.length });

    const actions = document.createElement("span");
    actions.className = "folder-actions";

    const menuToggle = document.createElement("button");
    menuToggle.type = "button";
    menuToggle.className = "conversation-menu-toggle";
    menuToggle.dataset.action = "folder-menu";
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", t("folderActionsMenu"));
    menuToggle.append(createIcon("moreHorizontal", { size: 16 }));

    const menu = document.createElement("span");
    menu.className = "conversation-action-menu hidden";
    menu.append(
      createConversationMenuAction("rename-folder", "edit", t("rename")),
      createConversationMenuAction("delete-folder", "trash", t("delete"), "danger")
    );

    actions.append(menuToggle, menu);
    header.append(icon, title, meta, actions);
    group.append(header);

    const items = document.createElement("div");
    items.className = "conversation-folder-items";
    for (const conversation of visibleFolderConversations) {
      items.append(createConversationItem(conversation, { inFolder: true }));
      renderedCount += 1;
    }
    group.append(items);
    els.conversationList.append(group);
  }

  const ungrouped = state.conversations
    .filter((conversation) => !conversation.folderId || !state.conversationFolders.some((folder) => folder.id === conversation.folderId))
    .filter((conversation) => conversationMatchesSearch(conversation, searchQuery));
  const ungroupedGroup = document.createElement("section");
  ungroupedGroup.className = "conversation-ungrouped";
  ungroupedGroup.setAttribute("aria-label", t("ungroupedChats"));

  let currentSection = "";
  for (const conversation of ungrouped) {
    const section = conversationSectionLabel(conversation.updatedAt || conversation.createdAt || Date.now());
    if (section !== currentSection) {
      currentSection = section;
      const header = document.createElement("div");
      header.className = "conversation-section";
      header.textContent = section;
      ungroupedGroup.append(header);
    }

    ungroupedGroup.append(createConversationItem(conversation));
    renderedCount += 1;
  }

  if ((!searchQuery && state.conversationFolders.length) || ungrouped.length) {
    els.conversationList.append(ungroupedGroup);
  }

  if (searchQuery && renderedCount === 0) {
    const empty = document.createElement("div");
    empty.className = "conversation-empty";
    empty.textContent = t("noSearchResults");
    els.conversationList.append(empty);
  }
}

function createConversationItem(conversation, options = {}) {
  const button = document.createElement("div");
  button.className = `conversation-item ${conversation.id === state.activeConversationId ? "active" : ""}`;
  button.dataset.id = conversation.id;
  button.draggable = true;

  const icon = document.createElement("span");
  icon.className = "conversation-icon";
  icon.append(createIcon(getConversationMode(conversation) === "translate" ? "languages" : "messageCircle", { size: 16 }));

  const title = document.createElement("button");
  title.type = "button";
  title.className = "conversation-title conversation-open";
  title.textContent = conversation.title || t("newChatTitle");

  const meta = document.createElement("span");
  meta.className = "conversation-meta";
  meta.textContent = t("messagesCount", { count: countVisibleMessages(conversation.messages) });

  const actions = document.createElement("span");
  actions.className = "conversation-actions";

  const menuToggle = document.createElement("button");
  menuToggle.type = "button";
  menuToggle.className = "conversation-menu-toggle";
  menuToggle.dataset.action = "menu";
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", t("actionsMenu"));
  menuToggle.append(createIcon("moreHorizontal", { size: 16 }));

  const menu = document.createElement("span");
  menu.className = "conversation-action-menu hidden";
  const menuActions = [
    createConversationMenuAction("rename", "edit", t("rename")),
    createConversationMenuAction("exportMarkdown", "fileDown", t("exportMarkdown"))
  ];
  if (options.inFolder) {
    menuActions.push(createConversationMenuAction("removeFromFolder", "folderOutput", t("removeFromFolder")));
  }
  menuActions.push(createConversationMenuAction("delete", "trash", t("delete"), "danger"));
  menu.append(...menuActions);

  actions.append(menuToggle, menu);
  button.append(icon, title, meta, actions);
  return button;
}

function createConversationMenuAction(action, iconName, label, extraClass = "") {
  const item = document.createElement("button");
  item.type = "button";
  item.className = `conversation-action ${extraClass}`.trim();
  item.dataset.action = action;
  setIconContent(item, iconName, label);
  return item;
}

function closeConversationMenus(exceptMenu = null) {
  for (const menu of els.conversationList.querySelectorAll(".conversation-action-menu")) {
    if (menu !== exceptMenu) {
      menu.classList.add("hidden");
      menu.parentElement?.classList.remove("menu-open");
      menu.parentElement?.querySelector(".conversation-menu-toggle")?.setAttribute("aria-expanded", "false");
      menu.closest(".conversation-item, .conversation-folder-header")?.classList.remove("menu-open");
    }
  }

  for (const toggle of els.conversationList.querySelectorAll(".conversation-menu-toggle")) {
    const menu = toggle.parentElement?.querySelector(".conversation-action-menu");
    toggle.setAttribute("aria-expanded", menu && !menu.classList.contains("hidden") ? "true" : "false");
  }
}

function conversationSectionLabel(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfLastWeek = startOfToday - 7 * 24 * 60 * 60 * 1000;
  const time = date.getTime();

  if (time >= startOfToday) return t("todaySection");
  if (time >= startOfYesterday) return t("yesterdaySection");
  if (time >= startOfLastWeek) return t("lastWeekSection");
  return t("earlierSection");
}

function getMessagesBottomDistance() {
  if (!els.messages) return 0;
  return els.messages.scrollHeight - els.messages.scrollTop - els.messages.clientHeight;
}

function isMessagesNearBottom(threshold = MESSAGE_BOTTOM_THRESHOLD) {
  return getMessagesBottomDistance() <= threshold;
}

function updateScrollToBottomButton() {
  if (!els.scrollToBottom || !els.messages) return;
  const showButton = getMessagesBottomDistance() > MESSAGE_BOTTOM_THRESHOLD;
  els.scrollToBottom.classList.toggle("hidden", !showButton);
  els.scrollToBottom.setAttribute("aria-hidden", String(!showButton));
}

function scrollMessagesToBottom({ smooth = false } = {}) {
  if (!els.messages) return;

  const jumpToBottom = () => {
    if (smooth) {
      els.messages.scrollTo({ top: els.messages.scrollHeight, behavior: "smooth" });
    } else {
      els.messages.scrollTop = els.messages.scrollHeight;
    }
  };

  jumpToBottom();
  updateScrollToBottomButton();
  if (!smooth) {
    requestAnimationFrame(() => {
      jumpToBottom();
      updateScrollToBottomButton();
      requestAnimationFrame(() => {
        jumpToBottom();
        updateScrollToBottomButton();
      });
    });
  }
}

function renderMessages() {
  const conversation = getActiveConversation();
  const messages = conversation?.messages || [];
  const requestError = state.requestErrors.get(conversation?.id);
  const visibleMessages = messages
    .map((message, index) => ({ message, index }))
    .filter((item) => item.message.role !== "system");
  const shouldStickToBottom = isMessagesNearBottom();
  const previousBottomDistance = getMessagesBottomDistance();
  els.messages.innerHTML = "";

  if (!visibleMessages.length && !requestError) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = t("emptyState");
    els.messages.append(empty);
    updateScrollToBottomButton();
    return;
  }

  for (const { message, index } of visibleMessages) {
    const row = document.createElement("div");
    row.className = `message-row ${message.role}`;

    const item = document.createElement("article");
    item.className = `message ${message.role}`;
    item.dataset.index = String(index);

    const actions = createMessageActions(index, message);
    const content = document.createElement("div");
    content.className = "message-content";
    renderMessageBody(content, message);

    const meta = createMessageMeta(message);
    const reasoning = createMessageReasoning(message);
    if (reasoning) item.append(reasoning);
    if (message.role === "user" && message.promptPreset) {
      const presetLabel = document.createElement("div");
      presetLabel.className = "message-preset-label";
      presetLabel.textContent = message.promptPreset.name;
      item.append(presetLabel);
    }
    item.append(content);
    if (meta) {
      item.append(meta);
    }
    item.append(actions);

    row.append(item);
    els.messages.append(row);
  }
  if (requestError) els.messages.append(renderRequestError(conversation, requestError));

  requestAnimationFrame(() => {
    if (shouldStickToBottom) {
      scrollMessagesToBottom();
    } else {
      els.messages.scrollTop = Math.max(0, els.messages.scrollHeight - els.messages.clientHeight - previousBottomDistance);
      updateScrollToBottomButton();
    }
  });
}

function renderRequestError(conversation, error) {
  const row = document.createElement("div");
  row.className = "message-row";
  const card = document.createElement("div");
  card.className = "message request-error";
  const detail = document.createElement("div");
  detail.className = "message-content";
  detail.textContent = error.detail;
  const actions = document.createElement("div");
  actions.className = "request-error-actions";
  const addAction = (key, action) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary";
    button.textContent = t(key);
    button.addEventListener("click", action);
    actions.append(button);
  };
  addAction("modelSettings", () => {
    showSettingsPage(true);
    activateSettingsTab("model");
  });
  if (error.requestMessages) {
    addAction("retryRequest", () => withConversationEdit(async (current) => {
      if (current.id !== conversation.id || state.requestErrors.get(current.id) !== error) return;
      if (!WorkspaceStorage.equal(current.messages, error.history)) {
        state.requestErrors.delete(current.id);
        renderMessages();
        pushSystemMessage(t("workspaceConflict"));
        return;
      }
      const config = getActiveConfig();
      if (!config.endpoint || !config.model) {
        error.detail = t("missingEndpointModel");
        renderMessages();
        return;
      }
      state.sending = true;
      await generateAssistantResponse(current, config, error.requestMessages);
    }, { checkMessages: true }));
  }
  const command = error.detail.match(/OLLAMA_ORIGINS="chrome-extension:\/\/\*,moz-extension:\/\/\*"/)?.[0];
  if (command) {
    addAction("copyMessage", async () => {
      try {
        await navigator.clipboard.writeText(command);
        pushSystemMessage(t("copied"));
      } catch {
        pushSystemMessage(t("copyFailed"));
      }
    });
  }
  addAction("dismissRequestError", () => {
    state.requestErrors.delete(conversation.id);
    renderMessages();
    els.promptInput.focus();
  });
  card.append(detail, actions);
  row.append(card);
  return row;
}

function renderMessageBody(container, message, streaming = false) {
  if (message.pending && !message.content) {
    if (!container.firstChild) container.append(createThinkingIndicator(Boolean(message.thinkingEnabled)));
  } else {
    renderMessageContent(container, message.content, message.role, streaming);
  }
}

function createMessageReasoning(message) {
  if (message.role !== "assistant" || typeof message.reasoning !== "string" || !message.reasoning.trim()) return null;

  const details = document.createElement("details");
  details.className = "message-reasoning";
  details.open = reasoningPreferences.get(message) ?? Boolean(message.pending);
  const summary = document.createElement("summary");
  summary.textContent = t("thinkingMode");
  summary.addEventListener("click", () => reasoningPreferences.set(message, !details.open));
  const text = document.createElement("div");
  text.className = "message-reasoning-text";
  text.textContent = message.reasoning;
  details.append(summary, text);
  return details;
}

function renderStreamingMessage(conversation, message, complete = false) {
  if (getActiveConversation() !== conversation) return;
  const index = conversation.messages.indexOf(message);
  const item = els.messages.querySelector(`.message.assistant[data-index="${index}"]`);
  if (!item) return;

  const nearBottom = isMessagesNearBottom();
  const content = item.querySelector(".message-content");
  const reasoningText = item.querySelector(".message-reasoning-text");
  if (reasoningText) {
    reasoningText.textContent = message.reasoning;
    const disclosure = reasoningText.parentElement;
    if (disclosure) disclosure.open = reasoningPreferences.get(message) ?? Boolean(message.pending);
  } else {
    const reasoning = createMessageReasoning(message);
    if (reasoning) item.prepend(reasoning);
  }
  renderMessageBody(content, message, complete ? "final" : true);
  if (complete) {
    item.querySelector(".message-meta")?.remove();
    const meta = createMessageMeta(message);
    if (meta) item.querySelector(".message-actions")?.before(meta);
  }
  if (nearBottom) els.messages.scrollTop = els.messages.scrollHeight;
  updateScrollToBottomButton();
  return true;
}

function createMessageMeta(message) {
  if (message.role !== "assistant" || !message.stats) {
    return null;
  }

  const meta = document.createElement("div");
  meta.className = "message-meta";
  const parts = [];
  if (message.stats.finishReason === "length") parts.push(t("outputLimitReached"));
  if (Number.isFinite(message.stats.elapsedMs)) {
    parts.push(`${t("elapsed")} ${formatDuration(message.stats.elapsedMs)}`);
  }
  if (Number.isFinite(message.stats.firstTokenMs)) {
    parts.push(`${t("firstToken")} ${formatDuration(message.stats.firstTokenMs)}`);
  }
  if (Number.isFinite(message.stats.evalDurationMs)) {
    parts.push(`${t("localEval")} ${formatDuration(message.stats.evalDurationMs)}`);
  }
  const totalTokens = (message.stats.promptTokens || 0) + (message.stats.completionTokens || 0);
  if (totalTokens) {
    parts.push(`${t("approxTokens")} ${totalTokens}`);
  }
  meta.textContent = parts.join(" · ");
  return parts.length ? meta : null;
}

function formatDuration(ms) {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)}s`;
}

function createMessageActions(index, message) {
  const actions = document.createElement("div");
  actions.className = "message-actions";

  const copy = createMessageAction(t("copyMessage"), "copy", index);
  const regenerate = createMessageAction(t("regenerateMessage"), "regenerate", index);
  const continueFrom = createMessageAction(t("continueMessage"), "continue", index);
  const remove = createMessageAction(t("deleteMessage"), "delete", index);

  actions.append(copy);
  if (message.role !== "system") {
    actions.append(regenerate, continueFrom);
  }
  actions.append(remove);
  return actions;
}

function createMessageAction(label, action, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "message-action";
  button.dataset.action = action;
  button.dataset.index = String(index);
  setTooltip(button, label);
  button.append(createIcon(ACTION_ICON_MAP[action], { size: 14 }));
  return button;
}

function roleLabel(role) {
  if (role === "user") return "You";
  if (role === "assistant") return "Assistant";
  return "System";
}

function createThinkingIndicator(thinkingEnabled = false) {
  const indicator = document.createElement("div");
  indicator.className = "thinking";

  const text = document.createElement("span");
  text.textContent = thinkingEnabled ? t("thinking") : t("responding");

  const dots = document.createElement("span");
  dots.className = "typing-dots";
  dots.append(document.createElement("span"), document.createElement("span"), document.createElement("span"));

  indicator.append(text, dots);
  return indicator;
}

function applyPreset(presetKey) {
  saveCurrentModelConfig();
  const preset = MODEL_PRESETS[presetKey];
  const config = getModelConfigForPreset(presetKey);
  state.settings.preset = presetKey;
  applyModelConfigToSettings(config);
  applyDefaultPromptSelection(config);

  if (!preset) {
    syncSettingsToForm();
    return;
  }

  state.settings.provider = config.provider || "custom";
  syncSettingsToForm();
}

function applyDefaultPromptSelection(config) {
  const presetId = config.defaultPresetId || "";
  if (presetId && getPromptTemplate(presetId)) {
    els.promptTemplateSelect.value = presetId;
    syncPromptPreset();
  }
}

async function loadOllamaModels({ requestPermission = false } = {}) {
  if (els.testOllama?.disabled) return;
  const config = readModelFormConfig();
  if (config.apiFormat !== "ollama") return;
  const revision = ++healthCheckRevision;
  const isCurrent = () => revision === healthCheckRevision;

  try {
    if (els.testOllama) {
      els.testOllama.disabled = true;
      setButtonContent(els.testOllama, t("testing"), "refreshCw");
    }
    setHealthStatus("checking");
    if (requestPermission && !await requestConfiguredEndpointPermission((detail) => {
      if (isCurrent()) setHealthStatus("bad", detail);
    })) return;
    if (!isCurrent()) return;
    const response = await extensionApi.runtime.sendMessage({
      type: "ollama:tags",
      payload: {
        endpoint: config.endpoint,
        language: state.settings.language || DEFAULT_SETTINGS.language
      }
    });

    if (!isCurrent()) return;
    if (!response?.ok) {
      throw new Error(response?.error || t("ollamaConnectionFailed"));
    }

    renderOllamaModelOptions(response.models || []);
    setHealthStatus("ok", t("ollamaFoundModels", { count: (response.models || []).length }));
    persistCurrentProviderFields();
    setSettingsSectionDirty("model", true);
  } catch (error) {
    if (!isCurrent()) return;
    renderOllamaModelOptions([]);
    setHealthStatus("bad", error.message || t("ollamaConnectionFailed"));
    pushSystemMessage(`${error.message || t("ollamaConnectionFailed")} (${config.endpoint})`);
  } finally {
    if (els.testOllama) {
      els.testOllama.disabled = false;
      setButtonContent(els.testOllama, t("testOllama"), "refreshCw");
    }
  }
}

function renderOllamaModelOptions(models) {
  els.ollamaModelSelect.innerHTML = "";

  if (!models.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = t("noModelsFound");
    els.ollamaModelSelect.append(option);
    return;
  }

  for (const model of models) {
    const option = document.createElement("option");
    option.value = model;
    option.textContent = model;
    option.selected = model === els.modelInput.value.trim();
    els.ollamaModelSelect.append(option);
  }

  if (!models.includes(els.modelInput.value.trim())) {
    els.ollamaModelSelect.value = models[0];
    els.modelInput.value = models[0];
  }

  state.settings.customModel = els.modelInput.value.trim();
  state.settings.customFormat = "ollama";
  renderToolbarModelOptions(getActiveConfig());
  syncCustomSelects();
}

function renderToolbarModelOptions(config = getActiveConfig()) {
  const currentModel = config.model || "";
  const ollamaModels = [...els.ollamaModelSelect.options]
    .map((option) => option.value)
    .filter(Boolean);

  els.toolbarModelSelect.innerHTML = "";

  const currentValue = toolbarModelValueFor(config);
  const presetGroup = document.createElement("optgroup");
  presetGroup.label = t("modelPreset");
  const customConfig = ensureModelConfigs().custom;
  const activeCustom = state.settings.preset === "custom";
  const customModel = activeCustom ? currentModel : customConfig?.modelName || customConfig?.model || "";
  const hasCustomConfig = customConfig && customConfig.apiFormat !== "ollama"
    && (customConfig.baseUrl || customConfig.endpoint) && customModel;
  if (activeCustom || hasCustomConfig) {
    const customOption = document.createElement("option");
    customOption.value = "preset:custom";
    customOption.textContent = customModel
      ? `${t("presetCustom")} · ${customModel}`
      : t("presetCustom");
    customOption.selected = customOption.value === currentValue;
    presetGroup.append(customOption);
  }

  if (!currentValue && currentModel) {
    const option = document.createElement("option");
    option.value = `current:${currentModel}`;
    option.textContent = `${t("customApi")} · ${currentModel}`;
    option.selected = true;
    presetGroup.append(option);
  }
  for (const [key, preset] of Object.entries(MODEL_PRESETS)) {
    if (!preset) {
      continue;
    }
    const option = document.createElement("option");
    option.value = `preset:${key}`;
    const presetConfig = key === state.settings.preset ? config : getModelConfigForPreset(key);
    const model = presetConfig.modelName || presetConfig.model || preset.model;
    option.textContent = `${presetLabel(key)} · ${model}`;
    option.selected = option.value === currentValue;
    presetGroup.append(option);
  }
  els.toolbarModelSelect.append(presetGroup);

  const localGroup = document.createElement("optgroup");
  localGroup.label = t("presetOllamaProxy");
  const localModels = new Set(ollamaModels);
  if (config.apiFormat === "ollama" && currentModel) {
    localModels.add(currentModel);
  }
  if (!localModels.size) {
    localModels.add(DEFAULT_SETTINGS.ollamaModel);
  }
  for (const model of localModels) {
    const option = document.createElement("option");
    option.value = `model:${model}`;
    option.textContent = model;
    option.selected = option.value === currentValue;
    localGroup.append(option);
  }
  els.toolbarModelSelect.append(localGroup);

  if (!els.toolbarModelSelect.value) {
    els.toolbarModelSelect.value = currentValue || (currentModel ? `current:${currentModel}` : "");
  }
}

function toolbarModelValueFor(config) {
  if (config.apiFormat === "ollama") {
    return config.model ? `model:${config.model}` : `preset:ollama-proxy`;
  }

  if (state.settings.preset === "custom") {
    return "preset:custom";
  }

  if (MODEL_PRESETS[state.settings.preset]) {
    return `preset:${state.settings.preset}`;
  }

  return "";
}

function persistCurrentProviderFields() {
  state.settings.customEndpoint = els.endpointInput.value.trim() || DEFAULT_SETTINGS.customEndpoint;
  state.settings.customModel = els.modelInput.value.trim();
  state.settings.customApiKey = els.apiKeyInput.value.trim();
  state.settings.customFormat = els.customFormatInput.value === "ollama" ? "ollama" : "openai";
  state.settings.provider = state.settings.customFormat === "ollama" ? "ollama" : "custom";
  if (state.settings.customFormat === "openai") {
    state.settings.customEndpoint = normalizeOpenAiEndpoint(state.settings.customEndpoint);
  }

  if (state.settings.customFormat === "ollama") {
    state.settings.preset = "ollama-proxy";
    state.settings.customEndpoint = normalizeOllamaEndpoint(state.settings.customEndpoint);
    state.settings.ollamaEndpoint = state.settings.customEndpoint;
    state.settings.ollamaModel = state.settings.customModel || state.settings.ollamaModel;
    els.presetInput.value = state.settings.preset;
  }
  els.endpointInput.value = state.settings.customEndpoint;
  els.modelInput.value = state.settings.customModel;
  els.apiKeyInput.value = state.settings.customApiKey;
  els.customFormatInput.value = state.settings.customFormat;
  saveCurrentModelConfig();
  const parameters = ModelParameters.normalize({ endpoint: state.settings.customEndpoint,
    model: state.settings.customModel, apiFormat: state.settings.customFormat,
    temperature: els.temperatureInput.value, maxTokens: els.maxTokensInput.value,
    thinkingEnabled: state.settings.thinkingEnabled });
  state.settings.temperature = parameters.temperature;
  state.settings.maxTokens = parameters.maxTokens;
  state.settings.historyLimit = Math.floor(ModelParameters.number(els.historyLimitInput.value, DEFAULT_SETTINGS.historyLimit, 1, 30));
  state.settings.systemPrompt = els.systemPromptInput.value.trim();
  state.settings.defaultPresetId = els.defaultPresetInput.value || "";
  state.settings.memoryEnabled = Boolean(els.memoryEnabledInput.checked);
  state.settings.thinkingEnabled = Boolean(state.settings.thinkingEnabled);
  state.settings.language = normalizeLanguage(els.languageInput.value);
  state.settings.answerLanguage = normalizeLanguage(els.answerLanguageInput.value);
  state.settings.translationStyle = TRANSLATION_STYLES.includes(els.translationStyleInput.value)
    ? els.translationStyleInput.value
    : DEFAULT_SETTINGS.translationStyle;
  state.settings.fontSize = FONT_SIZES.includes(els.fontSizeInput.value) ? els.fontSizeInput.value : DEFAULT_SETTINGS.fontSize;
  state.settings.colorScheme = COLOR_SCHEMES.includes(els.colorSchemeInput.value) ? els.colorSchemeInput.value : DEFAULT_SETTINGS.colorScheme;
  applyTheme();
}

function preferredOllamaEndpoint() {
  if (state.settings.customFormat === "ollama" && state.settings.customEndpoint) {
    return state.settings.customEndpoint;
  }
  return state.settings.ollamaEndpoint || DEFAULT_SETTINGS.ollamaEndpoint;
}

function normalizeOpenAiEndpoint(endpoint) {
  try {
    const url = new URL(endpoint);
    const path = url.pathname.replace(/\/+$/, "");
    if (!path || path === "/") {
      url.pathname = "/v1/chat/completions";
    } else if (path === "/v1") {
      url.pathname = "/v1/chat/completions";
    }
    return url.toString();
  } catch (error) {
    return endpoint;
  }
}

function normalizeOllamaEndpoint(endpoint) {
  try {
    const url = new URL(endpoint);
    if (url.protocol === "http:" && url.hostname === "localhost") {
      url.hostname = "127.0.0.1";
    }
    if (url.protocol === "http:" && url.hostname === "127.0.0.1" && !url.port) {
      url.port = "11434";
    }
    url.pathname = "/api/chat";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch (error) {
    return endpoint;
  }
}

function configuredEndpointHostPattern() {
  const endpoint = els.endpointInput.value.trim() || DEFAULT_SETTINGS.customEndpoint;
  let url;
  try {
    url = new URL(els.customFormatInput.value === "ollama" ? normalizeOllamaEndpoint(endpoint) : endpoint);
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.hostname.includes("*")) {
    return null;
  }
  return `${url.protocol}//${url.hostname}/*`;
}

async function requestConfiguredEndpointPermission(report = pushSystemMessage) {
  if (!extensionApi.permissions?.request) return true;
  const origin = configuredEndpointHostPattern();
  if (!origin) {
    report(t("endpointInvalid"));
    return false;
  }
  try {
    const granted = await extensionApi.permissions.request({ origins: [origin] });
    if (granted && origin === configuredEndpointHostPattern()) return true;
  } catch {
    // Chrome may reject a request if the permission dialog cannot be opened.
  }
  report(t("endpointPermissionRequired"));
  return false;
}

async function withConversationEdit(edit, { checkMessages = false } = {}) {
  if (state.sending) return;
  const conversation = getActiveConversation();
  const messages = conversation.messages;
  const run = async (lock) => {
    if (lock) {
      await refreshSharedWorkspace();
      if (state.sending) return;
      const current = getActiveConversation();
      if (current.id === conversation.id
          && (!checkMessages || WorkspaceStorage.equal(messages, current.messages))) {
        return edit(current);
      }
    }
    pushSystemMessage(t("workspaceConflict"));
  };
  if (navigator.locks) {
    await navigator.locks.request(`lemon-cha.edit.${conversation.id}`, { ifAvailable: true }, run);
  } else {
    await run(true);
  }
}

async function submitPrompt(conversation, prompt, options = {}) {
  const config = getActiveConfig();
  const shouldGenerateTitle = conversation.messages.length === 0 || conversation.title === t("newChatTitle");
  const requestPrompt = options.requestPrompt || prompt;

  if (!config.endpoint || !config.model) {
    state.requestErrors.set(conversation.id, { detail: t("missingEndpointModel") });
    renderMessages();
    return;
  }

  els.promptInput.value = "";
  resizePromptInput();
  conversation.messages.push({
    role: "user", content: prompt,
    ...(options.promptPreset ? { promptPreset: options.promptPreset } : {})
  });
  if (conversation === state.draftConversation) {
    conversation.mode = state.composerMode;
    state.conversations.unshift(conversation);
    state.activeConversationId = conversation.id;
    state.draftConversation = null;
  }
  conversation.title = titleFromPrompt(conversation, prompt);
  conversation.updatedAt = Date.now();
  const requestMessages = getContextMessages(config, requestPrompt);
  state.sending = true;
  await saveConversations();
  render();

  await generateAssistantResponse(conversation, config, requestMessages);
  if (shouldGenerateTitle) {
    generateConversationTitle(conversation, config);
  }
}

function buildTranslationRequestPrompt(input) {
  const template = getPromptTemplate("translate-polish");
  const templateContent = template
    ? localizedTemplateContent(template)
    : TRANSLATION_PROMPT_TEMPLATE;
  return `${resolvePromptTemplateVariables(templateContent)}${input}`;
}

async function generateAssistantResponse(conversation, config, requestMessages) {
  state.requestErrors.delete(conversation.id);
  const stats = {
    startedAt: Date.now(),
    firstTokenMs: null,
    elapsedMs: null,
    promptTokens: WorkspaceText.estimateTokens(requestMessages.map((message) => message.content).join("\n")),
    completionTokens: 0,
    evalDurationMs: null
  };
  const assistantMessage = {
    role: "assistant",
    content: "",
    pending: true,
    thinkingEnabled: Boolean(config.thinkingEnabled),
    stats
  };
  state.streamingMessage = assistantMessage;
  conversation.messages.push(assistantMessage);
  render();

  let renderTimer = null;
  let reasoning = "";
  try {
    const meta = await requestChatCompletionStream(config, requestMessages, (delta, type) => {
      if (stats.firstTokenMs === null) {
        stats.firstTokenMs = Date.now() - stats.startedAt;
      }
      if (type === "reasoning") {
        reasoning += delta;
        if (config.thinkingEnabled) {
          assistantMessage.reasoning = (assistantMessage.reasoning || "") + delta;
        }
      } else {
        assistantMessage.pending = false;
        assistantMessage.content += delta;
      }
      conversation.updatedAt = Date.now();
      if (renderTimer === null) {
        renderTimer = setTimeout(() => {
          renderTimer = null;
          renderStreamingMessage(conversation, assistantMessage);
        }, 64);
      }
    });

    assistantMessage.pending = false;
    if (meta?.completionTokens == null) {
      stats.completionTokens = WorkspaceText.estimateTokens(`${reasoning}\n${assistantMessage.content}`);
    }
    applyResponseMeta(assistantMessage, meta);
    if (meta?.finishReason === "length") pushSystemMessage(t("outputLimitReached"));
    if (!assistantMessage.content) {
      assistantMessage.content = t("emptyModelReply");
    }
  } catch (error) {
    if (error.name === "AbortError") {
      assistantMessage.pending = false;
      stats.completionTokens = WorkspaceText.estimateTokens(`${reasoning}\n${assistantMessage.content}`);
      assistantMessage.content = assistantMessage.content
        ? `${assistantMessage.content}\n\n[${t("stoppedGeneration")}]`
        : `[${t("stoppedGeneration")}]`;
    } else {
      console.error("[lemon cha] chat request failed", {
        message: error.message || t("requestFailed"),
        provider: config.provider,
        apiFormat: config.apiFormat,
        endpoint: config.endpoint,
        model: config.model,
        requestMessageCount: requestMessages.length
      });
      conversation.messages = conversation.messages.filter((message) => message !== assistantMessage);
      state.requestErrors.set(conversation.id, {
        detail: error.message || t("requestFailed"),
        history: conversation.messages.slice(),
        requestMessages
      });
    }
  } finally {
    clearTimeout(renderTimer);
    assistantMessage.stats.elapsedMs = Date.now() - stats.startedAt;
    conversation.updatedAt = Date.now();
    state.streamingMessage = null;
    state.sending = false;
    const finalized = conversation.messages.includes(assistantMessage)
      && renderStreamingMessage(conversation, assistantMessage, true);
    await saveConversations();
    if (finalized) {
      renderConversations();
      syncSendingControls();
    } else {
      render();
    }
  }
}

function titleFromPrompt(conversation, prompt) {
  if (conversation.messages.length > 1 && conversation.title !== t("newChatTitle")) {
    return conversation.title;
  }
  return prompt.slice(0, 24) || t("newChatTitle");
}

function applyResponseMeta(message, meta) {
  if (!meta || !message.stats) return;
  message.stats.promptTokens = meta.promptTokens ?? message.stats.promptTokens;
  message.stats.completionTokens = meta.completionTokens ?? message.stats.completionTokens;
  message.stats.evalDurationMs = meta.evalDurationMs ?? message.stats.evalDurationMs;
  message.stats.localTotalMs = meta.totalDurationMs ?? null;
  message.stats.loadDurationMs = meta.loadDurationMs ?? null;
  message.stats.finishReason = meta.finishReason || "";
}

async function generateConversationTitle(conversation, config) {
  const titleMessages = serializeContextMessages(conversation.messages, 4);
  try {
    const response = await extensionApi.runtime.sendMessage({
      type: "llm:title",
      payload: {
        config,
        messages: titleMessages
      }
    });

    if (response?.ok && response.title) {
      conversation.title = response.title;
      conversation.updatedAt = Date.now();
      await saveConversations();
      renderConversations();
      updateChatTitle();
    }
  } catch (error) {
    // Title generation is opportunistic; chat should stay quiet if it fails.
  }
}

function getContextMessages(config, latestUserContent = null) {
  const messages = serializeContextMessages(getActiveMessages(), config.memoryEnabled ? config.historyLimit : 1);
  if (latestUserContent === null) {
    return messages;
  }

  const lastUserMessage = [...messages].reverse().find((message) => message.role === "user");
  if (lastUserMessage) {
    lastUserMessage.content = latestUserContent;
  }
  return messages;
}

function serializeContextMessages(messages, limit) {
  return ModelParameters.selectTurns(messages, limit)
    .map(({ role, content, promptPreset, reasoning }) => ({
      role, content: role === "user" ? composePresetPrompt(content, promptPreset) : content,
      ...(role === "assistant" && reasoning ? { reasoning_content: reasoning } : {})
    }));
}

function pushSystemMessage(content) {
  showToast(content);
}

function ensureToastRoot() {
  let root = document.querySelector("#toastRoot");
  if (!root) {
    root = document.createElement("div");
    root.id = "toastRoot";
    root.className = "toast-root";
    root.setAttribute("aria-live", "polite");
    document.body.append(root);
  }

  if (els.toast && els.toast.parentElement !== root) {
    root.append(els.toast);
  }

  return root;
}

function showToast(content) {
  if (!content) return;
  ensureToastRoot();
  clearTimeout(toastTimer);
  els.toast.textContent = content;
  els.toast.classList.remove("hidden", "toast-out");
  els.toast.classList.add("toast-in");
  toastTimer = setTimeout(() => {
    els.toast.classList.remove("toast-in");
    els.toast.classList.add("toast-out");
  }, 2600);
}

els.toast?.addEventListener("animationend", () => {
  if (els.toast.classList.contains("toast-out")) {
    els.toast.classList.add("hidden");
    els.toast.classList.remove("toast-out");
  }
});

function keepPromptCaretVisible() {
  const input = els.promptInput;
  if (!input) return;

  const selectionStart = input.selectionStart;
  const selectionEnd = input.selectionEnd;
  input.setSelectionRange(selectionStart, selectionEnd);

  if (selectionEnd >= input.value.length) {
    input.scrollTop = input.scrollHeight;
  }
}

function updateComposerSafeSpace() {
  const composerHeight = els.chatForm?.offsetHeight || 0;
  const safeSpace = Math.max(148, composerHeight + 24);
  document.documentElement.style.setProperty("--composer-safe-space", `${safeSpace}px`);
}

function resizePromptInput({ keepCaretVisible = false } = {}) {
  const input = els.promptInput;
  if (!input) return;

  const styles = window.getComputedStyle(input);
  const minHeight = Number.parseFloat(styles.minHeight) || 0;
  const maxHeight = Number.parseFloat(styles.maxHeight) || input.scrollHeight;

  input.style.height = "auto";
  const nextHeight = Math.min(Math.max(input.scrollHeight, minHeight), maxHeight);
  input.style.height = `${nextHeight}px`;
  input.style.overflowY = input.scrollHeight > maxHeight ? "auto" : "hidden";
  updateComposerSafeSpace();

  if (keepCaretVisible) {
    requestAnimationFrame(keepPromptCaretVisible);
  }
}

function clearComposerInput({ focus = false } = {}) {
  els.promptInput.value = "";
  resizePromptInput();
  els.promptTemplateSelect.value = "";
  syncPromptPreset();
  syncCustomSelects();

  if (focus) {
    requestAnimationFrame(() => {
      els.promptInput.focus();
      els.promptInput.setSelectionRange(0, 0);
      resizePromptInput({ keepCaretVisible: true });
    });
  }
}

async function copyMessage(index) {
  const message = getActiveMessages()[index];
  if (!message) return;
  try {
    await navigator.clipboard.writeText(message.content || "");
    pushSystemMessage(t("copied"));
  } catch {
    pushSystemMessage(t("copyFailed"));
  }
}

async function deleteMessage(conversation, index) {
  if (!conversation.messages[index]) return;
  conversation.messages.splice(index, 1);
  conversation.updatedAt = Date.now();
  await saveConversations();
  render();
}

async function regenerateFromMessage(conversation, index) {
  const message = conversation.messages[index];
  if (!message || message.role === "system") return;

  const config = getActiveConfig();
  const requestSource = message.role === "assistant"
    ? conversation.messages.slice(0, index)
    : conversation.messages.slice(0, index + 1);
  const requestMessages = serializeContextMessages(requestSource, config.memoryEnabled ? config.historyLimit : 1);

  conversation.messages = message.role === "assistant"
    ? conversation.messages.slice(0, index)
    : conversation.messages.slice(0, index + 1);
  conversation.updatedAt = Date.now();
  state.sending = true;
  await saveConversations();
  render();
  await generateAssistantResponse(conversation, config, requestMessages);
}

async function continueFromMessage(conversation, index) {
  const message = conversation.messages[index];
  if (!message || message.role === "system") return;

  const config = getActiveConfig();
  conversation.messages = conversation.messages.slice(0, index + 1);
  if (message.role === "assistant") {
    conversation.messages.push({ role: "user", content: t("continueFromHere") });
  }
  const requestMessages = serializeContextMessages(conversation.messages, config.memoryEnabled ? config.historyLimit : 1);
  conversation.updatedAt = Date.now();
  state.sending = true;
  await saveConversations();
  render();
  await generateAssistantResponse(conversation, config, requestMessages);
}

async function checkModelHealth(config, { requestPermission = false } = {}) {
  const revision = ++healthCheckRevision;
  const isCurrent = () => revision === healthCheckRevision;
  setHealthStatus("checking");

  try {
    if (requestPermission && !await requestConfiguredEndpointPermission((detail) => {
      if (isCurrent()) setHealthStatus("bad", detail);
    })) return;
    if (!isCurrent()) return;
    const response = await extensionApi.runtime.sendMessage({
      type: "llm:health",
      payload: { config }
    });

    if (!response?.ok) {
      throw new Error(response?.error || t("healthBad"));
    }
    if (isCurrent()) setHealthStatus("ok", response.detail || t("healthOk"));
  } catch (error) {
    if (isCurrent()) setHealthStatus("bad", error.message || t("healthBad"));
  }
}

function conversationToMarkdown(conversation) {
  const lines = [
    `# ${conversation.title || t("untitledChat")}`,
    "",
    `- Exported: ${new Date().toISOString()}`,
    `- Messages: ${countVisibleMessages(conversation.messages)}`,
    ""
  ];

  for (const message of conversation.messages.filter((item) => item.role !== "system")) {
    lines.push(`## ${roleLabel(message.role)}`, "");
    lines.push(message.content || "");
    lines.push("");
  }

  return lines.join("\n");
}

function exportConversationMarkdown(conversation) {
  if (!conversation) return;
  const markdown = conversationToMarkdown(conversation);
  const blob = new Blob([markdown], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeFileName(conversation.title || t("untitledChat"))}.md`;
  link.click();
  URL.revokeObjectURL(url);
}

function safeFileName(name) {
  return name
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "chat";
}

async function clearConversationHistory() {
  if (!await confirmWorkspaceAction(t("confirmClearHistory"), { danger: true })) {
    return false;
  }

  state.requestErrors.clear();
  state.conversations = [];
  state.conversationFolders = [];
  startConversationDraft();
  await saveConversations({ replaceHistory: true });
  await extensionApi.storage.local.remove("messages");
  render();
  clearComposerInput({ focus: true });
  return true;
}

els.settingsToggle.addEventListener("click", () => {
  collapsePanelSidebar();
  showSettingsPage(true);
});

els.workspaceSurfaceToggle.addEventListener("click", async () => {
  if (!isSidePanel) {
    await toggleWorkspaceSidePanel();
    return;
  }
  try {
    const result = await extensionApi.runtime.sendMessage({ type: "workspace:open-tab" });
    if (!result?.ok) throw new Error(result?.error || "Workspace background returned no success response");
  } catch (error) {
    console.error("Could not open workspace tab:", error);
    pushSystemMessage(t("backendFailed"));
  }
});

els.themeToggle.addEventListener("click", async () => {
  autoSaveGeneralSettings(
    () => {
      state.settings.theme = getNextThemeMode();
    },
    applyTheme
  );
});

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || document.querySelector("#workspaceConfirmation").open) return;
  if ((event.metaKey || event.ctrlKey) && !event.altKey && !state.settingsPageOpen) {
    if (!event.shiftKey && event.key.toLowerCase() === "k") {
      event.preventDefault();
      focusConversationSearch();
      return;
    }
    if (event.shiftKey && event.key.toLowerCase() === "o") {
      event.preventDefault();
      openNewConversation("chat");
      return;
    }
  }
  if (event.key !== "Escape") return;
  const openSelect = [...customSelects.values()].find(({ shell }) => shell.classList.contains("open"));
  if (openSelect) {
    event.preventDefault();
    closeCustomSelects();
    openSelect.button.focus();
    return;
  }
  if (state.settingsPageOpen) {
    event.preventDefault();
    requestCloseSettingsPage();
    return;
  }
  const openMenu = els.conversationList.querySelector('.conversation-menu-toggle[aria-expanded="true"]');
  if (openMenu) {
    event.preventDefault();
    closeConversationMenus();
    openMenu.focus();
    return;
  }
  if (isSidePanel && !state.sidebarCollapsed) {
    collapsePanelSidebar({ restoreFocus: true });
  }
});

document.addEventListener("click", (event) => {
  closeCustomSelects();
  if (!event.target.closest(".conversation-actions") && !event.target.closest(".folder-actions")) {
    closeConversationMenus();
  }
});

els.openSettings?.addEventListener("click", () => {
  showSettingsPage(true);
});

els.closeSettings?.addEventListener("click", () => {
  requestCloseSettingsPage();
});

els.settingsPanel.addEventListener("click", (event) => {
  if (event.target === els.settingsPanel) {
    requestCloseSettingsPage();
  }
});

for (const button of els.settingsTabButtons) {
  button.addEventListener("click", async () => {
    const activeTab = els.settingsPanel.dataset.activeTab || "general";
    if (activeTab !== button.dataset.tab && !await confirmDiscardSettingsSection(activeTab)) {
      return;
    }
    activateSettingsTab(button.dataset.tab);
  });
}

els.sidebarToggle.addEventListener("click", () => {
  state.sidebarCollapsed = !state.sidebarCollapsed;
  applySidebarState();
});

els.panelSidebarBackdrop.addEventListener("click", () => {
  collapsePanelSidebar({ restoreFocus: true });
});

els.presetInput.addEventListener("change", async () => {
  resetHealthStatus();
  applyPreset(els.presetInput.value);
  setSettingsSectionDirty("model", true);
  if (els.presetInput.value === "ollama-proxy") {
    await loadOllamaModels();
  }
});

els.toolbarModelSelect.addEventListener("change", async () => {
  if (!els.toolbarModelSelect.value) return;
  const [kind, value] = els.toolbarModelSelect.value.split(/:(.*)/s);

  if (kind === "current") {
    return;
  }
  resetHealthStatus();

  if (kind === "preset" && (value === "custom" || MODEL_PRESETS[value])) {
    applyPreset(value);
    if (value === "ollama-proxy") {
      await loadOllamaModels();
      return;
    }
  } else if (kind === "model" && value) {
    const endpoint = normalizeOllamaEndpoint(preferredOllamaEndpoint());
    els.endpointInput.value = endpoint;
    els.customFormatInput.value = "ollama";
    els.modelInput.value = value;
    state.settings.customEndpoint = endpoint;
    state.settings.ollamaEndpoint = endpoint;
    if (els.ollamaModelSelect.querySelector(`option[value="${CSS.escape(value)}"]`)) {
      els.ollamaModelSelect.value = value;
    }
  }

  persistCurrentProviderFields();
  await saveSettings();
  syncSettingsToForm();
  syncCustomSelects();
  maybeAutoCheckLocalModel();
});

els.ollamaModelSelect.addEventListener("change", async () => {
  if (els.ollamaModelSelect.value) {
    els.modelInput.value = els.ollamaModelSelect.value;
    persistCurrentProviderFields();
    setSettingsSectionDirty("model", true);
    renderToolbarModelOptions(getActiveConfig());
    syncCustomSelects();
    maybeAutoCheckLocalModel();
  }
});

els.testOllama?.addEventListener("click", () => loadOllamaModels({ requestPermission: true }));
els.checkHealth?.addEventListener("click", () => checkModelHealth({
  ...readModelFormConfig(),
  language: state.settings.language
}, { requestPermission: true }));

for (const control of [
  els.endpointInput,
  els.modelInput,
  els.customFormatInput,
  els.apiKeyInput,
  els.temperatureInput,
  els.maxTokensInput,
  els.historyLimitInput,
  els.systemPromptInput,
  els.defaultPresetInput,
  els.memoryEnabledInput
]) {
  control?.addEventListener("input", () => {
    setSettingsSectionDirty("model", true);
    if ([els.endpointInput, els.modelInput, els.customFormatInput, els.apiKeyInput].includes(control)) {
      resetHealthStatus();
    }
    if ([els.endpointInput, els.modelInput, els.customFormatInput].includes(control)) {
      syncModelParameterControls(ModelParameters.normalize({
        endpoint: els.endpointInput.value.trim(), model: els.modelInput.value.trim(),
        apiFormat: els.customFormatInput.value, thinkingEnabled: state.settings.thinkingEnabled
      }));
    }
  });
  control?.addEventListener("change", () => {
    setSettingsSectionDirty("model", true);
    if (control === els.customFormatInput) {
      state.settings.customFormat = els.customFormatInput.value === "ollama" ? "ollama" : "openai";
      els.ollamaModelField.classList.toggle("hidden", state.settings.customFormat !== "ollama");
      els.testOllama?.classList.toggle("hidden", state.settings.customFormat !== "ollama");
      syncCustomSelects();
    }
  });
}

els.messages.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const index = Number(button.dataset.index);
  const action = button.dataset.action;
  if (!Number.isInteger(index)) return;

  if (action === "copy") {
    await copyMessage(index);
  } else if (action === "regenerate") {
    await withConversationEdit((conversation) => regenerateFromMessage(conversation, index), { checkMessages: true });
  } else if (action === "continue") {
    await withConversationEdit((conversation) => continueFromMessage(conversation, index), { checkMessages: true });
  } else if (action === "delete") {
    await withConversationEdit((conversation) => deleteMessage(conversation, index), { checkMessages: true });
  }
});

els.messages.addEventListener("scroll", updateScrollToBottomButton, { passive: true });

function handleScrollToBottomRequest(event) {
  event.preventDefault();
  event.stopPropagation();
  els.scrollToBottom?.blur();
  scrollMessagesToBottom({ smooth: true });
}

els.scrollToBottom?.addEventListener("pointerdown", handleScrollToBottomRequest);

els.scrollToBottom?.addEventListener("click", (event) => {
  if (event.detail !== 0) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  handleScrollToBottomRequest(event);
});

els.languageInput.addEventListener("change", () => {
  autoSaveGeneralSettings(
    () => {
      state.settings.language = normalizeLanguage(els.languageInput.value);
    },
    () => {
      render();
    }
  );
});

els.answerLanguageInput.addEventListener("change", () => {
  autoSaveGeneralSettings(
    () => {
      state.settings.answerLanguage = normalizeLanguage(els.answerLanguageInput.value);
    },
    syncCustomSelects
  );
});

els.translationStyleInput.addEventListener("change", () => {
  autoSaveGeneralSettings(
    () => {
      state.settings.translationStyle = TRANSLATION_STYLES.includes(els.translationStyleInput.value)
        ? els.translationStyleInput.value
        : DEFAULT_SETTINGS.translationStyle;
    },
    syncCustomSelects
  );
});

els.fontSizeInput.addEventListener("change", () => {
  autoSaveGeneralSettings(
    () => {
      state.settings.fontSize = FONT_SIZES.includes(els.fontSizeInput.value) ? els.fontSizeInput.value : DEFAULT_SETTINGS.fontSize;
    },
    () => {
      applyTheme();
      syncCustomSelects();
    }
  );
});

els.colorSchemeInput.addEventListener("change", () => {
  autoSaveGeneralSettings(
    () => {
      state.settings.colorScheme = COLOR_SCHEMES.includes(els.colorSchemeInput.value) ? els.colorSchemeInput.value : DEFAULT_SETTINGS.colorScheme;
    },
    () => {
      applyTheme();
      syncCustomSelects();
    }
  );
});

function applyPromptPreset(id, { fromSidebar = false } = {}) {
  if (id && !getPromptTemplate(id)) return;
  if (fromSidebar) collapsePanelSidebar();
  els.promptTemplateSelect.value = id;
  setComposerMode("chat");
  syncCustomSelects();
  resizePromptInput({ keepCaretVisible: true });
}

els.promptTemplateSelect.addEventListener("change", () => {
  applyPromptPreset(els.promptTemplateSelect.value);
});

els.translationTargetSelect?.addEventListener("change", async () => {
  state.settings.translationLanguage = normalizeLanguage(els.translationTargetSelect.value, DEFAULT_SETTINGS.translationLanguage);
  await saveSettings();
  syncCustomSelects();
});

els.promptTemplateManageSelect.addEventListener("change", async () => {
  const nextValue = els.promptTemplateManageSelect.value;
  if (!await confirmDiscardPromptTemplateChanges()) {
    els.promptTemplateManageSelect.value = state.lastPromptTemplateManageValue || "";
    syncCustomSelects();
    return;
  }
  fillPromptTemplateEditor(getPromptTemplate(nextValue));
});

els.promptTemplateNameInput.addEventListener("input", () => setPromptTemplateDirty(true));
els.promptTemplateContentInput.addEventListener("input", () => setPromptTemplateDirty(true));

els.savePromptTemplate.addEventListener("click", async () => {
  const savedId = await savePromptTemplateDraft();
  if (savedId) {
    pushSystemMessage(t("promptTemplateSaved"));
  }
});

els.savePromptTemplateAs.addEventListener("click", async () => {
  const savedId = await savePromptTemplateDraft({ forceNew: true });
  if (savedId) {
    pushSystemMessage(t("promptTemplateSavedAs"));
  }
});

els.deletePromptTemplate.addEventListener("click", async () => {
  const template = state.promptTemplates.find((item) => item.id === els.promptTemplateManageSelect.value);
  if (!template) {
    pushSystemMessage(t("customTemplateOnly"));
    return;
  }

  if (!await confirmWorkspaceAction(t("confirmDeletePromptTemplate", { name: template.name }), { danger: true })) {
    return;
  }

  state.promptTemplates = state.promptTemplates.filter((item) => item.id !== template.id);
  for (const config of Object.values(ensureModelConfigs())) {
    if (config.defaultPresetId === template.id) {
      config.defaultPresetId = "";
    }
  }
  els.promptTemplateManageSelect.value = "";
  await savePromptTemplates();
  await saveSettings();
  renderPromptTemplates();
  fillPromptTemplateEditor();
  pushSystemMessage(t("promptTemplateDeleted"));
});

els.settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const activeSettingsTab = els.settingsPanel.dataset.activeTab || "general";
  if (activeSettingsTab === "general" || activeSettingsTab === "data") {
    return;
  }
  if (activeSettingsTab === "model" && !await requestConfiguredEndpointPermission()) {
    restoreSettingsKeys(MODEL_SETTINGS_KEYS);
    return;
  }
  persistCurrentProviderFields();
  await saveSettings();
  captureSettingsSnapshot({ resetPrompt: false });
  syncSettingsToForm();
  pushSystemMessage(t("settingsSaved"));
  maybeAutoCheckLocalModel();
});

els.resetGeneralSettings.addEventListener("click", async () => {
  if (!await confirmWorkspaceAction(t("confirmResetGeneralSettings"))) {
    return;
  }
  state.settings.language = DEFAULT_SETTINGS.language;
  state.settings.answerLanguage = DEFAULT_SETTINGS.answerLanguage;
  state.settings.translationStyle = DEFAULT_SETTINGS.translationStyle;
  state.settings.fontSize = DEFAULT_SETTINGS.fontSize;
  state.settings.colorScheme = DEFAULT_SETTINGS.colorScheme;
  state.settings.theme = DEFAULT_SETTINGS.theme;
  await saveSettings();
  captureSettingsSnapshot({ resetPrompt: false });
  render();
  pushSystemMessage(t("generalSettingsReset"));
});

els.resetCurrentModelSettings.addEventListener("click", async () => {
  if (!await confirmWorkspaceAction(t("confirmResetCurrentModelSettings"))) {
    return;
  }
  const presetKey = state.settings.preset || "custom";
  const configs = ensureModelConfigs();
  delete configs[presetKey];
  applyModelConfigToSettings(defaultModelConfigForPreset(presetKey, false));
  await saveSettings();
  captureSettingsSnapshot({ resetPrompt: false });
  syncSettingsToForm();
  syncCustomSelects();
  pushSystemMessage(t("modelSettingsReset"));
});

els.resetCurrentPromptTemplate.addEventListener("click", async () => {
  if (!await confirmWorkspaceAction(t("confirmResetPromptTemplate"))) {
    return;
  }
  fillPromptTemplateEditor(getPromptTemplate(els.promptTemplateManageSelect.value));
  pushSystemMessage(t("promptTemplateReset"));
});

els.clearHistorySettings.addEventListener("click", async () => {
  await clearConversationHistory();
});

els.factoryResetSettings.addEventListener("click", async () => {
  if (!await confirmWorkspaceAction(t("confirmFactoryResetFirst"), { danger: true }) || !await confirmWorkspaceAction(t("confirmFactoryResetSecond"), { danger: true })) {
    return;
  }
  state.requestErrors.clear();
  state.settings = { ...DEFAULT_SETTINGS, modelConfigs: {} };
  state.conversations = [];
  state.conversationFolders = [];
  state.promptTemplates = [];
  startConversationDraft();
  state.promptTemplateDirty = false;
  try {
    await replaceSharedWorkspace();
  } catch {
    pushSystemMessage(t("workspaceStorageFailed"));
    await refreshSharedWorkspace();
    return;
  }
  captureSettingsSnapshot();
  render();
  clearComposerInput({ focus: true });
  pushSystemMessage(t("factoryResetDone"));
});

async function openNewConversation(mode) {
  closeSettingsMenu();
  if (!await requestCloseSettingsPage()) {
    return;
  }
  clearConversationSearch();
  startConversationDraft(mode);
  collapsePanelSidebar();
  render();
  clearComposerInput({ focus: true });
}

els.newChat.addEventListener("click", () => openNewConversation("chat"));
els.sidebarTranslateTool?.addEventListener("click", () => openNewConversation("translate"));

els.conversationSearchToggle?.addEventListener("click", focusConversationSearch);

els.conversationSearchInput?.addEventListener("input", () => {
  state.conversationSearchQuery = els.conversationSearchInput.value;
  syncConversationSearchState();
  clearTimeout(conversationSearchTimer);
  conversationSearchTimer = setTimeout(renderConversations, 160);
});

els.conversationSearchInput?.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || event.isComposing || !state.conversationSearchQuery) return;
  event.preventDefault();
  clearConversationSearch();
  renderConversations();
});

els.newFolder?.addEventListener("click", async () => {
  closeSettingsMenu();
  if (!await requestCloseSettingsPage()) {
    return;
  }
  const name = await editSidebarName({ label: t("folderName"), maxLength: 48 });
  if (!name?.trim()) {
    return;
  }

  state.conversationFolders.unshift(createConversationFolder(name.trim().slice(0, 48)));
  await saveConversations();
  renderConversations();
});

els.clearHistory?.addEventListener("click", async () => {
  closeSettingsMenu();
  await clearConversationHistory();
});

els.exportChats?.addEventListener("click", () => {
  const payload = {
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    conversations: state.conversations,
    conversationFolders: state.conversationFolders,
    promptTemplates: state.promptTemplates,
    activeConversationId: state.activeConversationId
  };
  const blob = new Blob([JSON.stringify(payload, omitBackupCredentials, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const date = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `local-llm-chat-${date}.json`;
  link.click();
  URL.revokeObjectURL(url);
});

els.exportMarkdown?.addEventListener("click", () => {
  closeSettingsMenu();
  exportConversationMarkdown(getActiveConversation());
});

els.importChats?.addEventListener("click", () => {
  if (state.sending) {
    pushSystemMessage(t("stopBeforeImport"));
    return;
  }
  els.importFile?.click();
});

function omitBackupCredentials(key, value) {
  return key === "apiKey" || key === "customApiKey" ? undefined : value;
}

els.importFile?.addEventListener("change", async () => {
  const file = els.importFile.files?.[0];
  els.importFile.value = "";
  if (!file) {
    return;
  }

  try {
    const imported = JSON.parse(await file.text());
    if (!Array.isArray(imported.conversations)) {
      throw new Error(t("missingConversations"));
    }
    if (state.sending) {
      pushSystemMessage(t("stopBeforeImport"));
      return;
    }

    if (!await confirmWorkspaceAction(t("confirmImportOverwrite"), { danger: true })) {
      return;
    }

    state.settings = { ...DEFAULT_SETTINGS, ...(imported.settings || {}) };
    state.conversations = readStoredConversations(imported.conversations);
    state.draftConversation = null;
    state.conversationFolders = Array.isArray(imported.conversationFolders) ? imported.conversationFolders : [];
    state.promptTemplates = Array.isArray(imported.promptTemplates) ? imported.promptTemplates : [];
    state.activeConversationId = imported.activeConversationId || state.conversations[0]?.id || "";
    migrateOllamaSettings();
    preserveLegacyModelConfig(imported.settings);
    state.composerMode = getConversationMode(getActiveConversation());
    await replaceSharedWorkspace();
    state.requestErrors.clear();
    resetHealthStatus();
    setPromptTemplateDirty(false);
    captureSettingsSnapshot();
    render();
    pushSystemMessage(t("importDone"));
  } catch (error) {
    pushSystemMessage(t("importFailed", { message: error.message }));
  }
});

els.conversationList.addEventListener("click", async (event) => {
  const actionTarget = event.target.closest("[data-action]");
  const item = actionTarget?.closest(".conversation-item") || event.target.closest(".conversation-item");
  const folder = event.target.closest(".conversation-folder");

  const action = actionTarget?.dataset.action;
  if (action) {
    event.preventDefault();
    event.stopPropagation();
  }

  if (action === "menu") {
    if (!item) return;
    const menu = item.querySelector(".conversation-action-menu");
    const willOpen = menu?.classList.contains("hidden");
    closeConversationMenus(menu);
    menu?.classList.toggle("hidden", !willOpen);
    menu?.parentElement?.classList.toggle("menu-open", Boolean(willOpen));
    item.classList.toggle("menu-open", Boolean(willOpen));
    actionTarget.setAttribute("aria-expanded", willOpen ? "true" : "false");
    return;
  }

  if (action === "folder-menu") {
    if (!folder) return;
    const menu = folder.querySelector(".conversation-folder-header .conversation-action-menu");
    const willOpen = menu?.classList.contains("hidden");
    closeConversationMenus(menu);
    menu?.classList.toggle("hidden", !willOpen);
    menu?.parentElement?.classList.toggle("menu-open", Boolean(willOpen));
    folder.querySelector(".conversation-folder-header")?.classList.toggle("menu-open", Boolean(willOpen));
    actionTarget.setAttribute("aria-expanded", willOpen ? "true" : "false");
    return;
  }

  if (action === "rename-folder") {
    closeConversationMenus();
    await renameConversationFolder(folder?.dataset.folderId);
    return;
  }

  if (action === "delete-folder") {
    closeConversationMenus();
    await deleteConversationFolder(folder?.dataset.folderId);
    return;
  }

  if (action === "rename") {
    if (!item) return;
    closeConversationMenus();
    await renameConversation(item.dataset.id);
    return;
  }

  if (action === "exportMarkdown") {
    if (!item) return;
    closeConversationMenus();
    const conversation = state.conversations.find((entry) => entry.id === item.dataset.id);
    exportConversationMarkdown(conversation);
    return;
  }

  if (action === "removeFromFolder") {
    if (!item) return;
    closeConversationMenus();
    await removeConversationFromFolder(item.dataset.id);
    return;
  }

  if (action === "delete") {
    if (!item) return;
    closeConversationMenus();
    await deleteConversation(item.dataset.id);
    return;
  }

  if (!item) {
    return;
  }

  closeConversationMenus();
  if (!await requestCloseSettingsPage()) {
    return;
  }
  const shouldClearComposer = item.dataset.id !== state.activeConversationId;
  state.activeConversationId = item.dataset.id;
  state.draftConversation = null;
  const conversation = state.conversations.find((entry) => entry.id === state.activeConversationId);
  state.composerMode = getConversationMode(conversation);
  collapsePanelSidebar();
  await saveConversations();
  render();
  if (shouldClearComposer) {
    clearComposerInput({ focus: true });
  } else if (isSidePanel) {
    els.promptInput.focus();
  }
});

els.conversationList.addEventListener("dragstart", (event) => {
  const item = event.target.closest(".conversation-item");
  if (!item) return;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", item.dataset.id);
  item.classList.add("dragging");
});

els.conversationList.addEventListener("dragend", () => {
  els.conversationList.querySelector(".conversation-item.dragging")?.classList.remove("dragging");
  for (const target of els.conversationList.querySelectorAll(".drag-over")) {
    target.classList.remove("drag-over");
  }
});

els.conversationList.addEventListener("dragover", (event) => {
  const folder = event.target.closest(".conversation-folder");
  const ungrouped = event.target.closest(".conversation-ungrouped");
  if (!folder && !ungrouped) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
  folder?.classList.add("drag-over");
  if (!folder) {
    ungrouped.classList.add("drag-over");
  }
});

els.conversationList.addEventListener("dragleave", (event) => {
  const folder = event.target.closest(".conversation-folder");
  const ungrouped = event.target.closest(".conversation-ungrouped");
  if (folder) {
    if (folder.contains(event.relatedTarget)) return;
    folder.classList.remove("drag-over");
    return;
  }

  if (!ungrouped || ungrouped.contains(event.relatedTarget)) return;
  ungrouped.classList.remove("drag-over");
});

els.conversationList.addEventListener("drop", async (event) => {
  const folder = event.target.closest(".conversation-folder");
  const ungrouped = event.target.closest(".conversation-ungrouped");
  if (!folder && !ungrouped) return;
  event.preventDefault();
  folder?.classList.remove("drag-over");
  ungrouped?.classList.remove("drag-over");
  const conversationId = event.dataTransfer.getData("text/plain");
  if (folder) {
    await moveConversationToFolder(conversationId, folder.dataset.folderId);
    return;
  }

  await removeConversationFromFolder(conversationId);
});

els.chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const prompt = els.promptInput.value.trim();
  if (!prompt || state.sending) return;
  const promptPreset = selectedPromptPresetSnapshot();
  const requestPrompt = state.composerMode === "translate"
    ? buildTranslationRequestPrompt(prompt)
    : composePresetPrompt(prompt, promptPreset);
  await withConversationEdit((conversation) => submitPrompt(conversation, prompt, { requestPrompt, promptPreset }));
});

els.composerModeToggle?.addEventListener("click", toggleComposerMode);

els.promptInput.addEventListener("keydown", (event) => {
  if (event.isComposing || promptInputComposing || event.keyCode === 229) {
    return;
  }

  if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey
      && !els.promptInput.value && state.composerMode !== "translate") {
    const custom = customSelects.get(els.promptTemplateSelect);
    if (custom && !custom.button.disabled) {
      event.preventDefault();
      custom.button.focus();
      if (!custom.shell.classList.contains("open")) toggleCustomSelect(els.promptTemplateSelect);
      custom.menu.querySelector("button:enabled")?.focus();
    }
    return;
  }

  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    els.chatForm.requestSubmit();
  }
});

els.promptInput.addEventListener("input", () => {
  resizePromptInput({ keepCaretVisible: true });
});

els.promptInput.addEventListener("compositionstart", () => {
  promptInputComposing = true;
});

els.promptInput.addEventListener("compositionend", () => {
  promptInputComposing = false;
  resizePromptInput({ keepCaretVisible: true });
});

els.thinkingToggle.addEventListener("click", async () => {
  if (ModelParameters.requiresThinking(getActiveConfig())) return;
  state.settings.thinkingEnabled = !state.settings.thinkingEnabled;
  syncThinkingToggle();
  await saveSettings();
  els.promptInput.focus();
});

els.stopButton.addEventListener("click", () => {
  state.activePort?.postMessage({ type: "llm:chat:stop" });
});

systemThemeQuery?.addEventListener("change", () => {
  if (getThemeMode() === "system") {
    applyTheme();
  }
});

extensionApi.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && SHARED_WORKSPACE_KEYS.some((key) => Object.hasOwn(changes, key))) {
    refreshSharedWorkspace();
  } else if (area === "session" && workspaceTab && extensionApi.sidePanel?.close) {
    const visibility = changes[`workspaceSidePanel:${workspaceTab.windowId}`];
    if (visibility) updateWorkspaceSidePanel(Boolean(visibility.newValue));
  }
});
loadState();

function editSidebarName({ target, label, maxLength }) {
  if (target?.matches("input")) return Promise.resolve("");
  cancelSidebarEdit?.();
  const field = document.createElement("input");
  field.type = "text";
  field.className = "sidebar-name-input";
  field.maxLength = maxLength;
  field.value = target?.textContent || "";
  field.placeholder = label;
  field.setAttribute("aria-label", label);
  const focusTarget = target?.closest(".conversation-folder-header, .conversation-item")
    ?.querySelector(".conversation-menu-toggle") || els.newFolder;
  if (target) target.replaceWith(field);
  else els.conversationList.prepend(field);

  return new Promise((resolve) => {
    const finish = (value, restoreFocus = false) => {
      if (!cancelSidebarEdit) return;
      cancelSidebarEdit = null;
      if (target) field.replaceWith(target);
      else field.remove();
      if (restoreFocus) focusTarget?.focus();
      resolve(value);
    };
    cancelSidebarEdit = () => finish("");
    field.addEventListener("blur", () => finish(""));
    field.addEventListener("keydown", (event) => {
      if (event.isComposing || !["Enter", "Escape"].includes(event.key)) return;
      event.preventDefault();
      finish(event.key === "Enter" ? field.value.trim() : "", true);
    });
    field.focus();
    field.select();
  });
}

async function renameConversation(id) {
  const selector = `.conversation-item[data-id="${CSS.escape(id)}"]`;
  const target = els.conversationList.querySelector(`${selector} .conversation-title`);
  if (!target) return;
  const title = await editSidebarName({ target, label: t("renameConversation"), maxLength: 60 });
  const conversation = state.conversations.find((item) => item.id === id);
  if (!title || !conversation) return;
  conversation.title = title;
  conversation.updatedAt = Date.now();
  await saveConversations();
  render();
  els.conversationList.querySelector(`${selector} .conversation-menu-toggle`)?.focus();
}

async function renameConversationFolder(id) {
  const selector = `.conversation-folder-header[data-folder-id="${CSS.escape(id)}"]`;
  const target = els.conversationList.querySelector(`${selector} .conversation-title`);
  if (!target) return;
  const name = await editSidebarName({ target, label: t("renameFolder"), maxLength: 48 });
  const folder = state.conversationFolders.find((item) => item.id === id);
  if (!name || !folder) return;
  folder.name = name;
  folder.updatedAt = Date.now();
  await saveConversations();
  renderConversations();
  els.conversationList.querySelector(`${selector} .conversation-menu-toggle`)?.focus();
}

async function deleteConversationFolder(id) {
  const folder = state.conversationFolders.find((item) => item.id === id);
  if (!folder) {
    return;
  }

  if (!await confirmWorkspaceAction(t("confirmDeleteFolder", { name: folder.name || t("folderName") }), { danger: true })) {
    return;
  }

  state.conversationFolders = state.conversationFolders.filter((item) => item.id !== id);
  for (const conversation of state.conversations) {
    if (conversation.folderId === id) {
      delete conversation.folderId;
    }
  }
  await saveConversations();
  renderConversations();
}

async function moveConversationToFolder(conversationId, folderId) {
  const conversation = state.conversations.find((item) => item.id === conversationId);
  const folder = state.conversationFolders.find((item) => item.id === folderId);
  if (!conversation || !folder || conversation.folderId === folder.id) {
    renderConversations();
    return;
  }

  conversation.folderId = folder.id;
  conversation.updatedAt = Date.now();
  folder.updatedAt = Date.now();
  await saveConversations();
  renderConversations();
}

async function removeConversationFromFolder(conversationId) {
  const conversation = state.conversations.find((item) => item.id === conversationId);
  if (!conversation?.folderId) {
    renderConversations();
    return;
  }

  delete conversation.folderId;
  conversation.updatedAt = Date.now();
  await saveConversations();
  renderConversations();
}

async function deleteConversation(id) {
  const conversation = state.conversations.find((item) => item.id === id);
  if (!conversation) {
    return;
  }

  if (!await confirmWorkspaceAction(t("confirmDeleteConversation", { title: conversation.title || t("newChatTitle") }), { danger: true })) {
    return;
  }

  const wasActiveConversation = state.activeConversationId === id;
  state.requestErrors.delete(id);
  state.conversations = state.conversations.filter((item) => item.id !== id);
  if (wasActiveConversation) {
    state.activeConversationId = state.conversations[0]?.id || "";
    state.composerMode = getConversationMode(getActiveConversation());
  }
  await saveConversations();
  render();
  if (wasActiveConversation) {
    clearComposerInput({ focus: true });
  }
}
