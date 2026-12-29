"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { adminApi } from "@/components/admin/api";
import {
  AdminPageHeader,
  Alert,
  ConfirmDialog,
  DemoBadge,
  EmptyState,
  ImageUploadField,
  Modal,
  Spinner,
  Toggle,
} from "@/components/admin/ui";
import {
  IconCheck,
  IconClock,
  IconExternalLink,
  IconGlobe,
  IconMapPin,
  IconPalette,
  IconParking,
  IconPencil,
  IconPhone,
  IconPlus,
  IconSparkles,
  IconTrash,
} from "@/components/icons";
import { formatDateMedium, formatMoney, isValidISODate, isValidTime, timeToMinutes, weekdaysFor } from "@/lib/format";
import { useLang, useT } from "@/components/LangProvider";
import type { Translate } from "@/lib/i18n";
import type { Business, BusinessHours, ClosedDate, ParkingLocation } from "@/lib/types";

const TABS = [
  { id: "brand", labelSq: "Brandi & tema", labelEn: "Brand & theme", icon: IconPalette },
  { id: "home", labelSq: "Ballina", labelEn: "Homepage", icon: IconGlobe },
  { id: "about", labelSq: "Faqja Rreth nesh", labelEn: "About page", icon: IconSparkles },
  { id: "contact", labelSq: "Kontakti & rrjetet sociale", labelEn: "Contact & social", icon: IconPhone },
  { id: "location", labelSq: "Lokacioni & parkingu", labelEn: "Location & parking", icon: IconMapPin },
  { id: "hours", labelSq: "Orari & rezervimet", labelEn: "Hours & booking", icon: IconClock },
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

function colorFields(t: Translate): { key: keyof ThemeColors; label: string; hint: string }[] {
  return [
    { key: "themePrimary", label: t("Primare", "Primary"), hint: t("Butonat, lidhjet dhe theksimet", "Buttons, links and highlights") },
    { key: "themeAccent", label: t("Theksuese", "Accent"), hint: t("Etiketa të vogla dhe thekse dekorative", "Small labels and decorative accents") },
    { key: "themeBackground", label: t("Sfondi", "Background"), hint: t("Sfondi kryesor i faqes", "Main page background") },
    { key: "themeSurface", label: t("Sipërfaqja", "Surface"), hint: t("Kartat dhe panelet", "Cards and panels") },
    { key: "themeText", label: t("Teksti", "Text"), hint: t("Titujt dhe teksti kryesor", "Headings and body copy") },
    { key: "themeMuted", label: t("Teksti i zbehtë", "Muted text"), hint: t("Teksti dytësor dhe shënimet", "Secondary copy and captions") },
  ];
}

const THEME_PRESETS: {
  id: string;
  nameSq: string;
  nameEn: string;
  descriptionSq: string;
  descriptionEn: string;
  colors: ThemeColors;
}[] = [
  {
    id: "warm-beige",
    nameSq: "Bezhë e ngrohtë",
    nameEn: "Warm beige",
    descriptionSq: "Kafe e butë & krem — parazgjedhja e Studio Belle",
    descriptionEn: "Soft brown & cream — Studio Belle default",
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
    nameSq: "Kopsht ulliri",
    nameEn: "Olive garden",
    descriptionSq: "Ulliri i qetë & rëra — parazgjedhja e Lumière",
    descriptionEn: "Calm olive & sand — Lumière default",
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
    nameSq: "Trëndafil i butë",
    nameEn: "Blush rose",
    descriptionSq: "Trëndafil i pluhurosur & krem i lehtë për studio bukurie",
    descriptionEn: "Dusty rose & soft cream for beauty studios",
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
    nameSq: "Terrakotë",
    nameEn: "Terracotta",
    descriptionSq: "Argjilë e tokës & neutralë të ngrohur nga dielli",
    descriptionEn: "Earthy clay & sun-baked neutrals",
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
    nameSq: "Mesnatë & ar",
    nameEn: "Midnight gold",
    descriptionSq: "Qymyr & ar i fërkuar, i pastër dhe modern",
    descriptionEn: "Charcoal & brushed gold, clean and modern",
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
    nameSq: "Oqean i qetë",
    nameEn: "Ocean calm",
    descriptionSq: "Teal i thellë & blu e mjegullt për një ndjenjë të freskët",
    descriptionEn: "Deep teal & misty blue for a fresh feel",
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
const COORDINATE_RE = /^[+-]?\d{1,3}(\.\d+)?$/;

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
  parking,
}: {
  business: Business;
  hours: BusinessHours[];
  closedDates: ClosedDate[];
  parking: ParkingLocation[];
}) {
  const t = useT();
  const [tab, setTab] = useState<TabId>("brand");

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={t("Faqja", "Website")}
        title={t("Personalizoni faqen tuaj", "Customize your website")}
        description={t(
          "Brandingu, historia e ballinës, të dhënat e kontaktit, orari i punës dhe rregullat e rezervimit — të gjitha pa kod. Ndryshimet dalin menjëherë në faqen tuaj publike sapo t'i ruani.",
          "Branding, homepage story, contact details, opening hours and booking rules — all without code. Changes go live on your public website as soon as you save.",
        )}
        actions={
          <a
            href={`/b/${business.slug}`}
            target="_blank"
            rel="noreferrer"
            className="admin-btn admin-btn-secondary"
          >
            <IconExternalLink className="h-4 w-4" /> {t("Shiko faqen", "View website")}
          </a>
        }
      />

      {business.isDemo ? (
        <Alert tone="info">
          {t(
            "Kjo hapësirë u mbush me përmbajtje demo. Çdo gjë që ndryshoni këtu ruhet për biznesin tuaj dhe zëvendëson kopjen demo në faqen tuaj publike.",
            "This workspace was seeded with demo content. Anything you edit here is saved to your business and replaces the demo copy on your public page.",
          )}
        </Alert>
      ) : null}

      <div
        role="tablist"
        aria-label={t("Seksionet e faqes", "Website sections")}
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
              {t(item.labelSq, item.labelEn)}
            </button>
          );
        })}
      </div>

      <div id="website-tab-panel" role="tabpanel" aria-labelledby={`website-tab-${tab}`} className="admin-card p-4 sm:p-6">
        {tab === "brand" ? <BrandTab business={business} /> : null}
        {tab === "home" ? <HomeTab business={business} /> : null}
        {tab === "about" ? <AboutTab business={business} /> : null}
        {tab === "contact" ? <ContactTab business={business} /> : null}
        {tab === "location" ? <LocationTab business={business} parking={parking} /> : null}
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
  label,
  hint,
}: {
  saving: boolean;
  label?: string;
  hint?: string;
}) {
  const t = useT();
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-taupe">
        {hint ?? t("Ndryshimet shfaqen në faqen tuaj publike menjëherë pas ruajtjes.", "Changes appear on your public website right after saving.")}
      </p>
      <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
        {saving ? <Spinner /> : <IconCheck className="h-4 w-4" />} {label ?? t("Ruaj ndryshimet", "Save changes")}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Brand & theme
// ---------------------------------------------------------------------------

function BrandTab({ business }: { business: Business }) {
  const t = useT();
  const fields = colorFields(t);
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
        fields.every(({ key }) => preset.colors[key].toLowerCase() === colors[key].trim().toLowerCase()),
      )?.id ?? null,
    [colors, fields],
  );

  const setColor = (key: keyof ThemeColors, value: string) => {
    setColors((prev) => ({ ...prev, [key]: value }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    const trimmedName = name.trim();
    if (trimmedName.length < 2) next.name = t("Emri i biznesit duhet të ketë të paktën 2 karaktere.", "Business name must be at least 2 characters.");
    for (const field of fields) {
      if (!HEX_RE.test(colors[field.key].trim())) {
        next[field.key] = t(
          `${field.label} duhet të jetë një ngjyrë hex me 6 shifra si #5b4636.`,
          `${field.label} must be a 6-digit hex colour like #5b4636.`,
        );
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
      t("Brandi dhe tema u ruajtën. Faqja juaj tani përdor këto cilësime.", "Brand and theme saved. Your website now uses these settings."),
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
        title={t("Identiteti", "Identity")}
        description={t(
          "Emri i biznesit dhe lloji i studios shfaqen në kokë, në fund dhe në titujt e faqeve.",
          "Your business name and studio type appear in the header, footer and page titles.",
        )}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="site-name" className="admin-label">
              {t("Emri i biznesit", "Business name")} <span className="text-danger">*</span>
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
              {t("Lloji i studios", "Studio type")}
            </label>
            <input
              id="site-type"
              value={businessType}
              onChange={(event) => setBusinessType(event.target.value)}
              className="admin-input"
              placeholder={t("p.sh. Studio thonjve dhe flokëve", "e.g. Nail & Hair Studio")}
              maxLength={80}
              aria-invalid={Boolean(errors.businessType)}
            />
            {errors.businessType ? <p className="admin-field-error">{errors.businessType}</p> : null}
            <p className="admin-hint">{t("Shfaqet pranë emrit tuaj në të gjithë faqen.", "Shown next to your name across the website.")}</p>
          </div>
        </div>
      </FormSection>

      <FormSection
        title={t("Imazhet", "Imagery")}
        description={t(
          "Logoja shfaqet në kokë dhe në fund. Fotoja kryesore qëndron pas titullit të ballinës, dhe fotoja e faqes Rreth nesh ilustron historinë tuaj.",
          "Logo appears in the header and footer. The hero photo sits behind your homepage headline, and the About photo illustrates your story.",
        )}
      >
        <div className="space-y-4">
          <ImageUploadField
            label="Logo"
            value={logoImage}
            onChange={setLogoImage}
            error={errors.logoImage}
            previewClassName="h-28 w-28"
            rounded="rounded-2xl"
            hint={t(
              "JPG, PNG ose WebP katror deri në 4 MB. Pa logo, shfaqim inicialet tuaja në një rreth.",
              "Square JPG, PNG or WebP up to 4 MB. Without a logo we show your initials in a circle.",
            )}
          />
          <ImageUploadField
            label={t("Fotoja kryesore e ballinës", "Homepage hero photo")}
            value={heroImage}
            onChange={setHeroImage}
            error={errors.heroImage}
            previewClassName="h-40 w-full"
            hint={t(
              "Foto e gjerë horizontale (JPG, PNG ose WebP deri në 4 MB) — studioja, ekipi ose puna juaj ikonike.",
              "Wide landscape photo (JPG, PNG or WebP up to 4 MB) — your studio, team or signature work.",
            )}
          />
          <ImageUploadField
            label={t("Fotoja e faqes Rreth nesh", "About page photo")}
            value={aboutImage}
            onChange={setAboutImage}
            error={errors.aboutImage}
            previewClassName="h-40 w-full"
            hint={t(
              "Foto vertikale ose katrore (JPG, PNG ose WebP deri në 4 MB) që shfaqet pranë historisë tuaj.",
              "Portrait or square photo (JPG, PNG or WebP up to 4 MB) shown beside your story.",
            )}
          />
        </div>
      </FormSection>

      <FormSection
        title={t("Paleta e ngjyrave", "Colour palette")}
        description={t(
          "Zgjidhni një paletë të gatshme ose rregulloni çdo ngjyrë. Ngjyrat ruhen për biznes dhe zbatohen në të gjithë faqen tuaj.",
          "Pick a ready-made palette or fine-tune each colour. Colours are stored per business and applied across your whole website.",
        )}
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
                  <span className="block truncate text-xs font-bold text-ink">{t(preset.nameSq, preset.nameEn)}</span>
                  <span className="block truncate text-[0.68rem] text-taupe">{t(preset.descriptionSq, preset.descriptionEn)}</span>
                </span>
                {active ? <IconCheck className="h-4 w-4 shrink-0 text-espresso" /> : null}
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {fields.map((field) => (
            <div key={field.key} className="rounded-xl border border-line bg-linen/60 p-3">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={pickerValue(colors[field.key])}
                  onChange={(event) => setColor(field.key, event.target.value)}
                  className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-line-strong bg-cream p-0.5"
                  aria-label={t(`${field.label}: zgjidhësi i ngjyrave`, `${field.label} colour picker`)}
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
                  aria-label={t(`${field.label}: vlera hex`, `${field.label} hex value`)}
                  aria-invalid={Boolean(errors[field.key])}
                />
              </div>
              {errors[field.key] ? <p className="admin-field-error">{errors[field.key]}</p> : null}
            </div>
          ))}
        </div>
      </FormSection>

      <FormSection
        title={t("Parapamja në kohë reale", "Live preview")}
        description={t(
          "Një vështrim i shpejtë se si kombinohen ngjyrat, emri dhe çmimet në faqen publike.",
          "A quick look at how your colours, name and prices are combined on the public site.",
        )}
      >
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
  const t = useT();
  const lang = useLang();
  const style = {
    "--p": pickerValue(colors.themePrimary),
    "--a": pickerValue(colors.themeAccent),
    "--bg": pickerValue(colors.themeBackground),
    "--surface": pickerValue(colors.themeSurface),
    "--text": pickerValue(colors.themeText),
    "--muted": pickerValue(colors.themeMuted),
  } as CSSProperties;

  const samples = [
    { title: t("Manikyr ikonik", "Signature Manicure"), price: 2500, duration: "45 min" },
    { title: t("Prerje & stilim", "Cut & Finish"), price: 3500, duration: "60 min" },
    { title: t("Trajtim fytyre shkëlqyes", "Glow Facial"), price: 4500, duration: "50 min" },
  ];

  return (
    <div style={style} className="overflow-hidden rounded-2xl border border-line" aria-hidden="true">
      <div style={{ background: "var(--bg)", color: "var(--text)" }} className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p style={{ color: "var(--a)" }} className="text-[0.6rem] font-bold tracking-[0.18em] uppercase">
              {businessType || t("Studioja juaj", "Your studio")}
            </p>
            <p className="font-serif text-xl leading-tight font-semibold">{name || t("Emri i biznesit tuaj", "Your business name")}</p>
          </div>
          <span
            style={{ background: "var(--p)", color: "#ffffff" }}
            className="rounded-full px-3.5 py-1.5 text-[0.68rem] font-bold"
          >
            {t("Rezervo tani", "Book now")}
          </span>
        </div>
        <p style={{ color: "var(--muted)" }} className="mt-2 text-xs leading-relaxed">
          {tagline || t("Slogani juaj shfaqet këtu.", "Your tagline appears here.")}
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
                {formatMoney(sample.price, currency, lang)}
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
  const t = useT();
  const { errors, setErrors, message, notice, saving, save } = useProfileSave();
  const [heroEyebrow, setHeroEyebrow] = useState(business.heroEyebrow);
  const [heroTitle, setHeroTitle] = useState(business.heroTitle);
  const [tagline, setTagline] = useState(business.tagline);
  const [intro, setIntro] = useState(business.intro);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    const trimmedTitle = heroTitle.trim();
    if (trimmedTitle.length > 0 && trimmedTitle.length < 4) {
      next.heroTitle = t("Titulli është shumë i shkurtër.", "Headline is too short.");
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const saved = await save(
      {
        heroEyebrow: heroEyebrow.trim(),
        heroTitle: trimmedTitle,
        tagline: tagline.trim(),
        intro: intro.trim(),
      },
      t("Përmbajtja e ballinës u ruajt.", "Homepage content saved."),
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
        title={t("Seksioni kryesor", "Hero section")}
        description={t(
          "Gjëja e parë që klientët lexojnë në krye të ballinës tuaj.",
          "The first thing customers read at the top of your homepage.",
        )}
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="home-eyebrow" className="admin-label">
              {t("Rreshti i sipërm", "Eyebrow line")}
            </label>
            <input
              id="home-eyebrow"
              value={heroEyebrow}
              onChange={(event) => setHeroEyebrow(event.target.value)}
              className="admin-input"
              placeholder={t("p.sh. Studio thonjve & flokëve · Prishtinë", "e.g. Nail & Hair Studio · Prishtina")}
              maxLength={120}
              aria-invalid={Boolean(errors.heroEyebrow)}
            />
            {errors.heroEyebrow ? <p className="admin-field-error">{errors.heroEyebrow}</p> : null}
            <p className="admin-hint">
              {t(
                "Rresht i vogël me shkronja të mëdha që shfaqet mbi titullin tuaj kryesor.",
                "Small uppercase line shown above your main headline.",
              )}
            </p>
          </div>
          <div>
            <label htmlFor="home-title" className="admin-label">
              {t("Titulli kryesor", "Main headline")}
            </label>
            <input
              id="home-title"
              value={heroTitle}
              onChange={(event) => setHeroTitle(event.target.value)}
              className="admin-input"
              placeholder={t("p.sh. Thonj të bukur. Flokë pa mundim.", "e.g. Beautiful nails. Effortless hair.")}
              maxLength={140}
              aria-invalid={Boolean(errors.heroTitle)}
            />
            {errors.heroTitle ? <p className="admin-field-error">{errors.heroTitle}</p> : null}
            <p className="admin-hint">
              {t(
                "Titulli i madh me shkronja serif në ballinë. Lëreni bosh për të përdorur emrin e biznesit.",
                "The large serif headline on your homepage. Leave empty to use your business name.",
              )}
            </p>
          </div>
          <div>
            <label htmlFor="home-tagline" className="admin-label">
              {t("Slogani", "Tagline")}
            </label>
            <input
              id="home-tagline"
              value={tagline}
              onChange={(event) => setTagline(event.target.value)}
              className="admin-input"
              placeholder={t("Një fjali e shkurtër që përmbledh studion tuaj", "One short sentence that sums up your studio")}
              maxLength={160}
              aria-invalid={Boolean(errors.tagline)}
            />
            {errors.tagline ? <p className="admin-field-error">{errors.tagline}</p> : null}
            <p className="admin-hint">
              {t(
                "Shfaqet nën emrin e biznesit në kokë, në seksionin kryesor dhe në fund.",
                "Shown under your business name in the header, hero and footer.",
              )}
            </p>
          </div>
        </div>
      </FormSection>

      <FormSection
        title={t("Hyrja", "Introduction")}
        description={t(
          "Një paragraf miqësor që shfaqet në ballinë menjëherë nën seksionin kryesor dhe në parapamjen e faqes Rreth nesh.",
          "A friendly paragraph shown on your homepage right below the hero and in the About preview.",
        )}
      >
        <div>
          <label htmlFor="home-intro" className="admin-label">
            {t("Hyrja e ballinës", "Homepage introduction")}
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
          <p className="admin-hint">
            {t(
              `${intro.length}/800 karaktere — dy ose tre fjali funksionojnë më mirë.`,
              `${intro.length}/800 characters — two or three sentences work best.`,
            )}
          </p>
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
  const t = useT();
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
      t("Përmbajtja e faqes Rreth nesh u ruajt.", "About page content saved."),
    );
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlerts notice={notice} message={message} />

      <FormSection
        title={t("Historia jonë", "Our story")}
        description={t(
          "Tregojuni klientëve kush jeni dhe çfarë e bën studion tuaj të veçantë.",
          "Tell customers who you are and what makes your studio special.",
        )}
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="about-title" className="admin-label">
              {t("Titulli i faqes Rreth nesh", "About page heading")}
            </label>
            <input
              id="about-title"
              value={aboutTitle}
              onChange={(event) => setAboutTitle(event.target.value)}
              className="admin-input"
              placeholder={t("p.sh. Një studio e ndërtuar rreth jush", "e.g. A studio built around you")}
              maxLength={160}
              aria-invalid={Boolean(errors.aboutTitle)}
            />
            {errors.aboutTitle ? <p className="admin-field-error">{errors.aboutTitle}</p> : null}
          </div>
          <div>
            <label htmlFor="about-text" className="admin-label">
              {t("Historia kryesore", "Main story")}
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
            <p className="admin-hint">
              {t(
                "Kush jeni, si filloi studioja dhe çfarë mund të presin klientët. Përdorni rreshta bosh për të ndarë paragrafët.",
                "Who you are, how the studio started and what customers can expect. Use blank lines to separate paragraphs.",
              )}
            </p>
          </div>
        </div>
      </FormSection>

      <FormSection
        title={t("Qasja & përvoja", "Approach & experience")}
        description={t(
          "Dy blloqe mbështetëse që shfaqen pranë historisë tuaj në faqen Rreth nesh.",
          "Two supporting blocks shown alongside your story on the About page.",
        )}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label htmlFor="about-philosophy" className="admin-label">
              {t("Filozofia", "Philosophy")}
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
            <p className="admin-hint">
              {t("Qasja juaj ndaj bukurisë, higjienës dhe kujdesit.", "Your approach to beauty, hygiene and care.")}
            </p>
          </div>
          <div>
            <label htmlFor="about-experience" className="admin-label">
              {t("Përvoja & ekipi", "Experience & team")}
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
            <p className="admin-hint">
              {t(
                "Vitet e përvojës, kualifikimet, produktet në të cilat besoni.",
                "Years of experience, qualifications, products you trust.",
              )}
            </p>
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
  const t = useT();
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
    if (values.email && !EMAIL_RE.test(values.email)) next.email = t("Shkruani një adresë email të vlefshme.", "Enter a valid email address.");
    for (const [key, label] of [
      ["mapsUrl", t("Lidhja e hartës", "Map link")],
      ["instagram", t("Lidhja e Instagramit", "Instagram link")],
      ["facebook", t("Lidhja e Facebook", "Facebook link")],
      ["tiktok", t("Lidhja e TikTok", "TikTok link")],
    ] as const) {
      if (values[key] && !URL_RE.test(values[key])) {
        next[key] = t(`${label} duhet të fillojë me https:// ose http://.`, `${label} must start with https:// or http://.`);
      }
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const saved = await save(values, t("Të dhënat e kontaktit dhe rrjetet sociale u ruajtën.", "Contact and social details saved."));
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

      <FormSection
        title={t("Të dhënat e kontaktit", "Contact details")}
        description={t(
          "Shfaqen në fundin e faqes, në seksionin e kontaktit dhe në konfirmimin e rezervimit.",
          "Shown in your website footer, contact section and on your booking confirmation.",
        )}
      >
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
              {t("Telefoni", "Phone")}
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
            <p className="admin-hint">
              {t("Shton një buton “Bisedoni në WhatsApp” për klientët.", "Adds a “Chat on WhatsApp” button for customers.")}
            </p>
          </div>
          <div>
            <label htmlFor="contact-city" className="admin-label">
              {t("Qyteti", "City")}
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
              {t("Adresa e rrugës", "Street address")}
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
              {t("Lidhja e Google Maps", "Google Maps link")}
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
            <p className="admin-hint">
              {t("Lidhje opsionale pas “Merr udhëzimet” në faqen tuaj.", "Optional link behind “Get directions” on your website.")}
            </p>
          </div>
        </div>
      </FormSection>

      <FormSection
        title={t("Rrjetet sociale", "Social media")}
        description={t("Lëreni çdo fushë bosh për të fshehur atë ikonë nga faqja juaj.", "Leave any field empty to hide that icon from your website.")}
      >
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
  const t = useT();
  const lang = useLang();
  const weekdayOptions = weekdaysFor(lang);
  const router = useRouter();
  const [days, setDays] = useState<DayHours[]>(() =>
    weekdayOptions.map((day) => {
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
      setClosedError(t("Zgjidhni një datë të vlefshme për mbyllje.", "Choose a valid date to close."));
      return;
    }
    if (closed.some((entry) => entry.date === date)) {
      setClosedError(t("Ajo datë është tashmë në listë.", "That date is already in the list."));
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
        next.hours = t("Oraret e hapjes dhe mbylljes duhet të jenë në formatin HH:MM.", "Opening and closing times must use HH:MM.");
        break;
      }
      if (timeToMinutes(entry.openTime) >= timeToMinutes(entry.closeTime)) {
        next.hours = t(
          "Ora e mbylljes duhet të jetë pas orës së hapjes në çdo ditë të hapur.",
          "Closing time must be later than opening time on every open day.",
        );
        break;
      }
    }
    const interval = Number(slotInterval);
    const advance = Number(maxAdvance);
    const noticeHours = Number(minNotice);
    if (!Number.isInteger(interval) || interval < 5 || interval > 120) {
      next.slotIntervalMinutes = t("Intervali i orareve duhet të jetë midis 5 dhe 120 minutash.", "Slot interval must be between 5 and 120 minutes.");
    }
    if (!Number.isInteger(advance) || advance < 1 || advance > 365) {
      next.maxAdvanceDays = t("Afati i rezervimit paraprak duhet të jetë midis 1 dhe 365 ditësh.", "Advance booking window must be between 1 and 365 days.");
    }
    if (!Number.isInteger(noticeHours) || noticeHours < 0 || noticeHours > 72) {
      next.minNoticeHours = t("Njoftimi minimal duhet të jetë midis 0 dhe 72 orësh.", "Minimum notice must be between 0 and 72 hours.");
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
    setNotice(t("Orari i punës dhe rregullat e rezervimit u ruajtën.", "Opening hours and booking rules saved."));
    router.refresh();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlerts notice={notice} message={message} />

      <FormSection
        title={t("Orari javor i punës", "Weekly opening hours")}
        description={t(
          `Orari i rregullt i shfaqur në faqen tuaj (${business.timezone}). Fikni një ditë për ta shënuar si të mbyllur.`,
          `Regular opening hours shown on your website (${business.timezone}). Switch a day off to mark it as closed.`,
        )}
      >
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-cream">
          {days.map((entry) => {
            const day = weekdayOptions.find((item) => item.value === entry.dayOfWeek) ?? weekdayOptions[0];
            return (
              <div
                key={entry.dayOfWeek}
                className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4 sm:px-4"
              >
                <div className="flex w-36 shrink-0 items-center gap-2.5">
                  <Toggle
                    checked={!entry.isClosed}
                    onChange={(open) => updateDay(entry.dayOfWeek, { isClosed: !open })}
                    label={t(`${day.label}: hapur`, `${day.label} open`)}
                  />
                  <span className={`text-sm font-bold ${entry.isClosed ? "text-taupe" : "text-ink"}`}>{day.label}</span>
                </div>
                {entry.isClosed ? (
                  <span className="text-xs font-semibold text-taupe">{t("Mbyllur gjatë gjithë ditës", "Closed all day")}</span>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={entry.openTime}
                      onChange={(event) => updateDay(entry.dayOfWeek, { openTime: event.target.value })}
                      className="admin-input !w-[7.25rem] !py-1.5 !text-xs"
                      aria-label={t(`${day.label}: ora e hapjes`, `${day.label} opening time`)}
                    />
                    <span className="text-xs font-semibold text-taupe">{t("deri", "to")}</span>
                    <input
                      type="time"
                      value={entry.closeTime}
                      onChange={(event) => updateDay(entry.dayOfWeek, { closeTime: event.target.value })}
                      className="admin-input !w-[7.25rem] !py-1.5 !text-xs"
                      aria-label={t(`${day.label}: ora e mbylljes`, `${day.label} closing time`)}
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
        title={t("Datat e mbyllura", "Closed dates")}
        description={t(
          "Pushime ose ditë mungese. Klientët nuk mund të rezervojnë në këto data, edhe nëse dita e javës është normalisht e hapur.",
          "Holidays or days away. Customers cannot book on these dates, even if the weekday is normally open.",
        )}
      >
        <div className="rounded-xl border border-line bg-cream p-3 sm:p-4">
          {closed.length === 0 ? (
            <p className="text-xs text-taupe">{t("Ende pa data të mbyllura.", "No closed dates yet.")}</p>
          ) : (
            <ul className="mb-3 divide-y divide-line border-b border-line">
              {closed.map((entry) => (
                <li key={entry.date} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink">
                      {isValidISODate(entry.date) ? formatDateMedium(entry.date, lang) : entry.date}{" "}
                      <span className="font-mono text-[0.68rem] font-medium text-taupe">{entry.date}</span>
                    </p>
                    {entry.reason ? <p className="truncate text-xs text-taupe">{entry.reason}</p> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => setClosed((prev) => prev.filter((item) => item.date !== entry.date))}
                    className="admin-btn admin-btn-ghost admin-btn-sm !text-danger"
                    aria-label={t(`Hiq ${entry.date}`, `Remove ${entry.date}`)}
                  >
                    <IconTrash className="h-3.5 w-3.5" /> {t("Hiq", "Remove")}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="sm:w-44">
              <label htmlFor="closed-date" className="admin-label">
                {t("Data", "Date")}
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
                {t("Arsyeja", "Reason")} <span className="font-medium text-taupe">{t("(opsionale)", "(optional)")}</span>
              </label>
              <input
                id="closed-reason"
                value={newReason}
                onChange={(event) => setNewReason(event.target.value)}
                className="admin-input"
                placeholder={t("p.sh. Festë publike", "e.g. Public holiday")}
                maxLength={100}
              />
            </div>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={addClosedDate}>
              <IconPlus className="h-4 w-4" /> {t("Shto datën", "Add date")}
            </button>
          </div>
          {closedError ? <p className="admin-field-error">{closedError}</p> : null}
          {errors.closedDates ? <p className="admin-field-error">{errors.closedDates}</p> : null}
          <p className="admin-hint">
            {t(
              "Mos harroni të klikoni “Ruaj ndryshimet” më poshtë për të ruajtur listën.",
              "Remember to click “Save changes” below to store the list.",
            )}
          </p>
        </div>
      </FormSection>

      <FormSection
        title={t("Rregullat e rezervimit", "Booking rules")}
        description={t(
          "Kontrolloni si klientët mund të rezervojnë online dhe nëse kërkesat e reja kanë nevojë për miratimin tuaj.",
          "Control how customers can book online and whether new requests need your approval.",
        )}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="slot-interval" className="admin-label">
              {t("Intervali i orareve", "Time slot interval")}
            </label>
            <select
              id="slot-interval"
              value={slotInterval}
              onChange={(event) => setSlotInterval(event.target.value)}
              className="admin-input"
            >
              {slotOptions.map((value) => (
                <option key={value} value={String(value)}>
                  {t(`Çdo ${value} minuta`, `Every ${value} minutes`)}
                </option>
              ))}
            </select>
            {errors.slotIntervalMinutes ? <p className="admin-field-error">{errors.slotIntervalMinutes}</p> : null}
            <p className="admin-hint">{t("Sa shpesh ofrohen oraret e fillimit.", "How often start times are offered.")}</p>
          </div>
          <div>
            <label htmlFor="max-advance" className="admin-label">
              {t("Rezervim deri në (ditë përpara)", "Book up to (days ahead)")}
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
            <p className="admin-hint">{t("Sa larg përpara mund të rezervojnë klientët.", "How far in advance customers can book.")}</p>
          </div>
          <div>
            <label htmlFor="min-notice" className="admin-label">
              {t("Njoftimi minimal (orë)", "Minimum notice (hours)")}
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
            <p className="admin-hint">
              {t("0 i lejon klientët të rezervojnë orarin e parë të lirë sot.", "0 lets customers book the next available slot today.")}
            </p>
          </div>
        </div>

        <div className="flex items-start justify-between gap-4 rounded-xl border border-line bg-cream p-3 sm:p-4">
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">{t("Konfirmo automatikisht rezervimet online", "Automatically confirm online bookings")}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-taupe">
              {autoConfirm
                ? t(
                    "Rezervimet e reja online konfirmohen menjëherë dhe shfaqen në kalendarin tuaj si të Konfirmuara.",
                    "New online bookings are confirmed instantly and appear on your calendar as Confirmed.",
                  )
                : t(
                    "Rezervimet e reja online presin si Në pritje derisa t'i konfirmoni ose refuzoni te Takimet.",
                    "New online bookings wait in Pending until you confirm or reject them in Appointments.",
                  )}
            </p>
          </div>
          <Toggle
            checked={autoConfirm}
            onChange={setAutoConfirm}
            label={t("Konfirmo automatikisht rezervimet online", "Automatically confirm online bookings")}
          />
        </div>
      </FormSection>

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-taupe">
          {t(
            "Rezervimet ekzistuese mbajnë oraret e tyre; rezervimet e reja ndjekin këto rregulla.",
            "Existing bookings keep their times; new bookings follow these rules.",
          )}
        </p>
        <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
          {saving ? <Spinner /> : <IconCheck className="h-4 w-4" />} {t("Ruaj ndryshimet", "Save changes")}
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Location & parking
// ---------------------------------------------------------------------------

function LocationTab({ business, parking }: { business: Business; parking: ParkingLocation[] }) {
  const t = useT();
  const router = useRouter();
  const { errors, setErrors, message, notice, saving, save } = useProfileSave();
  const [address, setAddress] = useState(business.address);
  const [city, setCity] = useState(business.city);
  const [lat, setLat] = useState(business.locationLat === null ? "" : String(business.locationLat));
  const [lng, setLng] = useState(business.locationLng === null ? "" : String(business.locationLng));
  const [locationImage, setLocationImage] = useState(business.locationImage);
  const [locationNotes, setLocationNotes] = useState(business.locationNotes);
  const [privateParking, setPrivateParking] = useState(business.privateParking);
  const [privateParkingSpaces, setPrivateParkingSpaces] = useState(
    business.privateParkingSpaces === null ? "" : String(business.privateParkingSpaces),
  );
  const [privateParkingNotes, setPrivateParkingNotes] = useState(business.privateParkingNotes);

  const [modal, setModal] = useState<{ item: ParkingLocation | null } | null>(null);
  const [confirmItem, setConfirmItem] = useState<ParkingLocation | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [parkingNotice, setParkingNotice] = useState<string | null>(null);
  const [parkingError, setParkingError] = useState<string | null>(null);

  const afterParkingChange = (next: string) => {
    setParkingNotice(next);
    setParkingError(null);
    router.refresh();
  };

  const deleteParking = async (spot: ParkingLocation) => {
    setConfirmBusy(true);
    setConfirmError(null);
    const result = await adminApi(`/api/admin/parking/${spot.id}`, { method: "DELETE" });
    setConfirmBusy(false);
    if (!result.ok) {
      setConfirmError(result.error.message);
      return;
    }
    setConfirmItem(null);
    afterParkingChange(t(`Parkingu “${spot.name}” u fshi.`, `Deleted parking “${spot.name}”.`));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    const latText = lat.trim();
    const lngText = lng.trim();
    const latMessage = t("Shkruani një gjerësi gjeografike të vlefshme mes -90 dhe 90.", "Enter a valid latitude between -90 and 90.");
    const lngMessage = t("Shkruani një gjatësi gjeografike të vlefshme mes -180 dhe 180.", "Enter a valid longitude between -180 and 180.");

    if (latText) {
      const latValue = Number(latText);
      if (!COORDINATE_RE.test(latText) || !Number.isFinite(latValue) || latValue < -90 || latValue > 90) next.locationLat = latMessage;
    }
    if (lngText) {
      const lngValue = Number(lngText);
      if (!COORDINATE_RE.test(lngText) || !Number.isFinite(lngValue) || lngValue < -180 || lngValue > 180) next.locationLng = lngMessage;
    }
    if (latText && !lngText) {
      next.locationLng = t("Shkruani edhe gjatësinë gjeografike, ose lërini të dyja bosh.", "Enter the longitude too, or leave both empty.");
    }
    if (!latText && lngText) {
      next.locationLat = t("Shkruani edhe gjerësinë gjeografike, ose lërini të dyja bosh.", "Enter the latitude too, or leave both empty.");
    }

    const spacesText = privateParkingSpaces.trim();
    if (spacesText !== "") {
      const parsed = Number(spacesText);
      if (!/^\d{1,3}$/.test(spacesText) || !Number.isInteger(parsed) || parsed < 0 || parsed > 500) {
        next.privateParkingSpaces = t("Numri i vendeve të parkimit duhet të jetë mes 0 dhe 500.", "Number of parking spaces must be between 0 and 500.");
      }
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const payload = {
      address: address.trim(),
      city: city.trim(),
      locationLat: latText,
      locationLng: lngText,
      locationImage,
      locationNotes: locationNotes.trim(),
      privateParking,
      privateParkingSpaces: spacesText,
      privateParkingNotes: privateParkingNotes.trim(),
    };
    const saved = await save(payload, t("Lokacioni dhe të dhënat e parkingut u ruajtën.", "Location and parking details saved."));
    if (saved) {
      setAddress(payload.address);
      setCity(payload.city);
      setLat(latText);
      setLng(lngText);
      setLocationNotes(payload.locationNotes);
      setPrivateParkingSpaces(spacesText);
      setPrivateParkingNotes(payload.privateParkingNotes);
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={submit} noValidate className="space-y-6">
        <FormAlerts notice={notice} message={message} />

        <FormSection
          title={t("Adresa e studios", "Studio address")}
          description={t(
            "Shfaqet në faqen “Gjej nesh”, në fundin e faqes dhe në drejtimet e Google Maps.",
            "Shown on the Find us page, in your website footer and in Google Maps directions.",
          )}
        >
          <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
            <div>
              <label htmlFor="location-address" className="admin-label">
                {t("Adresa e rrugës", "Street address")}
              </label>
              <input
                id="location-address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                className="admin-input"
                placeholder="e.g. Rr. Garibaldi 24"
                maxLength={160}
                aria-invalid={Boolean(errors.address)}
              />
              {errors.address ? <p className="admin-field-error">{errors.address}</p> : null}
            </div>
            <div>
              <label htmlFor="location-city" className="admin-label">
                {t("Qyteti", "City")}
              </label>
              <input
                id="location-city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                className="admin-input"
                placeholder="Prishtina"
                maxLength={100}
                aria-invalid={Boolean(errors.city)}
              />
              {errors.city ? <p className="admin-field-error">{errors.city}</p> : null}
            </div>
          </div>
        </FormSection>

        <FormSection
          title={t("Koordinatat e hartës", "Map coordinates")}
          description={t(
            "Gjerësia dhe gjatësia gjeografike e studios nga Google Maps ose OpenStreetMap. Lërini të dyja bosh për të fshehur hartën interaktive.",
            "The studio’s latitude and longitude from Google Maps or OpenStreetMap. Leave both empty to hide the interactive map.",
          )}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="location-lat" className="admin-label">
                {t("Gjerësia gjeografike (lat)", "Latitude (lat)")}
              </label>
              <input
                id="location-lat"
                inputMode="decimal"
                value={lat}
                onChange={(event) => setLat(event.target.value)}
                className="admin-input"
                placeholder="42.6594417"
                maxLength={12}
                aria-invalid={Boolean(errors.locationLat)}
              />
              {errors.locationLat ? <p className="admin-field-error">{errors.locationLat}</p> : null}
            </div>
            <div>
              <label htmlFor="location-lng" className="admin-label">
                {t("Gjatësia gjeografike (lng)", "Longitude (lng)")}
              </label>
              <input
                id="location-lng"
                inputMode="decimal"
                value={lng}
                onChange={(event) => setLng(event.target.value)}
                className="admin-input"
                placeholder="21.1591727"
                maxLength={13}
                aria-invalid={Boolean(errors.locationLng)}
              />
              {errors.locationLng ? <p className="admin-field-error">{errors.locationLng}</p> : null}
            </div>
          </div>
          <p className="admin-hint">
            {t(
              "Këshillë: në Google Maps klikoni me të djathtën mbi vendin e studios dhe kopjoni numrat — i pari është lat, i dyti është lng.",
              "Tip: in Google Maps right-click the studio’s spot and copy the numbers — the first is lat, the second is lng.",
            )}
          </p>
        </FormSection>

        <FormSection
          title={t("Foto e hyrjes dhe shënime", "Entrance photo and notes")}
          description={t(
            "Ndihmoni klientët ta gjejnë hyrjen menjëherë — shfaqet në faqen “Gjej nesh”.",
            "Help customers spot the entrance right away — shown on the Find us page.",
          )}
        >
          <ImageUploadField
            label={t("Foto e hyrjes së dyqanit", "Shop exterior photo")}
            value={locationImage}
            onChange={setLocationImage}
            hint={t("Fotografoni fasadën dhe hyrjen në dritë të ditës.", "Photograph the facade and entrance in daylight.")}
            error={errors.locationImage}
          />
          <div>
            <label htmlFor="location-notes" className="admin-label">
              {t("Udhëzime për të gjetur hyrjen", "Directions to the entrance")}{" "}
              <span className="font-medium text-taupe">{t("(opsionale)", "(optional)")}</span>
            </label>
            <textarea
              id="location-notes"
              rows={3}
              value={locationNotes}
              onChange={(event) => setLocationNotes(event.target.value)}
              className="admin-input min-h-[6rem] leading-relaxed"
              maxLength={1000}
              placeholder={t(
                "p.sh. Kati përdhes, zilja “Studio”, hyrja nga ana e oborrit…",
                "e.g. Ground floor, “Studio” buzzer, courtyard entrance…",
              )}
              aria-invalid={Boolean(errors.locationNotes)}
            />
            {errors.locationNotes ? <p className="admin-field-error">{errors.locationNotes}</p> : null}
          </div>
        </FormSection>

        <FormSection
          title={t("Parking privat", "Private parking")}
          description={t(
            "Tregoni klientëve nëse studioja ka parking privat dhe sa vende ka në dispozicion.",
            "Tell customers whether the studio has private parking and how many spaces are available.",
          )}
        >
          <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-linen/70 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink">{t("Studioja ka parking privat", "The studio has private parking")}</p>
              <p className="text-xs text-taupe">
                {privateParking
                  ? t("Shfaqet si “Në dispozicion” në faqen publike.", "Shown as “Available” on the public page.")
                  : t("Shfaqet si “Nuk ofrohet” në faqen publike.", "Shown as “Not available” on the public page.")}
              </p>
            </div>
            <Toggle checked={privateParking} onChange={setPrivateParking} label={t("Parking privat", "Private parking")} />
          </div>
          {privateParking ? (
            <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
              <div>
                <label htmlFor="private-parking-spaces" className="admin-label">
                  {t("Numri i vendeve", "Number of spaces")}
                </label>
                <input
                  id="private-parking-spaces"
                  inputMode="numeric"
                  value={privateParkingSpaces}
                  onChange={(event) => setPrivateParkingSpaces(event.target.value)}
                  className="admin-input"
                  placeholder="3"
                  maxLength={3}
                  aria-invalid={Boolean(errors.privateParkingSpaces)}
                />
                {errors.privateParkingSpaces ? <p className="admin-field-error">{errors.privateParkingSpaces}</p> : null}
              </div>
              <div>
                <label htmlFor="private-parking-notes" className="admin-label">
                  {t("Shënime për parkingun privat", "Private parking notes")}{" "}
                  <span className="font-medium text-taupe">{t("(opsionale)", "(optional)")}</span>
                </label>
                <textarea
                  id="private-parking-notes"
                  rows={2}
                  value={privateParkingNotes}
                  onChange={(event) => setPrivateParkingNotes(event.target.value)}
                  className="admin-input leading-relaxed"
                  maxLength={600}
                  placeholder={t(
                    "p.sh. Hyrja në oborr, falas për klientët gjatë takimit…",
                    "e.g. Courtyard entrance, free for clients during appointments…",
                  )}
                  aria-invalid={Boolean(errors.privateParkingNotes)}
                />
                {errors.privateParkingNotes ? <p className="admin-field-error">{errors.privateParkingNotes}</p> : null}
              </div>
            </div>
          ) : null}
        </FormSection>

        <SaveRow saving={saving} />
      </form>

      <section className="space-y-4 border-t border-line pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-xl leading-tight font-semibold text-ink">
              {t("Parkingjet publike përreth", "Nearby public parking")}
            </h2>
            <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-taupe">
              {t(
                "Shtoni parkingjet publike pranë studios. Klientët shohin distancën në këmbë, çmimin, disponueshmërinë dhe një buton “Shko te parkingu” — plus rrugën në hartë.",
                "Add public car parks near the studio. Customers see the walking distance, price, availability and a “Navigate to parking” button — plus the route on the map.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="admin-btn admin-btn-primary shrink-0"
            onClick={() => setModal({ item: null })}
          >
            <IconPlus className="h-4 w-4" /> {t("Shto parking", "Add parking")}
          </button>
        </div>

        {parkingNotice ? <Alert tone="success">{parkingNotice}</Alert> : null}
        {parkingError ? <Alert tone="error">{parkingError}</Alert> : null}

        {parking.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-linen/50">
            <EmptyState
              icon={<IconParking className="h-5 w-5" />}
              title={t("Ende pa parkingje publike", "No public parking yet")}
              description={t(
                "Shtoni parkingjet publike pranë studios, ose lërini bosh për ta fshehur seksionin — klientët shohin vetëm informacionin real që jepni ju.",
                "Add public parking near the studio, or leave this empty to hide the section — customers only see the real information you provide.",
              )}
              action={
                <button type="button" className="admin-btn admin-btn-primary" onClick={() => setModal({ item: null })}>
                  <IconPlus className="h-4 w-4" /> {t("Shto parking", "Add parking")}
                </button>
              }
            />
          </div>
        ) : (
          <ul className="space-y-2.5">
            {parking.map((spot) => (
              <li
                key={spot.id}
                className="flex flex-col gap-3 rounded-2xl border border-line bg-cream px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sand text-sm font-extrabold text-espresso">
                    P
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink">
                      <span className="truncate">{spot.name}</span>
                      {spot.isDemo ? <DemoBadge label="Demo" /> : null}
                      {spot.isFree ? <span className="admin-badge status-confirmed">{t("Falas", "Free")}</span> : null}
                    </p>
                    <p className="mt-0.5 text-xs text-taupe">
                      {[spot.address, spot.priceInfo, spot.availability].filter(Boolean).join(" · ") ||
                        t("Pa detaje shtesë", "No extra details")}
                    </p>
                    <p className="mt-0.5 text-[0.68rem] text-taupe">
                      {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setModal({ item: spot })}
                    className="admin-btn admin-btn-secondary admin-btn-sm"
                  >
                    <IconPencil className="h-3.5 w-3.5" /> {t("Ndrysho", "Edit")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmError(null);
                      setConfirmItem(spot);
                    }}
                    className="admin-btn admin-btn-ghost admin-btn-sm !text-danger"
                    aria-label={t(`Fshij parkingun ${spot.name}`, `Delete parking ${spot.name}`)}
                  >
                    <IconTrash className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <p className="text-xs leading-relaxed text-taupe">
          {t(
            "Parkingjet e shënuara “Demo” u krijuan nga skripti i mbjelljes. Parkingjet e reja që shtoni ju ruhen si të dhëna reale dhe nuk shënohen kurrë si demo.",
            "Parking locations marked “Demo” were created by the seed script. New parking you add is stored as real data and is never marked as demo.",
          )}
        </p>
      </section>

      {modal ? (
        <ParkingFormModal
          key={modal.item?.id ?? "new"}
          item={modal.item}
          onClose={() => setModal(null)}
          onSaved={(next) => {
            setModal(null);
            afterParkingChange(next);
          }}
        />
      ) : null}

      {confirmItem ? (
        <ConfirmDialog
          title={t(`Të fshihet parkingu “${confirmItem.name}”?`, `Delete parking “${confirmItem.name}”?`)}
          message={t(
            "Parkingu hiqet përgjithmonë nga harta dhe nga lista e parkingjeve në faqen tuaj. Ky veprim nuk mund të kthehet pas.",
            "The parking location is permanently removed from the map and the parking list on your website. This cannot be undone.",
          )}
          confirmLabel={t("Fshij parkingun", "Delete parking")}
          loading={confirmBusy}
          error={confirmError}
          onCancel={() => {
            setConfirmItem(null);
            setConfirmError(null);
          }}
          onConfirm={() => void deleteParking(confirmItem)}
        />
      ) : null}
    </div>
  );
}

function ParkingFormModal({
  item,
  onClose,
  onSaved,
}: {
  item: ParkingLocation | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const t = useT();
  const [name, setName] = useState(item?.name ?? "");
  const [address, setAddress] = useState(item?.address ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [lat, setLat] = useState(item ? String(item.lat) : "");
  const [lng, setLng] = useState(item ? String(item.lng) : "");
  const [priceInfo, setPriceInfo] = useState(item?.priceInfo ?? "");
  const [isFree, setIsFree] = useState(item?.isFree ?? false);
  const [availability, setAvailability] = useState(item?.availability ?? "");
  const [restrictions, setRestrictions] = useState(item?.restrictions ?? "");
  const [imageUrl, setImageUrl] = useState(item?.imageUrl ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    const next: Record<string, string> = {};
    const latText = lat.trim();
    const lngText = lng.trim();
    if (name.trim().length < 2) next.name = t("Shkruani një emër për këtë vendparkim.", "Enter a name for this parking location.");
    if (!latText) next.lat = t("Shkruani një gjerësi gjeografike të vlefshme mes -90 dhe 90.", "Enter a valid latitude between -90 and 90.");
    if (!lngText) next.lng = t("Shkruani një gjatësi gjeografike të vlefshme mes -180 dhe 180.", "Enter a valid longitude between -180 and 180.");
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    const payload = {
      name: name.trim(),
      address: address.trim(),
      description: description.trim(),
      lat: latText,
      lng: lngText,
      priceInfo: priceInfo.trim(),
      isFree,
      availability: availability.trim(),
      restrictions: restrictions.trim(),
      imageUrl,
    };
    const result = item
      ? await adminApi(`/api/admin/parking/${item.id}`, { method: "PATCH", body: payload })
      : await adminApi("/api/admin/parking", { method: "POST", body: payload });
    setSaving(false);
    if (!result.ok) {
      setMessage(result.error.message);
      setErrors(result.error.fieldErrors ?? {});
      return;
    }
    onSaved(
      item
        ? t(`Parkingu “${payload.name}” u përditësua.`, `Updated parking “${payload.name}”.`)
        : t(`U shtua parkingu “${payload.name}”.`, `Added parking “${payload.name}”.`),
    );
  };

  return (
    <Modal
      title={item ? t("Ndrysho parkingun", "Edit parking") : t("Shto një parking", "Add parking")}
      subtitle={t(
        "Shfaqet në hartën e faqes “Gjej nesh” dhe në listën e parkingjeve përreth studios.",
        "Appears on the Find us map and in the list of parking near the studio.",
      )}
      onClose={() => {
        if (!saving) onClose();
      }}
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} disabled={saving}>
            {t("Anulo", "Cancel")}
          </button>
          <button type="submit" form="parking-form" className="admin-btn admin-btn-primary" disabled={saving}>
            {saving ? <Spinner /> : <IconCheck className="h-4 w-4" />}{" "}
            {item ? t("Ruaj ndryshimet", "Save changes") : t("Shto parkingun", "Add parking")}
          </button>
        </>
      }
    >
      <form id="parking-form" onSubmit={submit} noValidate className="space-y-4">
        {message ? <Alert tone="error">{message}</Alert> : null}
        {item?.isDemo ? (
          <Alert tone="info">
            {t(
              "Ky është një parking demo i krijuar nga skripti i mbjelljes. Ruajtja e ndryshimeve tuaja e mban të shënuar si demo.",
              "This is a demo parking location created by the seed script. Saving your changes keeps it marked as demo.",
            )}
          </Alert>
        ) : null}

        <div>
          <label htmlFor="parking-name" className="admin-label">
            {t("Emri i parkingut", "Parking name")} <span className="text-danger">*</span>
          </label>
          <input
            id="parking-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="admin-input"
            placeholder={t("p.sh. Parking Center", "e.g. Parking Center")}
            maxLength={100}
            aria-invalid={Boolean(errors.name)}
          />
          {errors.name ? <p className="admin-field-error">{errors.name}</p> : null}
        </div>

        <div>
          <label htmlFor="parking-address" className="admin-label">
            {t("Adresa", "Address")} <span className="font-medium text-taupe">{t("(opsionale)", "(optional)")}</span>
          </label>
          <input
            id="parking-address"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            className="admin-input"
            placeholder={t("p.sh. Rr. Garibaldi, Prishtinë", "e.g. Rr. Garibaldi, Prishtina")}
            maxLength={160}
            aria-invalid={Boolean(errors.address)}
          />
          {errors.address ? <p className="admin-field-error">{errors.address}</p> : null}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="parking-lat" className="admin-label">
              {t("Gjerësia (lat)", "Latitude (lat)")} <span className="text-danger">*</span>
            </label>
            <input
              id="parking-lat"
              inputMode="decimal"
              value={lat}
              onChange={(event) => setLat(event.target.value)}
              className="admin-input"
              placeholder="42.6594771"
              maxLength={12}
              aria-invalid={Boolean(errors.lat)}
            />
            {errors.lat ? <p className="admin-field-error">{errors.lat}</p> : null}
          </div>
          <div>
            <label htmlFor="parking-lng" className="admin-label">
              {t("Gjatësia (lng)", "Longitude (lng)")} <span className="text-danger">*</span>
            </label>
            <input
              id="parking-lng"
              inputMode="decimal"
              value={lng}
              onChange={(event) => setLng(event.target.value)}
              className="admin-input"
              placeholder="21.1593844"
              maxLength={13}
              aria-invalid={Boolean(errors.lng)}
            />
            {errors.lng ? <p className="admin-field-error">{errors.lng}</p> : null}
          </div>
        </div>
        <p className="admin-hint">
          {t(
            "Kopjoni koordinatat nga Google Maps (klik me të djathtën mbi parkingun) ose OpenStreetMap. Distanca në këmbë llogaritet automatikisht nga koordinatat e studios.",
            "Copy the coordinates from Google Maps (right-click the parking spot) or OpenStreetMap. The walking distance is calculated automatically from the studio coordinates.",
          )}
        </p>

        <div>
          <label htmlFor="parking-description" className="admin-label">
            {t("Përshkrimi", "Description")} <span className="font-medium text-taupe">{t("(opsionale)", "(optional)")}</span>
          </label>
          <textarea
            id="parking-description"
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="admin-input leading-relaxed"
            maxLength={600}
            placeholder={t("p.sh. Parking nëntokësor me 120 vende, ashensor deri në rrugë.", "e.g. Underground car park with 120 spaces, lift up to street level.")}
            aria-invalid={Boolean(errors.description)}
          />
          {errors.description ? <p className="admin-field-error">{errors.description}</p> : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="parking-price" className="admin-label">
              {t("Çmimi", "Price")}
            </label>
            <input
              id="parking-price"
              value={priceInfo}
              onChange={(event) => setPriceInfo(event.target.value)}
              className="admin-input"
              placeholder={t("p.sh. 0,50 €/orë · max 6 €/ditë", "e.g. €0.50/hour · max €6/day")}
              maxLength={120}
              aria-invalid={Boolean(errors.priceInfo)}
            />
            {errors.priceInfo ? <p className="admin-field-error">{errors.priceInfo}</p> : null}
            <p className="admin-hint">
              {isFree
                ? t("Shkruani një çmim opsional si “Falas deri në 2 orë”; bosh shfaqet “Falas”.", "Enter an optional detail like “Free for 2 hours”; empty shows “Free”.")
                : t("Shkruani çmimin ose tarifën; bosh shfaqet “Me pagesë”.", "Enter the price or tariff; empty shows “Paid”.")}
            </p>
          </div>
          <div>
            <label htmlFor="parking-availability" className="admin-label">
              {t("Disponueshmëria", "Availability")}
            </label>
            <input
              id="parking-availability"
              value={availability}
              onChange={(event) => setAvailability(event.target.value)}
              className="admin-input"
              placeholder={t("p.sh. Hapësirë e mjaftueshme pas orës 17:00", "e.g. Plenty of space after 5 pm")}
              maxLength={160}
              aria-invalid={Boolean(errors.availability)}
            />
            {errors.availability ? <p className="admin-field-error">{errors.availability}</p> : null}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-linen/70 px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">{t("Parking falas", "Free parking")}</p>
            <p className="text-xs text-taupe">
              {isFree
                ? t("Shfaqet me shenjën “Falas” për klientët.", "Shown with a “Free” label to customers.")
                : t("Shfaqet si parking me pagesë.", "Shown as paid parking.")}
            </p>
          </div>
          <Toggle checked={isFree} onChange={setIsFree} label={t("Parking falas", "Free parking")} />
        </div>

        <div>
          <label htmlFor="parking-restrictions" className="admin-label">
            {t("Rregullat dhe kufizimet", "Restrictions")}{" "}
            <span className="font-medium text-taupe">{t("(opsionale)", "(optional)")}</span>
          </label>
          <textarea
            id="parking-restrictions"
            rows={2}
            value={restrictions}
            onChange={(event) => setRestrictions(event.target.value)}
            className="admin-input leading-relaxed"
            maxLength={400}
            placeholder={t("p.sh. Falas vetëm pas orës 17:00 dhe të dielave.", "e.g. Free only after 5 pm and on Sundays.")}
            aria-invalid={Boolean(errors.restrictions)}
          />
          {errors.restrictions ? <p className="admin-field-error">{errors.restrictions}</p> : null}
        </div>

        <ImageUploadField
          label={t("Foto e parkingut", "Parking photo")}
          value={imageUrl}
          onChange={setImageUrl}
          hint={t("Opsionale — një fotografi e hyrjes ose tabelës së parkingut.", "Optional — a photo of the entrance or parking sign.")}
          error={errors.imageUrl}
        />
      </form>
    </Modal>
  );
}
