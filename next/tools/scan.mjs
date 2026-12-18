// Finds the texts of the page in its JavaScript and HTML sources, so that a
// test can tell when a text has no translation. No parser is installed here:
// these small readers are enough for this project's own files.

/** A slash after one of these starts a regular expression; after anything else it divides. */
const HEAD_OF_REGEX = /(?:^|[(,=:[!&|?{};+\-*%<>~^]|\b(?:return|typeof|case|in|of|new|delete|void|throw|do|else))\s*$/;

/**
 * The string and template literals of JavaScript source, in the order they start.
 * A string: { kind: "string", start, end }. A template: { kind: "template", start, end, parts },
 * where `parts` are the [from, to] stretches of plain text between the ${ } expressions.
 * Literals inside an expression of a template are listed too.
 */
export function literals(src) {
  const found = [];
  let i = 0;
  const fail = (what, at) => { throw new Error(`${what} at offset ${at}: ${src.slice(at, at + 40)}`); };

  function string(quote) {
    const start = i++;
    while (i < src.length && src[i] !== quote) {
      if (src[i] === "\n") fail("unterminated string", start);
      i += src[i] === "\\" ? 2 : 1;
    }
    if (i >= src.length) fail("unterminated string", start);
    found.push({ kind: "string", start, end: ++i });
  }

  function regex() {
    const start = i++;
    let inClass = false;
    for (; src[i] !== "/" || inClass; i++) {
      if (i >= src.length || src[i] === "\n") fail("unterminated regular expression", start);
      if (src[i] === "\\") i++;
      else if (src[i] === "[") inClass = true;
      else if (src[i] === "]") inClass = false;
    }
    i++;
    while (/[a-z]/.test(src[i] ?? "")) i++; // flags
  }

  function template() {
    const token = { kind: "template", start: i, end: 0, parts: [] };
    let from = ++i;
    while (i < src.length) {
      if (src[i] === "\\") { i += 2; continue; }
      if (src[i] === "`") {
        token.parts.push([from, i]);
        token.end = ++i;
        found.push(token);
        return;
      }
      if (src[i] === "$" && src[i + 1] === "{") {
        token.parts.push([from, i]);
        i += 2;
        code(true);
        from = ++i; // past the closing brace
        continue;
      }
      i++;
    }
    fail("unterminated template", token.start);
  }

  /** Reads code. Inside a template's ${ } it returns at the closing brace. */
  function code(nested) {
    let depth = 0;
    let before = ""; // the code since the last literal: it tells a division from a regular expression
    while (i < src.length) {
      const c = src[i];
      const two = src.slice(i, i + 2);
      if (two === "//") { const end = src.indexOf("\n", i); i = end < 0 ? src.length : end; continue; }
      if (two === "/*") { const end = src.indexOf("*/", i + 2); if (end < 0) fail("unterminated comment", i); i = end + 2; continue; }
      if (c === '"' || c === "'") { string(c); before = "x"; continue; }
      if (c === "`") { template(); before = "x"; continue; }
      if (c === "/" && HEAD_OF_REGEX.test(before)) { regex(); before = "x"; continue; }
      if (nested && c === "{") depth += 1;
      if (nested && c === "}") { if (!depth) return; depth -= 1; }
      before = (before + c).slice(-24);
      i++;
    }
    if (nested) fail("unterminated ${", i);
  }

  code(false);
  return found.sort((a, b) => a.start - b.start);
}

/** The text a literal stands for. For a template: its plain parts, with {0}, {1}… where the expressions are. */
export function textOf(src, token) {
  if (token.kind === "string") return Function(`return ${src.slice(token.start, token.end)}`)();
  return token.parts.map(([from, to]) => Function(`return \`${src.slice(from, to)}\``)()).reduce((all, part, n) => `${all}{${n - 1}}${part}`);
}

/** Is this literal handed to the translator: t("…") or t`…`? */
export function translated(src, token) {
  const before = src.slice(Math.max(0, token.start - 4), token.start);
  if (token.kind === "template") return /(?<![\w$.])t$/.test(before);
  return /(?<![\w$.])t\($/.test(before) && src[token.end] === ")";
}

/** Every text of a JavaScript file that goes through the translator: [{ text, line }]. */
export function texts(src) {
  return literals(src).filter((token) => translated(src, token))
    .map((token) => ({ text: textOf(src, token), line: src.slice(0, token.start).split("\n").length }));
}

export const HEBREW = /[\u0590-\u05FF]/;

/**
 * Takes the translator's wrapping off: t("…") becomes "…" and t`…` becomes `…`,
 * and the line that imports the translator goes. What is left is the code as it
 * was before it learned a second language.
 */
export function unwrapped(src) {
  const cuts = []; // [from, to] stretches to drop; a literal may sit inside another one's expression
  for (const token of literals(src)) {
    if (!translated(src, token)) continue;
    if (token.kind === "template") cuts.push([token.start - 1, token.start]); // the "t" tag
    else cuts.push([token.start - 2, token.start], [token.end, token.end + 1]); // "t(" and ")"
  }
  let out = "";
  let at = 0;
  for (const [from, to] of cuts.sort((a, b) => a[0] - b[0])) {
    out += src.slice(at, from);
    at = to;
  }
  return (out + src.slice(at)).replace(/^import \{ t \} from "\.\/i18n\.js";\r?\n/m, "");
}

/** Attributes of the page whose value is read by people. */
export const WORD_ATTRIBUTES = ["aria-label", "title", "placeholder", "alt", "content", "data-empty", "data-tip"];

/**
 * The pieces of an HTML page: tags, and the text between them. Text inside
 * <script> and <style> is one piece, marked `raw`, and is never translated.
 */
export function pieces(html) {
  const out = [];
  const tag = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<[^>]+>/gi;
  let at = 0;
  for (let m = tag.exec(html); m; m = tag.exec(html)) {
    if (m.index > at) out.push({ kind: "text", text: html.slice(at, m.index) });
    out.push({ kind: m[1] || m[0].startsWith("<!--") ? "raw" : "tag", text: m[0] });
    at = m.index + m[0].length;
  }
  if (at < html.length) out.push({ kind: "text", text: html.slice(at) });
  return out;
}
