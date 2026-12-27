import { intlLocale, type Lang } from "./i18n.ts";

export const WEEKDAYS = [
  { value: 1, label: "Monday", short: "Mon" },
  { value: 2, label: "Tuesday", short: "Tue" },
  { value: 3, label: "Wednesday", short: "Wed" },
  { value: 4, label: "Thursday", short: "Thu" },
  { value: 5, label: "Friday", short: "Fri" },
  { value: 6, label: "Saturday", short: "Sat" },
  { value: 0, label: "Sunday", short: "Sun" },
] as const;

const WEEKDAYS_SQ = [
  { value: 1, label: "E hënë", short: "Hën" },
  { value: 2, label: "E martë", short: "Mar" },
  { value: 3, label: "E mërkurë", short: "Mër" },
  { value: 4, label: "E enjte", short: "Enj" },
  { value: 5, label: "E premte", short: "Pre" },
  { value: 6, label: "E shtunë", short: "Sht" },
  { value: 0, label: "E diel", short: "Die" },
] as const;

export const CALENDAR_WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const CALENDAR_WEEKDAYS_SQ = ["Hën", "Mar", "Mër", "Enj", "Pre", "Sht", "Die"] as const;

export function weekdaysFor(lang: Lang = "en") {
  return lang === "sq" ? WEEKDAYS_SQ : WEEKDAYS;
}

export function calendarWeekdays(lang: Lang = "en"): readonly string[] {
  return lang === "sq" ? CALENDAR_WEEKDAYS_SQ : CALENDAR_WEEKDAYS;
}

export function dayLabel(dayOfWeek: number, lang: Lang = "en"): string {
  return weekdaysFor(lang).find((day) => day.value === dayOfWeek)?.label ?? "";
}

export function dayShort(dayOfWeek: number, lang: Lang = "en"): string {
  return weekdaysFor(lang).find((day) => day.value === dayOfWeek)?.short ?? "";
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
  CHF: "CHF",
  ALL: "L",
  CAD: "C$",
  AUD: "A$",
};

// Built by hand instead of Intl.NumberFormat("sq-AL", { style: "currency" }):
// Node and browsers ship different CLDR currency patterns for sq-AL ("22 €" vs
// "€22"), which broke hydration. Grouping and symbol placement must be identical
// on the server and the client.
export function formatMoney(cents: number, currency = "EUR", lang: Lang = "en"): string {
  const rounded = Math.round(cents);
  const negative = rounded < 0;
  const abs = Math.abs(rounded);
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, lang === "sq" ? " " : ",");
  const fraction = abs % 100;
  const decimals = fraction === 0 ? "" : `${lang === "sq" ? "," : "."}${String(fraction).padStart(2, "0")}`;
  const amount = `${whole}${decimals}`;
  const symbol = CURRENCY_SYMBOLS[currency.toUpperCase()];
  if (!symbol) return `${negative ? "-" : ""}${amount} ${currency.toUpperCase()}`;
  return lang === "sq"
    ? `${negative ? "-" : ""}${amount}\u00A0${symbol}`
    : `${negative ? "-" : ""}${symbol}${amount}`;
}

export function centsToInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

export function formatDuration(minutes: number, lang: Lang = "en"): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hourUnit = lang === "sq" ? "orë" : "h";
  if (rest === 0) return `${hours} ${hourUnit}`;
  return `${hours} ${hourUnit} ${rest} min`;
}

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isoToUTCDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function dateToISO(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(
    date.getUTCDate(),
  ).padStart(2, "0")}`;
}

export function addDaysISO(iso: string, days: number): string {
  const date = isoToUTCDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return dateToISO(date);
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  return Math.round((isoToUTCDate(toISO).getTime() - isoToUTCDate(fromISO).getTime()) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday */
export function dayOfWeekISO(iso: string): number {
  return isoToUTCDate(iso).getUTCDay();
}

/** Monday-first week start (ISO date). */
export function startOfWeekISO(iso: string): string {
  const day = dayOfWeekISO(iso);
  const offset = day === 0 ? -6 : 1 - day;
  return addDaysISO(iso, offset);
}

export function monthMatrix(year: number, monthIndex: number): string[][] {
  const first = new Date(Date.UTC(year, monthIndex, 1));
  const startDay = first.getUTCDay();
  const startOffset = startDay === 0 ? -6 : 1 - startDay;
  const cursor = new Date(first);
  cursor.setUTCDate(cursor.getUTCDate() + startOffset);
  const weeks: string[][] = [];
  for (let w = 0; w < 6; w += 1) {
    const week: string[] = [];
    for (let d = 0; d < 7; d += 1) {
      week.push(dateToISO(cursor));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
    if (w >= 3 && cursor.getTime() > new Date(Date.UTC(year, monthIndex + 1, 7)).getTime()) {
      // Stop once the following week starts after the month; avoids a fully out-of-month sixth row.
      const lastWeek = weeks[weeks.length - 1];
      if (lastWeek[0].slice(0, 7) !== `${year}-${String(monthIndex + 1).padStart(2, "0")}`) {
        weeks.pop();
        break;
      }
    }
  }
  return weeks;
}

export function formatDateLong(iso: string, lang: Lang = "en"): string {
  return new Intl.DateTimeFormat(intlLocale(lang), {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(isoToUTCDate(iso));
}

export function formatDateMedium(iso: string, lang: Lang = "en"): string {
  return new Intl.DateTimeFormat(intlLocale(lang), {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(isoToUTCDate(iso));
}

export function formatDateShort(iso: string, lang: Lang = "en"): string {
  return new Intl.DateTimeFormat(intlLocale(lang), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(isoToUTCDate(iso));
}

export function formatMonthYear(year: number, monthIndex: number, lang: Lang = "en"): string {
  return new Intl.DateTimeFormat(intlLocale(lang), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, monthIndex, 1)));
}

export function formatDateTimeStamp(iso: string, lang: Lang = "en"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(intlLocale(lang), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export interface ZonedNow {
  date: string;
  minutes: number;
  dayOfWeek: number;
}

/** Current wall-clock date/time in a specific IANA timezone. */
export function nowInTimeZone(timeZone: string, at = new Date()): ZonedNow {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(at);
  } catch {
    parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(at);
  }
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  return {
    date,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
    dayOfWeek: dayOfWeekISO(date),
  };
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function phoneHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : "";
}
