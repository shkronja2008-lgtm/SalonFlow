"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { adminApi } from "@/components/admin/api";
import { AdminPageHeader, Alert, ImageUploadField, Spinner, Toggle } from "@/components/admin/ui";
import {
  IconCheck,
  IconClock,
  IconExternalLink,
  IconGlobe,
  IconPalette,
  IconPhone,
  IconPlus,
  IconSparkles,
  IconTrash,
} from "@/components/icons";
import { WEEKDAYS, formatDateMedium, formatMoney, isValidISODate, isValidTime, timeToMinutes } from "@/lib/format";
import type { Business, BusinessHours, ClosedDate } from "@/lib/types";

const TABS = [
  { id: "brand", label: "Brand & theme", icon: IconPalette },
  { id: "home", label: "Homepage", icon: IconGlobe },
  { id: "about", label: "About page", icon: IconSparkles },
  { id: "contact", label: "Contact & social", icon: IconPhone },
  { id: "hours", label: "Hours & booking", icon: IconClock },
] as const;

type TabId = (typeof TABS)[number]["id"];

interface ThemeColors {
  themePrimary: string;
  themeAccent: string;
  themeBackground: string;
  themeSurface: string;
  themeText: string;
  themeMuted: string;
}

const COLOR_FIELDS: { key: keyof ThemeColors; label: string; hint: string }[] = [
  { key: "themePrimary", label: "Primary", hint: "Buttons, links and highlights" },
  { key: "themeAccent", label: "Accent", hint: "Small labels and decorative accents" },
  { key: "themeBackground", label: "Background", hint: "Main page background" },
  { key: "themeSurface", label: "Surface", hint: "Cards and panels" },
  { key: "themeText", label: "Text", hint: "Headings and body copy" },
  { key: "themeMuted", label: "Muted text", hint: "Secondary copy and captions" },
];

const THEME_PRESETS: { id: string; name: string; description: string; colors: ThemeColors }[] = [
  {
    id: "warm-beige",
    name: "Warm beige",
    description: "Soft brown & cream — Studio Belle default",
    colors: {
      themePrimary: "#5b4636",
      themeAccent: "#c39a6b",
      themeBackground: "#f5f0e8",
      themeSurface: "#fffdf9",
      themeText: "#2b2825",
      themeMuted: "#756c63",
    },
  },
  {
    id: "olive-garden",
    name: "Olive garden",
    description: "Calm olive & sand — Lumière default",
    colors: {
      themePrimary: "#3f4a3c",
      themeAccent: "#b88d5f",
      themeBackground: "#f4f1ec",
      themeSurface: "#fffefb",
      themeText: "#252621",
      themeMuted: "#6c6a61",
    },
  },
  {
    id: "blush-rose",
    name: "Blush rose",
    description: "Dusty rose & soft cream for beauty studios",
    colors: {
      themePrimary: "#7a4452",
      themeAccent: "#d5a3a8",
      themeBackground: "#faf3f1",
      themeSurface: "#fffbfa",
      themeText: "#32272a",
      themeMuted: "#7d6a6e",
    },
  },
  {
    id: "terracotta",
    name: "Terracotta",
    description: "Earthy clay & sun-baked neutrals",
    colors: {
      themePrimary: "#8a4a32",
      themeAccent: "#dc9a6c",
      themeBackground: "#f8f0ea",
      themeSurface: "#fffcf9",
      themeText: "#2e2622",
      themeMuted: "#7c6a61",
    },
  },
  {
    id: "midnight-gold",
    name: "Midnight gold",
    description: "Charcoal & brushed gold, clean and modern",
    colors: {
      themePrimary: "#23262f",
      themeAccent: "#c8a96a",
      themeBackground: "#f3f2ef",
      themeSurface: "#ffffff",
      themeText: "#1d1f25",
      themeMuted: "#6b6d75",
    },
  },
  {
    id: "ocean-calm",
    name: "Ocean calm",
    description: "Deep teal & misty blue for a fresh feel",
    colors: {
      themePrimary: "#2f4f63",
      themeAccent: "#7fb0b8",
      themeBackground: "#f1f5f6",
      themeSurface: "#ffffff",
      themeText: "#1f2b31",
      themeMuted: "#62737b",
    },
  },
];

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/\S+$/i;

function pickerValue(hex: string): string {
  return HEX_RE.test(hex.trim()) ? hex.trim().toLowerCase() : "#000000";
}

function useProfileSave() {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (payload: Record<string, unknown>, successMessage: string): Promise<boolean> => {
    setMessage(null);
    setNotice(null);
    setSaving(true);
    const result = await adminApi("/api/admin/business/profile", { method: "PATCH", body: payload });
    setSaving(false);
    if (!result.ok) {
      setMessage(result.error.message);
      setErrors(result.error.fieldErrors ?? {});
      return false;
    }
    setErrors({});
    setNotice(successMessage);
    router.refresh();
    return true;
  };

  return { errors, setErrors, message, notice, saving, save };
}

