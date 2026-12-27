"use client";

import { LANG_COOKIE, LANGS, type Lang } from "@/lib/i18n";
import { useLang } from "./LangProvider";

const LABELS: Record<Lang, string> = { sq: "SQ", en: "EN" };
const TITLES: Record<Lang, string> = { sq: "Shqip", en: "English" };

function persistLang(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
}

export function LangSwitcher({ className = "" }: { className?: string }) {
  const current = useLang();
  const choose = (lang: Lang) => {
    if (lang === current) return;
    persistLang(lang);
    window.location.reload();
  };
  return (
    <div
      role="group"
      aria-label={current === "sq" ? "Gjuha" : "Language"}
      className={`inline-flex shrink-0 items-center rounded-full border border-current/20 p-0.5 text-[0.68rem] font-bold tracking-wide ${className}`}
    >
      {LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => choose(lang)}
          aria-pressed={lang === current}
          title={TITLES[lang]}
          className={`cursor-pointer rounded-full px-2 py-1 leading-none transition-colors ${
            lang === current ? "bg-current/15" : "opacity-55 hover:opacity-100"
          }`}
        >
          {LABELS[lang]}
        </button>
      ))}
    </div>
  );
}
