"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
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
} from "@/components/admin/ui";
import { IconCheck, IconImage, IconPencil, IconPlus, IconTrash } from "@/components/icons";
import { GALLERY_CATEGORIES, type GalleryItem } from "@/lib/types";
import { useLang, useT } from "@/components/LangProvider";
import { galleryCategoryLabel } from "@/lib/i18n-messages";

export function GalleryClient({ items }: { items: GalleryItem[] }) {
  const t = useT();
  const lang = useLang();
  const categoryLabel = (category: string) => galleryCategoryLabel(category, lang);
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("All");
  const [modal, setModal] = useState<{ item: GalleryItem | null } | null>(null);
  const [confirmItem, setConfirmItem] = useState<GalleryItem | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) counts.set(item.category, counts.get(item.category) ?? 0);
    return counts;
  }, [items]);

  const orderedCategories = useMemo(() => {
    const known = GALLERY_CATEGORIES.filter((category) => categoryCounts.has(category));
    const extras = Array.from(categoryCounts.keys()).filter(
      (category) => !(GALLERY_CATEGORIES as readonly string[]).includes(category),
    );
    return [...known, ...extras];
  }, [categoryCounts]);

  const visible = filter === "All" ? items : items.filter((item) => item.category === filter);
  const suggestions = Array.from(
    new Set<string>([...GALLERY_CATEGORIES, ...Array.from(categoryCounts.keys()), ...items.map((item) => item.category)]),
  );

  const afterChange = (message: string) => {
    setNotice(message);
    setPageError(null);
    router.refresh();
  };

  const deleteItem = async (item: GalleryItem) => {
    setConfirmBusy(true);
    setConfirmError(null);
    const result = await adminApi(`/api/admin/gallery/${item.id}`, { method: "DELETE" });
    setConfirmBusy(false);
    if (!result.ok) {
      setConfirmError(result.error.message);
      return;
    }
    setConfirmItem(null);
    afterChange(t(`“${item.title}” u hoq nga galeria.`, `Removed “${item.title}” from the gallery.`));
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={t("Galeria", "Gallery")}
        title={t("Punimet tona", "Our work")}
        description={t(
          "Shfaqni transformimet tuaja të thonjve, flokëve dhe bukurisë. Fotot e ngarkuara shfaqen menjëherë në galerinë e faqes tuaj.",
          "Showcase your nail, hair and beauty transformations. Uploaded photos appear on your website gallery right away.",
        )}
        actions={
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => setModal({ item: null })}>
            <IconPlus className="h-4 w-4" /> {t("Shto foto", "Add photo")}
          </button>
        }
      />

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {pageError ? <Alert tone="error">{pageError}</Alert> : null}

      <div className="flex flex-wrap items-center gap-2">
        {["All", ...orderedCategories].map((category) => {
          const count = category === "All" ? items.length : (categoryCounts.get(category) ?? 0);
          const active = filter === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setFilter(category)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                active
                  ? "border-espresso bg-espresso text-cream"
                  : "border-line-strong bg-cream text-ink-soft hover:border-espresso"
              }`}
            >
              {category === "All" ? t("Të gjitha fotot", "All photos") : categoryLabel(category)}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[0.62rem] font-bold ${
                  active ? "bg-cream/20 text-cream" : "bg-sand text-taupe"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {items.length === 0 ? (
        <div className="admin-card">
          <EmptyState
            icon={<IconImage className="h-5 w-5" />}
            title={t("Galeria juaj është bosh", "Your gallery is empty")}
            description={t(
              "Ngarkoni foton tuaj të parë për të filluar shfaqjen e punimeve tuaja në faqe.",
              "Upload your first photo to start showing your work on the website.",
            )}
            action={
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => setModal({ item: null })}>
                <IconPlus className="h-4 w-4" /> {t("Shto foto", "Add photo")}
              </button>
            }
          />
        </div>
      ) : visible.length === 0 ? (
        <div className="admin-card">
          <EmptyState
            icon={<IconImage className="h-5 w-5" />}
            title={t("Nuk ka foto në këtë kategori", "No photos in this category")}
            description={t("Zgjidhni një kategori tjetër ose shtoni një foto të re këtu.", "Choose another category or add a new photo here.")}
            action={
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setFilter("All")}>
                {t("Shfaq të gjitha fotot", "Show all photos")}
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {visible.map((item) => (
            <figure key={item.id} className="admin-card group relative overflow-hidden !rounded-2xl">
              <div className="aspect-[4/5] w-full bg-sand">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" loading="lazy" />
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 via-ink/35 to-transparent px-3 pt-10 pb-3 text-cream">
                <p className="truncate text-sm font-bold">{item.title}</p>
                <p className="text-[0.68rem] font-semibold text-cream/80">{categoryLabel(item.category)}</p>
              </div>
              <div className="absolute top-2 left-2">
                {item.isDemo ? <DemoBadge label="Demo" /> : null}
              </div>
              <div className="absolute top-2 right-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setModal({ item })}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-cream/95 text-ink shadow-sm transition-colors hover:bg-cream"
                  aria-label={`${t("Ndrysho", "Edit")} ${item.title}`}
                >
                  <IconPencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmError(null);
                    setConfirmItem(item);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-cream/95 text-danger shadow-sm transition-colors hover:bg-danger hover:text-white"
                  aria-label={`${t("Fshij", "Delete")} ${item.title}`}
                >
                  <IconTrash className="h-3.5 w-3.5" />
                </button>
              </div>
            </figure>
          ))}
        </div>
      )}

      <p className="text-xs leading-relaxed text-taupe">
        {t(
          "Këshillë: fotot vertikale (4:5) duken më së miri në rrjetin e galerisë. Kategoritë e sugjeruara: Thonj, Prerje flokësh, Ngjyrosje flokësh, Stilim, Trajtime — ose shkruani tuajën.",
          "Tip: portrait photos (4:5) look best in the gallery grid. Suggested categories: Nails, Haircuts, Hair Coloring, Styling, Treatments — or type your own.",
        )}
      </p>

      {modal ? (
        <GalleryFormModal
          key={modal.item?.id ?? "new"}
          item={modal.item}
          suggestions={suggestions}
          onClose={() => setModal(null)}
          onSaved={(message) => {
            setModal(null);
            afterChange(message);
          }}
        />
      ) : null}

      {confirmItem ? (
        <ConfirmDialog
          title={t(`Të fshihet “${confirmItem.title}”?`, `Delete “${confirmItem.title}”?`)}
          message={t(
            "Fotoja hiqet menjëherë nga galeria juaj publike. Ky veprim nuk mund të kthehet pas.",
            "The photo is removed from your public gallery immediately. This cannot be undone.",
          )}
          confirmLabel={t("Fshij foton", "Delete photo")}
          loading={confirmBusy}
          error={confirmError}
          onCancel={() => {
            setConfirmItem(null);
            setConfirmError(null);
          }}
          onConfirm={() => void deleteItem(confirmItem)}
        />
      ) : null}
    </div>
  );
}

function GalleryFormModal({
  item,
  suggestions,
  onClose,
  onSaved,
}: {
  item: GalleryItem | null;
  suggestions: string[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const t = useT();
  const [imageUrl, setImageUrl] = useState(item?.imageUrl ?? "");
  const [title, setTitle] = useState(item?.title ?? "");
  const [category, setCategory] = useState(item?.category ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    const nextErrors: Record<string, string> = {};
    if (!imageUrl) nextErrors.imageUrl = t("Ju lutemi ngarkoni një foto.", "Please upload a photo.");
    if (title.trim().length < 2) nextErrors.title = t("Jepini kësaj fotoje një titull të shkurtër.", "Give this photo a short title.");
    if (category.trim().length < 2) nextErrors.category = t("Zgjidhni ose shkruani një kategori.", "Choose or enter a category.");
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    const payload = { imageUrl, title: title.trim(), category: category.trim() };
    const result = item
      ? await adminApi(`/api/admin/gallery/${item.id}`, { method: "PATCH", body: payload })
      : await adminApi("/api/admin/gallery", { method: "POST", body: payload });
    setSaving(false);
    if (!result.ok) {
      setMessage(result.error.message);
      setErrors(result.error.fieldErrors ?? {});
      return;
    }
    onSaved(
      item
        ? t(`“${payload.title}” u përditësua.`, `Updated “${payload.title}”.`)
        : t(`“${payload.title}” u shtua në galerinë tuaj.`, `Added “${payload.title}” to your gallery.`),
    );
  };

  return (
    <Modal
      title={item ? t("Ndrysho foton", "Edit photo") : t("Shto një foto në galeri", "Add a gallery photo")}
      subtitle={t("Shfaqet në galerinë e faqes tuaj dhe në parapamjen e ballinës.", "Shown on your website gallery and homepage preview.")}
      onClose={() => {
        if (!saving) onClose();
      }}
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} disabled={saving}>
            {t("Anulo", "Cancel")}
          </button>
          <button type="submit" form="gallery-form" className="admin-btn admin-btn-primary" disabled={saving}>
            {saving ? <Spinner /> : <IconCheck className="h-4 w-4" />} {item ? t("Ruaj ndryshimet", "Save changes") : t("Shto foton", "Add photo")}
          </button>
        </>
      }
    >
      <form id="gallery-form" onSubmit={submit} noValidate className="space-y-4">
        {message ? <Alert tone="error">{message}</Alert> : null}
        {item?.isDemo ? (
          <Alert tone="info">
            {t(
              "Këto janë të dhëna demo të krijuara nga skripti i mbjelljes. Ruajtja e ndryshimeve tuaja e mban të shënuar si demo.",
              "This is demo data created by the seed script. Saving your changes keeps it marked as demo.",
            )}
          </Alert>
        ) : null}

        <ImageUploadField
          label={t("Fotoja", "Photo")}
          required
          value={imageUrl}
          onChange={setImageUrl}
          error={errors.imageUrl}
          previewClassName="h-52 w-full"
          hint={t(
            "JPG, PNG ose WebP deri në 4 MB. Fotot vertikale (4:5) duken më së miri.",
            "JPG, PNG or WebP up to 4 MB. Portrait (4:5) photos look best.",
          )}
        />

        <div>
          <label htmlFor="gallery-title" className="admin-label">
            {t("Titulli", "Title")} <span className="text-danger">*</span>
          </label>
          <input
            id="gallery-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="admin-input"
            placeholder={t("p.sh. French tips me krom të butë", "e.g. Soft chrome French tips")}
            maxLength={100}
            aria-invalid={Boolean(errors.title)}
          />
          {errors.title ? <p className="admin-field-error">{errors.title}</p> : null}
        </div>

        <div>
          <label htmlFor="gallery-category" className="admin-label">
            {t("Kategoria", "Category")} <span className="text-danger">*</span>
          </label>
          <input
            id="gallery-category"
            list="gallery-category-options"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="admin-input"
            placeholder={t("p.sh. Thonj", "e.g. Nails")}
            maxLength={40}
            aria-invalid={Boolean(errors.category)}
          />
          <datalist id="gallery-category-options">
            {suggestions.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
          {errors.category ? <p className="admin-field-error">{errors.category}</p> : null}
          <p className="admin-hint">
            {t(
              "Zgjidhni një kategori të sugjeruar ose shkruani tuajën — filtrat e galerisë ndërtohen prej tyre.",
              "Pick a suggested category or type your own — gallery filters are built from these.",
            )}
          </p>
        </div>
      </form>
    </Modal>
  );
}
