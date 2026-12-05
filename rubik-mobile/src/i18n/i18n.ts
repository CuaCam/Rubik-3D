import { EN } from "./en";

export type Language = "vi" | "en";

let language: Language = "vi";

export function setLanguage(next: Language): void {
  language = next;
}

/** Dịch một câu tiếng Việt; {tên} được thay bằng tham số. */
export function t(text: string, params: Record<string, string | number> = {}): string {
  const template = language === "en" ? EN[text] ?? text : text;
  return template.replace(/\{(\w+)\}/g, (match, key) => String(params[key] ?? match));
}

/** Thông báo lỗi có chứa số liệu. */
const PATTERNS: Array<[RegExp, string]> = [
  [/^Dữ liệu phải có chính xác (\d+) ô\.$/, "The data must have exactly $1 stickers."],
  [/^Màu (\w) đang có (\d+) ô, cần đúng (\d+) ô\.$/, "Color of face $1 has $2 stickers, it needs $3."],
  [/^Ô giữa màu (\w) đặt sai loại vị trí \(có (\d+), cần 4\)\.$/, "Centers of face $1 are in the wrong kind of position ($2, need 4)."],
];

export function translateMessage(message: string): string {
  if (language === "vi") return message;
  if (EN[message]) return EN[message];
  const found = PATTERNS.find(([pattern]) => pattern.test(message));
  return found ? message.replace(found[0], found[1]) : message;
}

const originals = new WeakMap<Element, string>();

/** Dịch phần chữ tĩnh trong index.html (đánh dấu bằng data-i18n). */
export function localizePage(): void {
  document.documentElement.lang = language;

  for (const element of document.querySelectorAll("[data-i18n]")) {
    if (!originals.has(element)) originals.set(element, element.textContent!.trim());
    element.textContent = t(originals.get(element)!);
  }

  for (const element of document.querySelectorAll<HTMLElement>("[data-i18n-label]")) {
    const label = t(element.dataset.i18nLabel!);
    element.setAttribute("aria-label", label);
    if (element.title) element.title = label;
  }
}
