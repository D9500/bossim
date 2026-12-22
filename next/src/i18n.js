// The languages of the page. The code is written in Hebrew: t("…") and t`…`
// hand back that same text on the Hebrew page, and look it up in the other
// language's table, by the Hebrew text, on a translated page. A page has one
// language, the one in its <html lang>; changing language opens the other page.
import en from "./lang/en.js";

export const TABLES = { en };
/** Every language the site is published in, in the order the switch shows them. */
export const LANGUAGES = {
  he: { name: "עברית", locale: "he-IL", dir: "rtl" },
  en: { name: "English", locale: "en-GB", dir: "ltr" },
};

/**
 * Makes a translator for one table (null: the Hebrew source itself).
 * A plain text comes back translated; a template is looked up with {0}, {1}…
 * where its values are, so a translation can put them in another order.
 */
export function translator(table) {
  const keys = new WeakMap(); // a template's strings -> the text it is looked up by
  return function t(strings, ...values) {
    if (typeof strings === "string") return table?.[strings] ?? strings;
    let key = keys.get(strings);
    if (!key) keys.set(strings, key = strings.reduce((all, part, n) => `${all}{${n - 1}}${part}`));
    const text = table?.[key];
    if (text === undefined) return String.raw({ raw: strings }, ...values);
    return text.replace(/\{(\d+)\}/g, (_, n) => values[n]);
  };
}

const asked = globalThis.document?.documentElement.lang;
/** The language of this page. Outside a browser (tests): Hebrew. */
export const lang = asked in LANGUAGES ? asked : "he";
/** The locale for times and dates in this page's language. */
export const locale = LANGUAGES[lang].locale;
export const rtl = LANGUAGES[lang].dir === "rtl";
export const t = translator(TABLES[lang] ?? null);

/**
 * A text of this page as it reads in every language of the site. A name the
 * page gave something while it spoke another language is known by this.
 */
export function inEveryLanguage(shown, table = TABLES[lang] ?? null) {
  const source = table ? Object.keys(table).find((key) => table[key] === shown) ?? shown : shown;
  return [...new Set([shown, source, ...Object.values(TABLES).map((other) => other[source] ?? source)])];
}