export function WebsiteClient({
  business,
  hours,
  closedDates,
}: {
  business: Business;
  hours: BusinessHours[];
  closedDates: ClosedDate[];
}) {
  const [tab, setTab] = useState<TabId>("brand");

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Website"
        title="Customize your website"
        description="Branding, homepage story, contact details, opening hours and booking rules — all without code. Changes go live on your public website as soon as you save."
        actions={
          <a
            href={`/b/${business.slug}`}
            target="_blank"
            rel="noreferrer"
            className="admin-btn admin-btn-secondary"
          >
            <IconExternalLink className="h-4 w-4" /> View website
          </a>
        }
      />

      {business.isDemo ? (
        <Alert tone="info">
          This workspace was seeded with demo content. Anything you edit here is saved to your business and replaces the
          demo copy on your public page.
        </Alert>
      ) : null}

      <div
        role="tablist"
        aria-label="Website sections"
        className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-line bg-cream p-1"
      >
        {TABS.map((item) => {
          const active = tab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`website-tab-${item.id}`}
              aria-selected={active}
              aria-controls="website-tab-panel"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                active ? "bg-espresso text-cream shadow-sm" : "text-ink-soft hover:bg-sand"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div id="website-tab-panel" role="tabpanel" aria-labelledby={`website-tab-${tab}`} className="admin-card p-4 sm:p-6">
        {tab === "brand" ? <BrandTab business={business} /> : null}
        {tab === "home" ? <HomeTab business={business} /> : null}
        {tab === "about" ? <AboutTab business={business} /> : null}
        {tab === "contact" ? <ContactTab business={business} /> : null}
        {tab === "hours" ? <HoursTab business={business} hours={hours} closedDates={closedDates} /> : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared bits
// ---------------------------------------------------------------------------

function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-serif text-xl leading-tight font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-taupe">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function FormAlerts({ notice, message }: { notice: string | null; message: string | null }) {
  if (!notice && !message) return null;
  return (
    <div className="space-y-2">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {message ? <Alert tone="error">{message}</Alert> : null}
    </div>
  );
}

function SaveRow({
  saving,
  label = "Save changes",
  hint,
}: {
  saving: boolean;
  label?: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-taupe">{hint ?? "Changes appear on your public website right after saving."}</p>
      <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
        {saving ? <Spinner /> : <IconCheck className="h-4 w-4" />} {label}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Brand & theme
// ---------------------------------------------------------------------------

function BrandTab({ business }: { business: Business }) {
  const { errors, setErrors, message, notice, saving, save } = useProfileSave();
  const [name, setName] = useState(business.name);
  const [businessType, setBusinessType] = useState(business.businessType);
  const [logoImage, setLogoImage] = useState(business.logoImage);
  const [heroImage, setHeroImage] = useState(business.heroImage);
  const [aboutImage, setAboutImage] = useState(business.aboutImage);
  const [colors, setColors] = useState<ThemeColors>({
    themePrimary: business.themePrimary,
    themeAccent: business.themeAccent,
    themeBackground: business.themeBackground,
    themeSurface: business.themeSurface,
    themeText: business.themeText,
    themeMuted: business.themeMuted,
  });

  const activePreset = useMemo(
    () =>
      THEME_PRESETS.find((preset) =>
        COLOR_FIELDS.every(({ key }) => preset.colors[key].toLowerCase() === colors[key].trim().toLowerCase()),
      )?.id ?? null,
    [colors],
  );

  const setColor = (key: keyof ThemeColors, value: string) => {
    setColors((prev) => ({ ...prev, [key]: value }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    const trimmedName = name.trim();
    if (trimmedName.length < 2) next.name = "Business name must be at least 2 characters.";
    for (const field of COLOR_FIELDS) {
      if (!HEX_RE.test(colors[field.key].trim())) {
        next[field.key] = `${field.label} must be a 6-digit hex colour like #5b4636.`;
      }
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const cleaned: ThemeColors = {
      themePrimary: colors.themePrimary.trim().toLowerCase(),
      themeAccent: colors.themeAccent.trim().toLowerCase(),
      themeBackground: colors.themeBackground.trim().toLowerCase(),
      themeSurface: colors.themeSurface.trim().toLowerCase(),
      themeText: colors.themeText.trim().toLowerCase(),
      themeMuted: colors.themeMuted.trim().toLowerCase(),
    };
    const saved = await save(
      {
        name: trimmedName,
        businessType: businessType.trim(),
        logoImage,
        heroImage,
        aboutImage,
        ...cleaned,
      },
      "Brand and theme saved. Your website now uses these settings.",
    );
    if (saved) {
      setName(trimmedName);
      setBusinessType(businessType.trim());
      setColors(cleaned);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlerts notice={notice} message={message} />

      <FormSection
        title="Identity"
        description="Your business name and studio type appear in the header, footer and page titles."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="site-name" className="admin-label">
              Business name <span className="text-danger">*</span>
            </label>
            <input
              id="site-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="admin-input"
              maxLength={80}
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name ? <p className="admin-field-error">{errors.name}</p> : null}
          </div>
          <div>
            <label htmlFor="site-type" className="admin-label">
              Studio type
            </label>
            <input
              id="site-type"
              value={businessType}
              onChange={(event) => setBusinessType(event.target.value)}
              className="admin-input"
              placeholder="e.g. Nail & Hair Studio"
              maxLength={80}
              aria-invalid={Boolean(errors.businessType)}
            />
            {errors.businessType ? <p className="admin-field-error">{errors.businessType}</p> : null}
            <p className="admin-hint">Shown next to your name across the website.</p>
          </div>
        </div>
      </FormSection>

      <FormSection
        title="Imagery"
        description="Logo appears in the header and footer. The hero photo sits behind your homepage headline, and the About photo illustrates your story."
      >
        <div className="space-y-4">
          <ImageUploadField
            label="Logo"
            value={logoImage}
            onChange={setLogoImage}
            error={errors.logoImage}
            previewClassName="h-28 w-28"
            rounded="rounded-2xl"
            hint="Square JPG, PNG or WebP up to 4 MB. Without a logo we show your initials in a circle."
          />
          <ImageUploadField
            label="Homepage hero photo"
            value={heroImage}
            onChange={setHeroImage}
            error={errors.heroImage}
            previewClassName="h-40 w-full"
            hint="Wide landscape photo (JPG, PNG or WebP up to 4 MB) — your studio, team or signature work."
          />
          <ImageUploadField
            label="About page photo"
            value={aboutImage}
            onChange={setAboutImage}
            error={errors.aboutImage}
            previewClassName="h-40 w-full"
            hint="Portrait or square photo (JPG, PNG or WebP up to 4 MB) shown beside your story."
          />
        </div>
      </FormSection>

      <FormSection
        title="Colour palette"
        description="Pick a ready-made palette or fine-tune each colour. Colours are stored per business and applied across your whole website."
      >
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {THEME_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => setColors({ ...preset.colors })}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  active ? "border-espresso bg-sand/70" : "border-line bg-cream hover:border-espresso/50"
                }`}
              >
                <span className="flex shrink-0 -space-x-1.5">
                  <span
                    className="h-6 w-6 rounded-full border border-black/10"
                    style={{ background: preset.colors.themeBackground }}
                  />
                  <span
                    className="h-6 w-6 rounded-full border border-black/10"
                    style={{ background: preset.colors.themePrimary }}
                  />
                  <span
                    className="h-6 w-6 rounded-full border border-black/10"
                    style={{ background: preset.colors.themeAccent }}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold text-ink">{preset.name}</span>
                  <span className="block truncate text-[0.68rem] text-taupe">{preset.description}</span>
                </span>
                {active ? <IconCheck className="h-4 w-4 shrink-0 text-espresso" /> : null}
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {COLOR_FIELDS.map((field) => (
            <div key={field.key} className="rounded-xl border border-line bg-linen/60 p-3">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={pickerValue(colors[field.key])}
                  onChange={(event) => setColor(field.key, event.target.value)}
                  className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-line-strong bg-cream p-0.5"
                  aria-label={`${field.label} colour picker`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-ink">{field.label}</p>
                  <p className="truncate text-[0.68rem] text-taupe">{field.hint}</p>
                </div>
                <input
                  value={colors[field.key]}
                  onChange={(event) => setColor(field.key, event.target.value)}
                  maxLength={7}
                  spellCheck={false}
                  autoComplete="off"
                  className="admin-input !w-[6.75rem] text-center font-mono !text-xs uppercase"
                  aria-label={`${field.label} hex value`}
                  aria-invalid={Boolean(errors[field.key])}
                />
              </div>
              {errors[field.key] ? <p className="admin-field-error">{errors[field.key]}</p> : null}
            </div>
          ))}
        </div>
      </FormSection>

      <FormSection title="Live preview" description="A quick look at how your colours, name and prices are combined on the public site.">
        <ThemePreview
          colors={colors}
          name={name}
          businessType={businessType}
          tagline={business.tagline}
          currency={business.currency}
        />
      </FormSection>

      <SaveRow saving={saving} />
    </form>
  );
}

function ThemePreview({
  colors,
  name,
  businessType,
  tagline,
  currency,
}: {
  colors: ThemeColors;
  name: string;
  businessType: string;
  tagline: string;
  currency: string;
}) {
  const style = {
    "--p": pickerValue(colors.themePrimary),
    "--a": pickerValue(colors.themeAccent),
    "--bg": pickerValue(colors.themeBackground),
    "--surface": pickerValue(colors.themeSurface),
    "--text": pickerValue(colors.themeText),
    "--muted": pickerValue(colors.themeMuted),
  } as CSSProperties;

  const samples = [
    { title: "Signature Manicure", price: 2500, duration: "45 min" },
    { title: "Cut & Finish", price: 3500, duration: "60 min" },
    { title: "Glow Facial", price: 4500, duration: "50 min" },
  ];

  return (
    <div style={style} className="overflow-hidden rounded-2xl border border-line" aria-hidden="true">
      <div style={{ background: "var(--bg)", color: "var(--text)" }} className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p style={{ color: "var(--a)" }} className="text-[0.6rem] font-bold tracking-[0.18em] uppercase">
              {businessType || "Your studio"}
            </p>
            <p className="font-serif text-xl leading-tight font-semibold">{name || "Your business name"}</p>
          </div>
          <span
            style={{ background: "var(--p)", color: "#ffffff" }}
            className="rounded-full px-3.5 py-1.5 text-[0.68rem] font-bold"
          >
            Book now
          </span>
        </div>
        <p style={{ color: "var(--muted)" }} className="mt-2 text-xs leading-relaxed">
          {tagline || "Your tagline appears here."}
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {samples.map((sample) => (
            <div
              key={sample.title}
              style={{
                background: "var(--surface)",
                borderColor: "color-mix(in srgb, var(--p) 14%, transparent)",
              }}
              className="rounded-xl border p-3"
            >
              <p className="text-[0.72rem] font-bold">{sample.title}</p>
              <p style={{ color: "var(--p)" }} className="mt-1 text-xs font-bold">
                {formatMoney(sample.price, currency)}
              </p>
              <p style={{ color: "var(--muted)" }} className="text-[0.65rem]">
                {sample.duration}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Homepage
// ---------------------------------------------------------------------------

function HomeTab({ business }: { business: Business }) {
  const { errors, setErrors, message, notice, saving, save } = useProfileSave();
  const [heroEyebrow, setHeroEyebrow] = useState(business.heroEyebrow);
  const [heroTitle, setHeroTitle] = useState(business.heroTitle);
  const [tagline, setTagline] = useState(business.tagline);
  const [intro, setIntro] = useState(business.intro);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    const trimmedTitle = heroTitle.trim();
    if (trimmedTitle.length > 0 && trimmedTitle.length < 4) next.heroTitle = "Headline is too short.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const saved = await save(
      {
        heroEyebrow: heroEyebrow.trim(),
        heroTitle: trimmedTitle,
        tagline: tagline.trim(),
        intro: intro.trim(),
      },
      "Homepage content saved.",
    );
    if (saved) {
      setHeroEyebrow(heroEyebrow.trim());
      setHeroTitle(trimmedTitle);
      setTagline(tagline.trim());
      setIntro(intro.trim());
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlerts notice={notice} message={message} />

      <FormSection
        title="Hero section"
        description="The first thing customers read at the top of your homepage."
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="home-eyebrow" className="admin-label">
              Eyebrow line
            </label>
            <input
              id="home-eyebrow"
              value={heroEyebrow}
              onChange={(event) => setHeroEyebrow(event.target.value)}
              className="admin-input"
              placeholder="e.g. Nail & Hair Studio · Prishtina"
              maxLength={120}
              aria-invalid={Boolean(errors.heroEyebrow)}
            />
            {errors.heroEyebrow ? <p className="admin-field-error">{errors.heroEyebrow}</p> : null}
            <p className="admin-hint">Small uppercase line shown above your main headline.</p>
          </div>
          <div>
            <label htmlFor="home-title" className="admin-label">
              Main headline
            </label>
            <input
              id="home-title"
              value={heroTitle}
              onChange={(event) => setHeroTitle(event.target.value)}
              className="admin-input"
              placeholder="e.g. Beautiful nails. Effortless hair."
              maxLength={140}
              aria-invalid={Boolean(errors.heroTitle)}
            />
            {errors.heroTitle ? <p className="admin-field-error">{errors.heroTitle}</p> : null}
            <p className="admin-hint">The large serif headline on your homepage. Leave empty to use your business name.</p>
          </div>
          <div>
            <label htmlFor="home-tagline" className="admin-label">
              Tagline
            </label>
            <input
              id="home-tagline"
              value={tagline}
              onChange={(event) => setTagline(event.target.value)}
              className="admin-input"
              placeholder="One short sentence that sums up your studio"
              maxLength={160}
              aria-invalid={Boolean(errors.tagline)}
            />
            {errors.tagline ? <p className="admin-field-error">{errors.tagline}</p> : null}
            <p className="admin-hint">Shown under your business name in the header, hero and footer.</p>
          </div>
        </div>
      </FormSection>

      <FormSection
        title="Introduction"
        description="A friendly paragraph shown on your homepage right below the hero and in the About preview."
      >
        <div>
          <label htmlFor="home-intro" className="admin-label">
            Homepage introduction
          </label>
          <textarea
            id="home-intro"
            value={intro}
            onChange={(event) => setIntro(event.target.value)}
            className="admin-input min-h-[8rem] leading-relaxed"
            rows={5}
            maxLength={800}
            aria-invalid={Boolean(errors.intro)}
          />
          {errors.intro ? <p className="admin-field-error">{errors.intro}</p> : null}
          <p className="admin-hint">{intro.length}/800 characters — two or three sentences work best.</p>
        </div>
      </FormSection>

      <SaveRow saving={saving} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// About page
// ---------------------------------------------------------------------------

function AboutTab({ business }: { business: Business }) {
  const { errors, message, notice, saving, save } = useProfileSave();
  const [aboutTitle, setAboutTitle] = useState(business.aboutTitle);
  const [aboutText, setAboutText] = useState(business.aboutText);
  const [philosophy, setPhilosophy] = useState(business.philosophy);
  const [experienceText, setExperienceText] = useState(business.experienceText);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    await save(
      {
        aboutTitle: aboutTitle.trim(),
        aboutText: aboutText.trim(),
        philosophy: philosophy.trim(),
        experienceText: experienceText.trim(),
      },
      "About page content saved.",
    );
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlerts notice={notice} message={message} />

      <FormSection title="Our story" description="Tell customers who you are and what makes your studio special.">
        <div className="space-y-4">
          <div>
            <label htmlFor="about-title" className="admin-label">
              About page heading
            </label>
            <input
              id="about-title"
              value={aboutTitle}
              onChange={(event) => setAboutTitle(event.target.value)}
              className="admin-input"
              placeholder="e.g. A studio built around you"
              maxLength={160}
              aria-invalid={Boolean(errors.aboutTitle)}
            />
            {errors.aboutTitle ? <p className="admin-field-error">{errors.aboutTitle}</p> : null}
          </div>
          <div>
            <label htmlFor="about-text" className="admin-label">
              Main story
            </label>
            <textarea
              id="about-text"
              value={aboutText}
              onChange={(event) => setAboutText(event.target.value)}
              className="admin-input min-h-[10rem] leading-relaxed"
              rows={7}
              maxLength={5000}
              aria-invalid={Boolean(errors.aboutText)}
            />
            {errors.aboutText ? <p className="admin-field-error">{errors.aboutText}</p> : null}
            <p className="admin-hint">Who you are, how the studio started and what customers can expect. Use blank lines to separate paragraphs.</p>
          </div>
        </div>
      </FormSection>

      <FormSection title="Approach & experience" description="Two supporting blocks shown alongside your story on the About page.">
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label htmlFor="about-philosophy" className="admin-label">
              Philosophy
            </label>
            <textarea
              id="about-philosophy"
              value={philosophy}
              onChange={(event) => setPhilosophy(event.target.value)}
              className="admin-input min-h-[9rem] leading-relaxed"
              rows={6}
              maxLength={2500}
              aria-invalid={Boolean(errors.philosophy)}
            />
            {errors.philosophy ? <p className="admin-field-error">{errors.philosophy}</p> : null}
            <p className="admin-hint">Your approach to beauty, hygiene and care.</p>
          </div>
          <div>
            <label htmlFor="about-experience" className="admin-label">
              Experience & team
            </label>
            <textarea
              id="about-experience"
              value={experienceText}
              onChange={(event) => setExperienceText(event.target.value)}
              className="admin-input min-h-[9rem] leading-relaxed"
              rows={6}
              maxLength={2500}
              aria-invalid={Boolean(errors.experienceText)}
            />
            {errors.experienceText ? <p className="admin-field-error">{errors.experienceText}</p> : null}
            <p className="admin-hint">Years of experience, qualifications, products you trust.</p>
          </div>
        </div>
      </FormSection>

      <SaveRow saving={saving} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Contact & social
// ---------------------------------------------------------------------------

function ContactTab({ business }: { business: Business }) {
  const { errors, setErrors, message, notice, saving, save } = useProfileSave();
  const [email, setEmail] = useState(business.email);
  const [phone, setPhone] = useState(business.phone);
  const [whatsapp, setWhatsapp] = useState(business.whatsapp);
  const [address, setAddress] = useState(business.address);
  const [city, setCity] = useState(business.city);
  const [mapsUrl, setMapsUrl] = useState(business.mapsUrl);
  const [instagram, setInstagram] = useState(business.instagram);
  const [facebook, setFacebook] = useState(business.facebook);
  const [tiktok, setTiktok] = useState(business.tiktok);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    const values = {
      email: email.trim(),
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      address: address.trim(),
      city: city.trim(),
      mapsUrl: mapsUrl.trim(),
      instagram: instagram.trim(),
      facebook: facebook.trim(),
      tiktok: tiktok.trim(),
    };
    if (values.email && !EMAIL_RE.test(values.email)) next.email = "Enter a valid email address.";
    for (const [key, label] of [
      ["mapsUrl", "Map link"],
      ["instagram", "Instagram link"],
      ["facebook", "Facebook link"],
      ["tiktok", "TikTok link"],
    ] as const) {
      if (values[key] && !URL_RE.test(values[key])) next[key] = `${label} must start with https:// or http://.`;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const saved = await save(values, "Contact and social details saved.");
    if (saved) {
      setEmail(values.email);
      setPhone(values.phone);
      setWhatsapp(values.whatsapp);
      setAddress(values.address);
      setCity(values.city);
      setMapsUrl(values.mapsUrl);
      setInstagram(values.instagram);
      setFacebook(values.facebook);
      setTiktok(values.tiktok);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlerts notice={notice} message={message} />

      <FormSection title="Contact details" description="Shown in your website footer, contact section and on your booking confirmation.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="contact-email" className="admin-label">
              Email
            </label>
            <input
              id="contact-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="admin-input"
              placeholder="hello@yourstudio.com"
              maxLength={160}
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email ? <p className="admin-field-error">{errors.email}</p> : null}
          </div>
          <div>
            <label htmlFor="contact-phone" className="admin-label">
              Phone
            </label>
            <input
              id="contact-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="admin-input"
              placeholder="+383 44 123 456"
              maxLength={40}
              aria-invalid={Boolean(errors.phone)}
            />
            {errors.phone ? <p className="admin-field-error">{errors.phone}</p> : null}
          </div>
          <div>
            <label htmlFor="contact-whatsapp" className="admin-label">
              WhatsApp
            </label>
            <input
              id="contact-whatsapp"
              type="tel"
              value={whatsapp}
              onChange={(event) => setWhatsapp(event.target.value)}
              className="admin-input"
              placeholder="+383 44 123 456"
              maxLength={40}
              aria-invalid={Boolean(errors.whatsapp)}
            />
            {errors.whatsapp ? <p className="admin-field-error">{errors.whatsapp}</p> : null}
            <p className="admin-hint">Adds a “Chat on WhatsApp” button for customers.</p>
          </div>
          <div>
            <label htmlFor="contact-city" className="admin-label">
              City
            </label>
            <input
              id="contact-city"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              className="admin-input"
              placeholder="Prishtina"
              maxLength={100}
              aria-invalid={Boolean(errors.city)}
            />
            {errors.city ? <p className="admin-field-error">{errors.city}</p> : null}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="contact-address" className="admin-label">
              Street address
            </label>
            <input
              id="contact-address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              className="admin-input"
              placeholder="e.g. Rr. Garibaldi 12"
              maxLength={160}
              aria-invalid={Boolean(errors.address)}
            />
            {errors.address ? <p className="admin-field-error">{errors.address}</p> : null}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="contact-maps" className="admin-label">
              Google Maps link
            </label>
            <input
              id="contact-maps"
              type="url"
              value={mapsUrl}
              onChange={(event) => setMapsUrl(event.target.value)}
              className="admin-input"
              placeholder="https://maps.google.com/..."
              maxLength={500}
              aria-invalid={Boolean(errors.mapsUrl)}
            />
            {errors.mapsUrl ? <p className="admin-field-error">{errors.mapsUrl}</p> : null}
            <p className="admin-hint">Optional link behind “Get directions” on your website.</p>
          </div>
        </div>
      </FormSection>

      <FormSection title="Social media" description="Leave any field empty to hide that icon from your website.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="contact-instagram" className="admin-label">
              Instagram
            </label>
            <input
              id="contact-instagram"
              type="url"
              value={instagram}
              onChange={(event) => setInstagram(event.target.value)}
              className="admin-input"
              placeholder="https://instagram.com/yourstudio"
              maxLength={300}
              aria-invalid={Boolean(errors.instagram)}
            />
            {errors.instagram ? <p className="admin-field-error">{errors.instagram}</p> : null}
          </div>
          <div>
            <label htmlFor="contact-facebook" className="admin-label">
              Facebook
            </label>
            <input
              id="contact-facebook"
              type="url"
              value={facebook}
              onChange={(event) => setFacebook(event.target.value)}
              className="admin-input"
              placeholder="https://facebook.com/yourstudio"
              maxLength={300}
              aria-invalid={Boolean(errors.facebook)}
            />
            {errors.facebook ? <p className="admin-field-error">{errors.facebook}</p> : null}
          </div>
          <div>
            <label htmlFor="contact-tiktok" className="admin-label">
              TikTok
            </label>
            <input
              id="contact-tiktok"
              type="url"
              value={tiktok}
              onChange={(event) => setTiktok(event.target.value)}
              className="admin-input"
              placeholder="https://tiktok.com/@yourstudio"
              maxLength={300}
              aria-invalid={Boolean(errors.tiktok)}
            />
            {errors.tiktok ? <p className="admin-field-error">{errors.tiktok}</p> : null}
          </div>
        </div>
      </FormSection>

      <SaveRow saving={saving} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Hours & booking rules
// ---------------------------------------------------------------------------

interface DayHours {
  dayOfWeek: number;
  isClosed: boolean;
  openTime: string;
  closeTime: string;
}

function HoursTab({
  business,
  hours,
  closedDates,
}: {
  business: Business;
  hours: BusinessHours[];
  closedDates: ClosedDate[];
}) {
  const router = useRouter();
  const [days, setDays] = useState<DayHours[]>(() =>
    WEEKDAYS.map((day) => {
      const found = hours.find((entry) => entry.dayOfWeek === day.value);
      return {
        dayOfWeek: day.value,
        isClosed: found ? found.isClosed : day.value === 0,
        openTime: found?.openTime ?? "09:00",
        closeTime: found?.closeTime ?? "19:00",
      };
    }),
  );
  const [closed, setClosed] = useState<{ date: string; reason: string }[]>(() =>
    closedDates.map((entry) => ({ date: entry.date, reason: entry.reason })).sort((a, b) => a.date.localeCompare(b.date)),
  );
  const [newDate, setNewDate] = useState("");
  const [newReason, setNewReason] = useState("");
  const [closedError, setClosedError] = useState<string | null>(null);
  const [slotInterval, setSlotInterval] = useState(String(business.slotIntervalMinutes));
  const [maxAdvance, setMaxAdvance] = useState(String(business.maxAdvanceDays));
  const [minNotice, setMinNotice] = useState(String(business.minNoticeHours));
  const [autoConfirm, setAutoConfirm] = useState(business.autoConfirm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const slotOptions = useMemo(
    () => Array.from(new Set([10, 15, 20, 30, 45, 60, 90, 120, Number(business.slotIntervalMinutes)])).sort((a, b) => a - b),
    [business.slotIntervalMinutes],
  );

  const updateDay = (dayOfWeek: number, patch: Partial<DayHours>) => {
    setDays((prev) => prev.map((entry) => (entry.dayOfWeek === dayOfWeek ? { ...entry, ...patch } : entry)));
  };

  const addClosedDate = () => {
    const date = newDate.trim();
    const reason = newReason.trim();
    if (!isValidISODate(date)) {
      setClosedError("Choose a valid date to close.");
      return;
    }
    if (closed.some((entry) => entry.date === date)) {
      setClosedError("That date is already in the list.");
      return;
    }
    setClosedError(null);
    setClosed([...closed, { date, reason }].sort((a, b) => a.date.localeCompare(b.date)));
    setNewDate("");
    setNewReason("");
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice(null);
    setMessage(null);
    const next: Record<string, string> = {};

    for (const entry of days) {
      if (entry.isClosed) continue;
      if (!isValidTime(entry.openTime) || !isValidTime(entry.closeTime)) {
        next.hours = "Opening and closing times must use HH:MM.";
        break;
      }
      if (timeToMinutes(entry.openTime) >= timeToMinutes(entry.closeTime)) {
        next.hours = "Closing time must be later than opening time on every open day.";
        break;
      }
    }
    const interval = Number(slotInterval);
    const advance = Number(maxAdvance);
    const noticeHours = Number(minNotice);
    if (!Number.isInteger(interval) || interval < 5 || interval > 120) {
      next.slotIntervalMinutes = "Slot interval must be between 5 and 120 minutes.";
    }
    if (!Number.isInteger(advance) || advance < 1 || advance > 365) {
      next.maxAdvanceDays = "Advance booking window must be between 1 and 365 days.";
    }
    if (!Number.isInteger(noticeHours) || noticeHours < 0 || noticeHours > 72) {
      next.minNoticeHours = "Minimum notice must be between 0 and 72 hours.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    const result = await adminApi("/api/admin/business/schedule", {
      method: "PUT",
      body: {
        hours: days.map(({ dayOfWeek, isClosed, openTime, closeTime }) => ({
          dayOfWeek,
          isClosed,
          openTime,
          closeTime,
        })),
        closedDates: closed,
        slotIntervalMinutes: interval,
        maxAdvanceDays: advance,
        minNoticeHours: noticeHours,
        autoConfirm,
      },
    });
    setSaving(false);
    if (!result.ok) {
      setMessage(result.error.message);
      setErrors(result.error.fieldErrors ?? {});
      return;
    }
    setNotice("Opening hours and booking rules saved.");
    router.refresh();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlerts notice={notice} message={message} />

      <FormSection
        title="Weekly opening hours"
        description={`Regular opening hours shown on your website (${business.timezone}). Switch a day off to mark it as closed.`}
      >
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-cream">
          {days.map((entry) => {
            const day = WEEKDAYS.find((item) => item.value === entry.dayOfWeek) ?? WEEKDAYS[0];
            return (
              <div
                key={entry.dayOfWeek}
                className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4 sm:px-4"
              >
                <div className="flex w-36 shrink-0 items-center gap-2.5">
                  <Toggle
                    checked={!entry.isClosed}
                    onChange={(open) => updateDay(entry.dayOfWeek, { isClosed: !open })}
                    label={`${day.label} open`}
                  />
                  <span className={`text-sm font-bold ${entry.isClosed ? "text-taupe" : "text-ink"}`}>{day.label}</span>
                </div>
                {entry.isClosed ? (
                  <span className="text-xs font-semibold text-taupe">Closed all day</span>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={entry.openTime}
                      onChange={(event) => updateDay(entry.dayOfWeek, { openTime: event.target.value })}
                      className="admin-input !w-[7.25rem] !py-1.5 !text-xs"
                      aria-label={`${day.label} opening time`}
                    />
                    <span className="text-xs font-semibold text-taupe">to</span>
                    <input
                      type="time"
                      value={entry.closeTime}
                      onChange={(event) => updateDay(entry.dayOfWeek, { closeTime: event.target.value })}
                      className="admin-input !w-[7.25rem] !py-1.5 !text-xs"
                      aria-label={`${day.label} closing time`}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {errors.hours ? <p className="admin-field-error">{errors.hours}</p> : null}
      </FormSection>

      <FormSection
        title="Closed dates"
        description="Holidays or days away. Customers cannot book on these dates, even if the weekday is normally open."
      >
        <div className="rounded-xl border border-line bg-cream p-3 sm:p-4">
          {closed.length === 0 ? (
            <p className="text-xs text-taupe">No closed dates yet.</p>
          ) : (
            <ul className="mb-3 divide-y divide-line border-b border-line">
              {closed.map((entry) => (
                <li key={entry.date} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink">
                      {isValidISODate(entry.date) ? formatDateMedium(entry.date) : entry.date}{" "}
                      <span className="font-mono text-[0.68rem] font-medium text-taupe">{entry.date}</span>
                    </p>
                    {entry.reason ? <p className="truncate text-xs text-taupe">{entry.reason}</p> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => setClosed((prev) => prev.filter((item) => item.date !== entry.date))}
                    className="admin-btn admin-btn-ghost admin-btn-sm !text-danger"
                    aria-label={`Remove ${entry.date}`}
                  >
                    <IconTrash className="h-3.5 w-3.5" /> Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="sm:w-44">
              <label htmlFor="closed-date" className="admin-label">
                Date
              </label>
              <input
                id="closed-date"
                type="date"
                value={newDate}
                onChange={(event) => {
                  setNewDate(event.target.value);
                  setClosedError(null);
                }}
                className="admin-input"
              />
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor="closed-reason" className="admin-label">
                Reason <span className="font-medium text-taupe">(optional)</span>
              </label>
              <input
                id="closed-reason"
                value={newReason}
                onChange={(event) => setNewReason(event.target.value)}
                className="admin-input"
                placeholder="e.g. Public holiday"
                maxLength={100}
              />
            </div>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={addClosedDate}>
              <IconPlus className="h-4 w-4" /> Add date
            </button>
          </div>
          {closedError ? <p className="admin-field-error">{closedError}</p> : null}
          {errors.closedDates ? <p className="admin-field-error">{errors.closedDates}</p> : null}
          <p className="admin-hint">Remember to click “Save changes” below to store the list.</p>
        </div>
      </FormSection>

      <FormSection title="Booking rules" description="Control how customers can book online and whether new requests need your approval.">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="slot-interval" className="admin-label">
              Time slot interval
            </label>
            <select
              id="slot-interval"
              value={slotInterval}
              onChange={(event) => setSlotInterval(event.target.value)}
              className="admin-input"
            >
              {slotOptions.map((value) => (
                <option key={value} value={String(value)}>
                  Every {value} minutes
                </option>
              ))}
            </select>
            {errors.slotIntervalMinutes ? <p className="admin-field-error">{errors.slotIntervalMinutes}</p> : null}
            <p className="admin-hint">How often start times are offered.</p>
          </div>
          <div>
            <label htmlFor="max-advance" className="admin-label">
              Book up to (days ahead)
            </label>
            <input
              id="max-advance"
              type="number"
              min={1}
              max={365}
              step={1}
              value={maxAdvance}
              onChange={(event) => setMaxAdvance(event.target.value)}
              className="admin-input"
              aria-invalid={Boolean(errors.maxAdvanceDays)}
            />
            {errors.maxAdvanceDays ? <p className="admin-field-error">{errors.maxAdvanceDays}</p> : null}
            <p className="admin-hint">How far in advance customers can book.</p>
          </div>
          <div>
            <label htmlFor="min-notice" className="admin-label">
              Minimum notice (hours)
            </label>
            <input
              id="min-notice"
              type="number"
              min={0}
              max={72}
              step={1}
              value={minNotice}
              onChange={(event) => setMinNotice(event.target.value)}
              className="admin-input"
              aria-invalid={Boolean(errors.minNoticeHours)}
            />
            {errors.minNoticeHours ? <p className="admin-field-error">{errors.minNoticeHours}</p> : null}
            <p className="admin-hint">0 lets customers book the next available slot today.</p>
          </div>
        </div>

        <div className="flex items-start justify-between gap-4 rounded-xl border border-line bg-cream p-3 sm:p-4">
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">Automatically confirm online bookings</p>
            <p className="mt-0.5 text-xs leading-relaxed text-taupe">
              {autoConfirm
                ? "New online bookings are confirmed instantly and appear on your calendar as Confirmed."
                : "New online bookings wait in Pending until you confirm or reject them in Appointments."}
            </p>
          </div>
          <Toggle checked={autoConfirm} onChange={setAutoConfirm} label="Automatically confirm online bookings" />
        </div>
      </FormSection>

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-taupe">Existing bookings keep their times; new bookings follow these rules.</p>
        <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
          {saving ? <Spinner /> : <IconCheck className="h-4 w-4" />} Save changes
        </button>
      </div>
    </form>
  );
}
