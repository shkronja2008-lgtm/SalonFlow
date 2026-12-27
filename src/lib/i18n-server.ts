import { cookies } from "next/headers";
import { DEFAULT_LANG, LANG_COOKIE, normalizeLang, translator, type Lang, type Translate } from "./i18n.ts";

/** Current language from the `sf_lang` cookie; Albanian is the default. */
export async function getLang(): Promise<Lang> {
  try {
    const store = await cookies();
    return normalizeLang(store.get(LANG_COOKIE)?.value);
  } catch {
    return DEFAULT_LANG;
  }
}

export async function getI18n(): Promise<{ lang: Lang; t: Translate }> {
  const lang = await getLang();
  return { lang, t: translator(lang) };
}
