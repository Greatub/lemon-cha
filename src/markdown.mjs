export function splitMarkdownCodeBlocks(text, streaming = false) {
  const parts = [];
  const pattern = /```([^\n`]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", text: text.slice(lastIndex, match.index) });
    }
    parts.push({ type: "code", lang: match[1].trim(), code: match[2] });
    lastIndex = pattern.lastIndex;
  }

  const trailing = text.slice(lastIndex);
  const openFence = streaming && /^([\s\S]*?)(?:^|\n)```([^\n`]*)\n([\s\S]*)$/.exec(trailing);
  if (openFence) {
    if (openFence[1]) parts.push({ type: "text", text: openFence[1] });
    parts.push({ type: "code", lang: openFence[2].trim(), code: openFence[3] });
  } else if (trailing) {
    parts.push({ type: "text", text: trailing });
  }

  return parts.length ? parts : [{ type: "text", text }];
}

export function stableMarkdownLength(text) {
  const boundaries = /```|\r?\n[\t ]*\r?\n/g;
  let inFence = false;
  let stableEnd = 0;
  for (const match of text.matchAll(boundaries)) {
    if (match[0] === "```") inFence = !inFence;
    if (!inFence) stableEnd = match.index + match[0].length;
  }
  return stableEnd;
}

export function createMarkdownRenderer({ t, createIcon, setTooltip, notify }) {
  const streams = new WeakMap();

  function markdownNodes(text, streaming) {
    return splitMarkdownCodeBlocks(text, streaming).flatMap((part) =>
      part.type === "code" ? [createCodeBlock(part.code, part.lang)] : renderMarkdownText(part.text)
    );
  }

  function renderMessageContent(container, rawContent, role, streaming = false) {
    if (role !== "assistant") {
      container.textContent = rawContent;
      return;
    }
    const finalizing = streaming === "final";
    if (!streaming || (finalizing && !streams.has(container))) {
      streams.delete(container);
      container.replaceChildren(...markdownNodes(rawContent, false));
      return;
    }

    let stream = streams.get(container);
    if (!stream || !rawContent.startsWith(stream.text)) {
      container.replaceChildren();
      stream = { text: "", offset: 0, tailNodes: [] };
      streams.set(container, stream);
    }
    if (!finalizing && stream.text === rawContent) return;
    const tail = rawContent.slice(stream.offset);
    const stableLength = stableMarkdownLength(tail);
    const stableNodes = stableLength ? markdownNodes(tail.slice(0, stableLength), false) : [];
    const pendingNodes = markdownNodes(tail.slice(stableLength), !finalizing);
    const nextNodes = [...stableNodes, ...pendingNodes];
    for (let index = 0; index < nextNodes.length; index += 1) {
      const previous = stream.tailNodes[index];
      const next = nextNodes[index];
      if (!previous) container.append(next);
      else if (previous.isEqualNode(next)) nextNodes[index] = previous;
      else if (previous.classList.contains("code-block") && next.classList.contains("code-block")
          && previous.dataset.language === next.dataset.language) {
        const code = previous.querySelector("code");
        const text = next.querySelector("code").textContent;
        if (code.firstChild && text.startsWith(code.textContent)) {
          code.firstChild.appendData(text.slice(code.textContent.length));
        } else {
          code.textContent = text;
        }
        nextNodes[index] = previous;
      } else {
        previous.replaceWith(next);
      }
    }
    for (const unused of stream.tailNodes.slice(nextNodes.length)) unused.remove();
    stream.text = rawContent;
    stream.offset += stableLength;
    stream.tailNodes = nextNodes.slice(stableNodes.length);
    if (finalizing) streams.delete(container);
  }

  function createCodeBlock(code, lang) {
    const wrapper = document.createElement("div");
    wrapper.className = "code-block";
    wrapper.dataset.language = lang;

    const header = document.createElement("div");
    header.className = "code-header";

    const label = document.createElement("span");
    label.textContent = lang || "code";

    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-code";
    setTooltip(copy, t("copyMessage"));
    copy.append(createIcon("copy", { size: 14 }));
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(codeEl.textContent);
      } catch {
        notify(t("copyFailed"));
        return;
      }
      setTooltip(copy, t("copied"));
      setTimeout(() => {
        setTooltip(copy, t("copyMessage"));
      }, 1200);
    });

    const pre = document.createElement("pre");
    const codeEl = document.createElement("code");
    codeEl.textContent = code;
    pre.append(codeEl);
    const controls = document.createElement("div");
    controls.className = "code-controls";
    const wrap = document.createElement("button");
    wrap.type = "button";
    wrap.className = "wrap-code";
    wrap.textContent = t("wrapCode");
    wrap.setAttribute("aria-pressed", "false");
    wrap.addEventListener("click", () => {
      const wrapped = wrapper.classList.toggle("wrapped");
      wrap.setAttribute("aria-pressed", String(wrapped));
    });
    controls.append(wrap, copy);
    header.append(label, controls);
    wrapper.append(header, pre);
    return wrapper;
  }

  function renderMarkdownText(text) {
    const nodes = [];
    const lines = text.split("\n");
    const lists = [];
    let paragraph = null;
    let quote = [];
    const flushQuote = () => {
      if (!quote.length) return;
      const blockquote = document.createElement("blockquote");
      blockquote.append(...renderMarkdownText(quote.join("\n")));
      nodes.push(blockquote);
      quote = [];
    };

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      const trimmed = line.trim();
      const quoteLine = trimmed.match(/^> ?(.*)$/);
      if (quoteLine) {
        lists.length = 0;
        paragraph = null;
        quote.push(quoteLine[1]);
        continue;
      }
      flushQuote();
      if (!trimmed) {
        lists.length = 0;
        paragraph = null;
        continue;
      }

      if (isMarkdownTableStart(lines, index)) {
        lists.length = 0;
        paragraph = null;
        const tableLines = [lines[index], lines[index + 1]];
        index += 2;
        while (index < lines.length && isMarkdownTableRow(lines[index])) {
          tableLines.push(lines[index]);
          index += 1;
        }
        index -= 1;
        nodes.push(createMarkdownTable(tableLines));
        continue;
      }

      if (/^(?:-(?:[ \t]*-){2,}|\*(?:[ \t]*\*){2,}|_(?:[ \t]*_){2,})$/.test(trimmed)) {
        lists.length = 0;
        paragraph = null;
        nodes.push(document.createElement("hr"));
        continue;
      }

      const bullet = trimmed.match(/^[-*+]\s+(.+)$/);
      const ordered = trimmed.match(/^\d+[.)]\s+(.+)$/);
      if (bullet || ordered) {
        paragraph = null;
        const indent = line.match(/^\s*/)[0].replaceAll("\t", "    ").length;
        const type = ordered ? "ol" : "ul";
        while (lists.length && indent < lists.at(-1).indent) lists.pop();
        if (lists.at(-1)?.indent === indent && lists.at(-1).type !== type) lists.pop();
        if (!lists.length || indent > lists.at(-1).indent) {
          const list = document.createElement(type);
          if (lists.length) lists.at(-1).lastItem.append(list);
          else nodes.push(list);
          lists.push({ list, indent, type, lastItem: null });
        }
        const item = document.createElement("li");
        appendInlineMarkdown(item, (bullet || ordered)[1]);
        lists.at(-1).list.append(item);
        lists.at(-1).lastItem = item;
        continue;
      }

      lists.length = 0;
      const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
      if (heading) {
        paragraph = null;
        const node = document.createElement(`h${heading[1].length}`);
        appendInlineMarkdown(node, heading[2]);
        nodes.push(node);
      } else {
        if (!paragraph) {
          paragraph = document.createElement("p");
          nodes.push(paragraph);
        } else {
          paragraph.append(document.createTextNode(" "));
        }
        appendInlineMarkdown(paragraph, trimmed);
      }
    }
    flushQuote();
    return nodes;
  }

  function isMarkdownTableStart(lines, index) {
    return isMarkdownTableRow(lines[index])
      && isMarkdownTableSeparator(lines[index + 1] || "");
  }

  function isMarkdownTableRow(line) {
    const trimmed = line.trim();
    return trimmed.includes("|") && splitMarkdownTableRow(trimmed).length > 1;
  }

  function isMarkdownTableSeparator(line) {
    const cells = splitMarkdownTableRow(line.trim());
    return cells.length > 1 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));
  }

  function splitMarkdownTableRow(line) {
    const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    return trimmed.split("|").map((cell) => cell.trim());
  }

  function createMarkdownTable(lines) {
    const wrapper = document.createElement("div");
    wrapper.className = "markdown-table-wrap";

    const scroller = document.createElement("div");
    scroller.className = "markdown-table-scroll";

    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const tbody = document.createElement("tbody");
    const headers = splitMarkdownTableRow(lines[0]);
    const alignments = splitMarkdownTableRow(lines[1]).map((cell) => {
      const trimmed = cell.trim();
      if (trimmed.startsWith(":") && trimmed.endsWith(":")) return "center";
      if (trimmed.endsWith(":")) return "right";
      return "";
    });

    const headerRow = document.createElement("tr");
    headers.forEach((header, cellIndex) => {
      const th = document.createElement("th");
      if (alignments[cellIndex]) th.style.textAlign = alignments[cellIndex];
      appendInlineMarkdown(th, header);
      headerRow.append(th);
    });
    thead.append(headerRow);

    for (const rowLine of lines.slice(2)) {
      const row = document.createElement("tr");
      const cells = splitMarkdownTableRow(rowLine);
      headers.forEach((_, cellIndex) => {
        const td = document.createElement("td");
        if (alignments[cellIndex]) td.style.textAlign = alignments[cellIndex];
        appendInlineMarkdown(td, cells[cellIndex] || "");
        row.append(td);
      });
      tbody.append(row);
    }

    table.append(thead, tbody);
    scroller.append(table);
    wrapper.append(scroller);
    return wrapper;
  }

  function appendInlineMarkdown(parent, text) {
    const pattern = /\\([\\`*_[\]~])|`([^`]+)`|(\*\*|__|~~|\*|_)(.+?)\3|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
    let lastIndex = 0;
    let match;

    while ((match = pattern.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parent.append(document.createTextNode(text.slice(lastIndex, match.index)));
      }

      if (match[1]) {
        parent.append(document.createTextNode(match[1]));
      } else if (match[2]) {
        const code = document.createElement("code");
        code.textContent = match[2];
        parent.append(code);
      } else if (match[3]) {
        const marker = match[3];
        const node = document.createElement(marker === "~~" ? "del" : marker.length === 2 ? "strong" : "em");
        appendInlineMarkdown(node, match[4]);
        parent.append(node);
      } else {
        const link = document.createElement("a");
        link.href = match[6];
        link.target = "_blank";
        link.rel = "noreferrer";
        appendInlineMarkdown(link, match[5]);
        parent.append(link);
      }

      lastIndex = pattern.lastIndex;
    }

    if (lastIndex < text.length) {
      parent.append(document.createTextNode(text.slice(lastIndex)));
    }
  }

  return renderMessageContent;
}
