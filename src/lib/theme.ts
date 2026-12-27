import type { CSSProperties } from "react";
import type { Business } from "./types.ts";

export function themeVars(
  business: Pick<
    Business,
    "themePrimary" | "themeAccent" | "themeBackground" | "themeSurface" | "themeText" | "themeMuted"
  >,
): CSSProperties {
  return {
    "--brand-primary": business.themePrimary,
    "--brand-accent": business.themeAccent,
    "--brand-bg": business.themeBackground,
    "--brand-surface": business.themeSurface,
    "--brand-text": business.themeText,
    "--brand-muted": business.themeMuted,
  } as CSSProperties;
}
