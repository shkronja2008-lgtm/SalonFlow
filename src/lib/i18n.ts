export type Lang = "sq" | "en";

export const DEFAULT_LANG: Lang = "sq";
export const LANG_COOKIE = "sf_lang";
export const LANGS: readonly Lang[] = ["sq", "en"];

export function normalizeLang(value: string | undefined | null): Lang {
  return value === "en" ? "en" : DEFAULT_LANG;
}

/** Picks the Albanian or English variant of a string. */
export type Translate = (sq: string, en: string) => string;

export function translator(lang: Lang): Translate {
  return lang === "sq" ? (sq) => sq : (_sq, en) => en;
}

export function intlLocale(lang: Lang): string {
  return lang === "sq" ? "sq-AL" : "en-GB";
}
