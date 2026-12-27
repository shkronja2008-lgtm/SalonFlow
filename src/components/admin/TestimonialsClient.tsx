"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminApi } from "@/components/admin/api";
import {
  AdminPageHeader,
  Alert,
  ConfirmDialog,
  DemoBadge,
  EmptyState,
  Modal,
  Spinner,
  Stars,
  Toggle,
} from "@/components/admin/ui";
import { IconCheck, IconPencil, IconPlus, IconStar, IconTrash } from "@/components/icons";
import { useT } from "@/components/LangProvider";
import type { Testimonial } from "@/lib/types";

export function TestimonialsClient({ items }: { items: Testimonial[] }) {
  const t = useT();
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modal, setModal] = useState<{ item: Testimonial | null } | null>(null);
  const [confirmItem, setConfirmItem] = useState<Testimonial | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [toggleBusyId, setToggleBusyId] = useState<number | null>(null);

  const afterChange = (message: string) => {
    setNotice(message);
    setPageError(null);
    router.refresh();
  };

  const toggleActive = async (item: Testimonial, next: boolean) => {
    setToggleBusyId(item.id);
    setPageError(null);
    const result = await adminApi(`/api/admin/testimonials/${item.id}`, { method: "PATCH", body: { isActive: next } });
    setToggleBusyId(null);
    if (!result.ok) {
      setPageError(result.error.message);
      return;
    }
    afterChange(
      next
        ? t(`“${item.authorName}” tani shfaqet në faqen tuaj.`, `“${item.authorName}” is now shown on your website.`)
        : t(`“${item.authorName}” u fsheh nga faqja juaj.`, `“${item.authorName}” is hidden from your website.`),
    );
  };

  const deleteItem = async (item: Testimonial) => {
    setConfirmBusy(true);
    setConfirmError(null);
    const result = await adminApi(`/api/admin/testimonials/${item.id}`, { method: "DELETE" });
    setConfirmBusy(false);
    if (!result.ok) {
      setConfirmError(result.error.message);
      return;
    }
    setConfirmItem(null);
    afterChange(t(`Vlerësimi nga “${item.authorName}” u hoq.`, `Removed the review from “${item.authorName}”.`));
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={t("Vlerësimet", "Reviews")}
        title={t("Vlerësimet e klientëve", "Customer reviews")}
        description={t(
          "Shpërndani fjalë të mira nga klientët tuaj në ballinë dhe në faqen Rreth nesh. Vlerësimet e fshehura ruhen por nuk shfaqen kurrë në faqen tuaj.",
          "Share kind words from your clients on your homepage and About page. Hidden reviews stay saved but never appear on your website.",
        )}
        actions={
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => setModal({ item: null })}>
            <IconPlus className="h-4 w-4" /> {t("Shto vlerësim", "Add review")}
          </button>
        }
      />

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {pageError ? <Alert tone="error">{pageError}</Alert> : null}

      {items.length === 0 ? (
        <div className="admin-card">
          <EmptyState
            icon={<IconStar className="h-5 w-5" />}
            title={t("Ende pa vlerësime", "No reviews yet")}
            description={t(
              "Shtoni fjalë të mira nga klientët tuaj për të ndërtuar besim në faqen tuaj.",
              "Add kind words from your clients to build trust on your website.",
            )}
            action={
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => setModal({ item: null })}>
                <IconPlus className="h-4 w-4" /> {t("Shto vlerësim", "Add review")}
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <article
              key={item.id}
              className={`admin-card flex flex-col p-4 sm:p-5 ${item.isActive ? "" : "opacity-80"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <Stars rating={item.rating} className="h-4 w-4" />
                <div className="flex items-center gap-1.5">
                  {item.isDemo ? <DemoBadge label="Demo" /> : null}
                  <span className={`admin-badge ${item.isActive ? "status-confirmed" : "status-cancelled"}`}>
                    {item.isActive ? t("E dukshme", "Visible") : t("E fshehur", "Hidden")}
                  </span>
                </div>
              </div>

              <blockquote className="mt-3 flex-1 text-sm leading-relaxed text-ink-soft">
                <span className="mr-0.5 font-serif text-2xl leading-none text-caramel" aria-hidden="true">
                  “
                </span>
                {item.quote}
                <span className="ml-0.5 font-serif text-2xl leading-none text-caramel" aria-hidden="true">
                  ”
                </span>
              </blockquote>

              <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{item.authorName}</p>
                  {item.context ? <p className="truncate text-xs text-taupe">{item.context}</p> : null}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setModal({ item })}
                    className="admin-btn admin-btn-ghost admin-btn-sm"
                    aria-label={t(`Ndrysho vlerësimin nga ${item.authorName}`, `Edit review by ${item.authorName}`)}
                  >
                    <IconPencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmError(null);
                      setConfirmItem(item);
                    }}
                    className="admin-btn admin-btn-ghost admin-btn-sm !text-danger"
                    aria-label={t(`Fshij vlerësimin nga ${item.authorName}`, `Delete review by ${item.authorName}`)}
                  >
                    <IconTrash className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-linen/70 px-3 py-2">
                <span className="text-xs font-semibold text-ink-soft">
                  {item.isActive ? t("Shfaqet në faqe", "Shown on website") : t("E fshehur nga faqja", "Hidden from website")}
                </span>
                <Toggle
                  checked={item.isActive}
                  onChange={(next) => void toggleActive(item, next)}
                  label={t(`Shfaq vlerësimin e ${item.authorName} në faqe`, `Show review by ${item.authorName} on website`)}
                  disabled={toggleBusyId === item.id}
                />
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="text-xs leading-relaxed text-taupe">
        {t(
          "Vlerësimet e shënuara “Demo” u krijuan nga skripti i mbjelljes. Vlerësimet e reja që shtoni ju ruhen si të dhëna reale dhe nuk shënohen kurrë si demo.",
          "Reviews marked “Demo” were created by the seed script. New reviews you add are stored as real data and are never marked as demo.",
        )}
      </p>

      {modal ? (
        <TestimonialFormModal
          key={modal.item?.id ?? "new"}
          item={modal.item}
          onClose={() => setModal(null)}
          onSaved={(message) => {
            setModal(null);
            afterChange(message);
          }}
        />
      ) : null}

      {confirmItem ? (
        <ConfirmDialog
          title={t(`Të fshihet vlerësimi nga “${confirmItem.authorName}”?`, `Delete the review from “${confirmItem.authorName}”?`)}
          message={t(
            "Vlerësimi hiqet përgjithmonë dhe zhduket menjëherë nga faqja juaj. Ky veprim nuk mund të kthehet pas.",
            "The review is permanently removed and disappears from your website immediately. This cannot be undone.",
          )}
          confirmLabel={t("Fshij vlerësimin", "Delete review")}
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

function TestimonialFormModal({
  item,
  onClose,
  onSaved,
}: {
  item: Testimonial | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const t = useT();
  const ratingOptions: { value: number; label: string }[] = [
    { value: 5, label: t("5 — Shkëlqyer", "5 — Excellent") },
    { value: 4, label: t("4 — Shumë mirë", "4 — Very good") },
    { value: 3, label: t("3 — Mirë", "3 — Good") },
    { value: 2, label: t("2 — Në rregull", "2 — Fair") },
    { value: 1, label: t("1 — Dobët", "1 — Poor") },
  ];
  const [authorName, setAuthorName] = useState(item?.authorName ?? "");
  const [context, setContext] = useState(item?.context ?? "");
  const [quote, setQuote] = useState(item?.quote ?? "");
  const [rating, setRating] = useState(item?.rating ?? 5);
  const [isActive, setIsActive] = useState(item?.isActive ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    const next: Record<string, string> = {};
    if (authorName.trim().length < 2) next.authorName = t("Shkruani emrin e klientit.", "Enter the customer's name.");
    if (quote.trim().length < 10) next.quote = t("Vlerësimi duhet të ketë të paktën 10 karaktere.", "Testimonial must be at least 10 characters.");
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    const payload = {
      authorName: authorName.trim(),
      context: context.trim(),
      quote: quote.trim(),
      rating,
      isActive,
    };
    const result = item
      ? await adminApi(`/api/admin/testimonials/${item.id}`, { method: "PATCH", body: payload })
      : await adminApi("/api/admin/testimonials", { method: "POST", body: payload });
    setSaving(false);
    if (!result.ok) {
      setMessage(result.error.message);
      setErrors(result.error.fieldErrors ?? {});
      return;
    }
    onSaved(
      item
        ? t(`Vlerësimi nga “${payload.authorName}” u përditësua.`, `Updated the review from “${payload.authorName}”.`)
        : t(`U shtua një vlerësim nga “${payload.authorName}”.`, `Added a review from “${payload.authorName}”.`),
    );
  };

  return (
    <Modal
      title={item ? t("Ndrysho vlerësimin", "Edit review") : t("Shto një vlerësim klienti", "Add a customer review")}
      subtitle={t(
        "Shfaqet në ballinë dhe në faqen Rreth nesh kur është e aktivizuar.",
        "Shown on your homepage and About page when switched on.",
      )}
      onClose={() => {
        if (!saving) onClose();
      }}
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} disabled={saving}>
            {t("Anulo", "Cancel")}
          </button>
          <button type="submit" form="testimonial-form" className="admin-btn admin-btn-primary" disabled={saving}>
            {saving ? <Spinner /> : <IconCheck className="h-4 w-4" />} {item ? t("Ruaj ndryshimet", "Save changes") : t("Shto vlerësimin", "Add review")}
          </button>
        </>
      }
    >
      <form id="testimonial-form" onSubmit={submit} noValidate className="space-y-4">
        {message ? <Alert tone="error">{message}</Alert> : null}
        {item?.isDemo ? (
          <Alert tone="info">
            {t(
              "Këto janë të dhëna demo të krijuara nga skripti i mbjelljes. Ruajtja e ndryshimeve tuaja e mban të shënuar si demo.",
              "This is demo data created by the seed script. Saving your changes keeps it marked as demo.",
            )}
          </Alert>
        ) : null}

        <div>
          <label htmlFor="review-author" className="admin-label">
            {t("Emri i klientit", "Customer name")} <span className="text-danger">*</span>
          </label>
          <input
            id="review-author"
            value={authorName}
            onChange={(event) => setAuthorName(event.target.value)}
            className="admin-input"
            placeholder={t("p.sh. Elsa M.", "e.g. Elsa M.")}
            maxLength={80}
            aria-invalid={Boolean(errors.authorName)}
          />
          {errors.authorName ? <p className="admin-field-error">{errors.authorName}</p> : null}
        </div>

        <div>
          <label htmlFor="review-context" className="admin-label">
            {t("Konteksti", "Context")} <span className="font-medium text-taupe">{t("(opsionale)", "(optional)")}</span>
          </label>
          <input
            id="review-context"
            value={context}
            onChange={(event) => setContext(event.target.value)}
            className="admin-input"
            placeholder={t("p.sh. Manikyr gel · Mars 2026", "e.g. Gel manicure · March 2026")}
            maxLength={80}
            aria-invalid={Boolean(errors.context)}
          />
          {errors.context ? <p className="admin-field-error">{errors.context}</p> : null}
          <p className="admin-hint">
            {t(
              "Shërbimi i marrë ose periudha kohore — shfaqet nën emrin e klientit.",
              "Service received or time period — shown under the customer’s name.",
            )}
          </p>
        </div>

        <div>
          <label htmlFor="review-rating" className="admin-label">
            {t("Vlerësimi", "Rating")} <span className="text-danger">*</span>
          </label>
          <div className="flex items-center gap-3">
            <select
              id="review-rating"
              value={String(rating)}
              onChange={(event) => setRating(Number(event.target.value))}
              className="admin-input"
              aria-invalid={Boolean(errors.rating)}
            >
              {ratingOptions.map((option) => (
                <option key={option.value} value={String(option.value)}>
                  {option.label}
                </option>
              ))}
            </select>
            <Stars rating={rating} className="h-4 w-4 shrink-0" />
          </div>
          {errors.rating ? <p className="admin-field-error">{errors.rating}</p> : null}
        </div>

        <div>
          <label htmlFor="review-quote" className="admin-label">
            {t("Vlerësimi", "Review")} <span className="text-danger">*</span>
          </label>
          <textarea
            id="review-quote"
            value={quote}
            onChange={(event) => setQuote(event.target.value)}
            className="admin-input min-h-[7rem] leading-relaxed"
            rows={4}
            placeholder={t("Çfarë i pëlqeu klientit në vizitën e tij?", "What did the customer love about their visit?")}
            maxLength={600}
            aria-invalid={Boolean(errors.quote)}
          />
          {errors.quote ? <p className="admin-field-error">{errors.quote}</p> : null}
          <p className="admin-hint">{quote.length}/600 {t("karaktere", "characters")}</p>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-linen/70 px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">{t("Shfaq në faqe", "Show on website")}</p>
            <p className="text-xs text-taupe">
              {isActive ? t("E dukshme për klientët.", "Visible to customers.") : t("E ruajtur por e fshehur nga faqja juaj.", "Saved but hidden from your website.")}
            </p>
          </div>
          <Toggle checked={isActive} onChange={setIsActive} label={t("Shfaq vlerësimin në faqe", "Show review on website")} />
        </div>
      </form>
    </Modal>
  );
}
