// Builds HTML from templates. Text from the project can never become part of the page's code.
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Marks text that is already safe HTML. */
class Html { constructor(text) { this.text = text; } toString() { return this.text; } }

/** Only for text that comes from the plugin itself. */
export const raw = (text) => new Html(text);

/** Every value put into html`...` is escaped, unless it was made by html`...` or raw(). */
export function html(parts, ...values) {
  const safe = (v) => {
    if (v instanceof Html) return v.text;
    if (Array.isArray(v)) return v.map(safe).join('');
    if (v === null || v === undefined || v === false || v === true) return '';
    return String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);
  };
  return new Html(parts.reduce((out, part, i) => out + safe(values[i - 1]) + part));
}
