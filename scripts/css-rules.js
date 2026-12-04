function walkCssRules(css, visit) {
  const tokens = /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\\.|[(){};]/g;
  const blocks = [];
  let statement = "";
  let offset = 0;
  let parentheses = 0;

  for (const match of css.matchAll(tokens)) {
    const token = match[0];
    statement += css.slice(offset, match.index);
    offset = match.index + token.length;
    if (token.startsWith("/*")) {
      statement += " ";
      continue;
    }
    if (token === "(") parentheses += 1;
    if (token === ")") parentheses -= 1;
    if (parentheses || !["{", "}", ";"].includes(token)) {
      statement += token;
      continue;
    }

    const block = blocks.at(-1);
    if (token === "{") {
      const parent = block?.selector || "";
      const prelude = statement.trim();
      const atRule = prelude.startsWith("@");
      const selector = atRule ? parent : !parent ? prelude
        : prelude.includes("&") ? prelude.replaceAll("&", parent) : `${parent} ${prelude}`;
      blocks.push({ selector, declarations: [] });
    } else if (block) {
      if (statement.trim()) block.declarations.push(statement);
      if (token === "}") {
        blocks.pop();
        if (block.selector) visit(block.selector, block.declarations.join(";"));
      }
    }
    statement = "";
  }
}

module.exports = { walkCssRules };
