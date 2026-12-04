const assert = require("node:assert/strict");
const { test } = require("node:test");
const { walkCssRules } = require("../scripts/css-rules.js");

test("CSS rules inside grouping and nested selectors retain their effective selector", () => {
  const rules = new Map();
  walkCssRules(`
    @media (min-width: 30rem) {
      .settings {
        @supports (display: grid) {
          & .secondary:hover { box-shadow: none; }
        }
        .caption { content: "{;};"; background: url(data:image/svg+xml;a{b}); }
        color: green;
      }
    }
  `, (selector, declarations) => rules.set(selector, declarations));

  assert.match(rules.get(".settings .secondary:hover"), /box-shadow: none/);
  assert.match(rules.get(".settings .caption"), /url\(data:image\/svg\+xml;a\{b\}\)/);
  assert.match(rules.get(".settings"), /color: green/);
});
