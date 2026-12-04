export function createCustomSelects({ setButtonContent, isSidePanel }) {
  const customSelects = new Map();

  function enhanceSelects() {
    for (const select of document.querySelectorAll("select")) {
      if (customSelects.has(select)) continue;

      const shell = document.createElement("div");
      shell.className = "custom-select";
      select.parentNode.insertBefore(shell, select);
      shell.append(select);
      select.classList.add("native-select");

      const button = document.createElement("button");
      button.type = "button";
      button.className = "custom-select-button";
      button.setAttribute("aria-haspopup", "listbox");
      button.setAttribute("aria-expanded", "false");

      const menu = document.createElement("div");
      menu.className = "custom-select-menu hidden";
      menu.setAttribute("role", "listbox");

      shell.append(button, menu);
      customSelects.set(select, { shell, button, menu });

      button.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleCustomSelect(select);
        if (event.detail === 0 && shell.classList.contains("open")) {
          (menu.querySelector('[aria-selected="true"]:enabled') || menu.querySelector("button:enabled"))?.focus();
        }
      });
      shell.addEventListener("keydown", (event) => {
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        if (!shell.classList.contains("open")) toggleCustomSelect(select);
        const items = [...menu.querySelectorAll("button:enabled")];
        if (!items.length) return;
        const current = items.indexOf(document.activeElement);
        let next = 0;
        if (event.key === "End") next = items.length - 1;
        if (event.key === "ArrowDown") next = (current + 1) % items.length;
        if (event.key === "ArrowUp") next = current < 0 ? items.length - 1 : (current - 1 + items.length) % items.length;
        items[next].focus();
      });
      shell.addEventListener("focusout", (event) => {
        if (shell.classList.contains("open") && !shell.contains(event.relatedTarget)) closeCustomSelects();
      });

      select.addEventListener("change", () => {
        rebuildCustomSelect(select);
      });
    }
    syncCustomSelects();
  }

  function syncCustomSelects() {
    for (const select of customSelects.keys()) {
      rebuildCustomSelect(select);
    }
  }

  function toggleCustomSelect(select) {
    const custom = customSelects.get(select);
    if (!custom) return;
    const willOpen = custom.menu.classList.contains("hidden");
    closeCustomSelects(select);
    custom.menu.classList.toggle("hidden", !willOpen);
    custom.shell.classList.toggle("open", willOpen);
    custom.button.setAttribute("aria-expanded", String(willOpen));
    if (willOpen) {
      positionCustomSelectMenu(custom);
    } else {
      custom.shell.classList.remove("open-up");
    }
  }

  function closeCustomSelects(except = null) {
    for (const [select, custom] of customSelects.entries()) {
      if (select === except) continue;
      custom.menu.classList.add("hidden");
      custom.shell.classList.remove("open");
      custom.shell.classList.remove("open-up");
      custom.button.setAttribute("aria-expanded", "false");
    }
  }

  function positionCustomSelectMenu(custom) {
    custom.shell.classList.remove("open-up");
    const settingsPanel = isSidePanel() ? custom.shell.closest(".settings-tab-panel") : null;
    if (settingsPanel) {
      custom.menu.style.maxHeight = "";
      custom.button.scrollIntoView({ block: "nearest" });
    }
    const rect = custom.button.getBoundingClientRect();
    const menuHeight = Math.min(custom.menu.scrollHeight || 280, 280);
    const bounds = settingsPanel?.getBoundingClientRect();
    const gap = bounds ? custom.menu.getBoundingClientRect().top - rect.bottom : 12;
    const spaceBelow = (bounds?.bottom ?? window.innerHeight) - rect.bottom;
    const spaceAbove = rect.top - (bounds?.top ?? 0);
    const shouldOpenUp = spaceBelow < menuHeight + gap && spaceAbove > spaceBelow;
    custom.shell.classList.toggle("open-up", shouldOpenUp);
    if (bounds) {
      const availableHeight = (shouldOpenUp ? spaceAbove : spaceBelow) - gap;
      custom.menu.style.maxHeight = `${Math.min(280, Math.max(0, Math.floor(availableHeight)))}px`;
    }
  }

  function rebuildCustomSelect(select) {
    const custom = customSelects.get(select);
    if (!custom) return;
    const selected = select.selectedOptions[0] || select.options[0];
    setButtonContent(custom.button, selected?.textContent || "", iconForSelectOption(select, selected));
    custom.button.disabled = select.disabled;
    custom.menu.innerHTML = "";
    for (const child of select.children) {
      appendCustomSelectItems(select, custom.menu, child);
    }
  }

  function iconForSelectOption(select, option) {
    if (!select || !option) return "";
    if (select.id === "toolbarModelSelect" || select.id === "presetInput" || select.id === "ollamaModelSelect") {
      return "bot";
    }
    if (select.id === "customFormatInput") {
      return option.value === "ollama" ? "bot" : "messageCircle";
    }
    if (select.id === "languageInput" || select.id === "answerLanguageInput" || select.id === "translationTargetSelect") {
      return "languages";
    }
    if (select.id === "translationStyleInput") {
      return "edit";
    }
    if (select.id === "fontSizeInput") {
      return "text";
    }
    if (select.id === "colorSchemeInput") {
      return "sun";
    }
    if (select.id === "promptTemplateSelect" || select.id === "promptTemplateManageSelect" || select.id === "defaultPresetInput") {
      const promptIcons = {
        summarize: "fileText",
        "code-review": "bot",
        debug: "refreshCw",
        writing: "edit",
        plan: "route"
      };
      return promptIcons[option.value] || "messageCircle";
    }
    return "";
  }

  function appendCustomSelectItems(select, menu, node) {
    if (node.tagName === "OPTGROUP") {
      const label = document.createElement("div");
      label.className = "custom-select-group";
      label.textContent = node.label;
      menu.append(label);
      for (const option of node.children) {
        appendCustomSelectItems(select, menu, option);
      }
      return;
    }

    if (node.tagName !== "OPTION") return;
    const item = document.createElement("button");
    item.type = "button";
    item.className = "custom-select-option";
    item.dataset.value = node.value;
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", String(select.value === node.value));
    item.tabIndex = -1;
    item.disabled = node.disabled || (node.parentElement?.tagName === "OPTGROUP" && node.parentElement.disabled);
    setButtonContent(item, node.textContent, iconForSelectOption(select, node));
    item.addEventListener("click", () => {
      select.value = node.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      closeCustomSelects();
      customSelects.get(select)?.button.focus();
    });
    menu.append(item);
  }

  return { customSelects, enhanceSelects, syncCustomSelects, toggleCustomSelect, closeCustomSelects, iconForSelectOption };
}
