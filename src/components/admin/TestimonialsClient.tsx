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
import type { Testimonial } from "@/lib/types";

const RATING_OPTIONS: { value: number; label: string }[] = [
  { value: 5, label: "5 — Excellent" },
  { value: 4, label: "4 — Very good" },
  { value: 3, label: "3 — Good" },
  { value: 2, label: "2 — Fair" },
  { value: 1, label: "1 — Poor" },
];

export function TestimonialsClient({ items }: { items: Testimonial[] }) {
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
        ? `“${item.authorName}” is now shown on your website.`
        : `“${item.authorName}” is hidden from your website.`,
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
    afterChange(`Removed the review from “${item.authorName}”.`);
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Reviews"
        title="Customer reviews"
        description="Share kind words from your clients on your homepage and About page. Hidden reviews stay saved but never appear on your website."
        actions={
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => setModal({ item: null })}>
            <IconPlus className="h-4 w-4" /> Add review
          </button>
        }
      />

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {pageError ? <Alert tone="error">{pageError}</Alert> : null}

      {items.length === 0 ? (
        <div className="admin-card">
          <EmptyState
            icon={<IconStar className="h-5 w-5" />}
            title="No reviews yet"
            description="Add kind words from your clients to build trust on your website."
            action={
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => setModal({ item: null })}>
                <IconPlus className="h-4 w-4" /> Add review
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
                    {item.isActive ? "Visible" : "Hidden"}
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
                    aria-label={`Edit review by ${item.authorName}`}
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
                    aria-label={`Delete review by ${item.authorName}`}
                  >
                    <IconTrash className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-linen/70 px-3 py-2">
                <span className="text-xs font-semibold text-ink-soft">
                  {item.isActive ? "Shown on website" : "Hidden from website"}
                </span>
                <Toggle
                  checked={item.isActive}
                  onChange={(next) => void toggleActive(item, next)}
                  label={`Show review by ${item.authorName} on website`}
                  disabled={toggleBusyId === item.id}
                />
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="text-xs leading-relaxed text-taupe">
        Reviews marked “Demo” were created by the seed script. New reviews you add are stored as real data and are never
        marked as demo.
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
          title={`Delete the review from “${confirmItem.authorName}”?`}
          message="The review is permanently removed and disappears from your website immediately. This cannot be undone."
          confirmLabel="Delete review"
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
    if (authorName.trim().length < 2) next.authorName = "Enter the customer's name.";
    if (quote.trim().length < 10) next.quote = "Testimonial must be at least 10 characters.";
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
        ? `Updated the review from “${payload.authorName}”.`
        : `Added a review from “${payload.authorName}”.`,
    );
  };

  return (
    <Modal
      title={item ? "Edit review" : "Add a customer review"}
      subtitle="Shown on your homepage and About page when switched on."
      onClose={() => {
        if (!saving) onClose();
      }}
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="testimonial-form" className="admin-btn admin-btn-primary" disabled={saving}>
            {saving ? <Spinner /> : <IconCheck className="h-4 w-4" />} {item ? "Save changes" : "Add review"}
          </button>
        </>
      }
    >
      <form id="testimonial-form" onSubmit={submit} noValidate className="space-y-4">
        {message ? <Alert tone="error">{message}</Alert> : null}
        {item?.isDemo ? (
          <Alert tone="info">This is demo data created by the seed script. Saving your changes keeps it marked as demo.</Alert>
        ) : null}

        <div>
          <label htmlFor="review-author" className="admin-label">
            Customer name <span className="text-danger">*</span>
          </label>
          <input
            id="review-author"
            value={authorName}
            onChange={(event) => setAuthorName(event.target.value)}
            className="admin-input"
            placeholder="e.g. Elsa M."
            maxLength={80}
            aria-invalid={Boolean(errors.authorName)}
          />
          {errors.authorName ? <p className="admin-field-error">{errors.authorName}</p> : null}
        </div>

        <div>
          <label htmlFor="review-context" className="admin-label">
            Context <span className="font-medium text-taupe">(optional)</span>
          </label>
          <input
            id="review-context"
            value={context}
            onChange={(event) => setContext(event.target.value)}
            className="admin-input"
            placeholder="e.g. Gel manicure · March 2026"
            maxLength={80}
            aria-invalid={Boolean(errors.context)}
          />
          {errors.context ? <p className="admin-field-error">{errors.context}</p> : null}
          <p className="admin-hint">Service received or time period — shown under the customer’s name.</p>
        </div>

        <div>
          <label htmlFor="review-rating" className="admin-label">
            Rating <span className="text-danger">*</span>
          </label>
          <div className="flex items-center gap-3">
            <select
              id="review-rating"
              value={String(rating)}
              onChange={(event) => setRating(Number(event.target.value))}
              className="admin-input"
              aria-invalid={Boolean(errors.rating)}
            >
              {RATING_OPTIONS.map((option) => (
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
            Review <span className="text-danger">*</span>
          </label>
          <textarea
            id="review-quote"
            value={quote}
            onChange={(event) => setQuote(event.target.value)}
            className="admin-input min-h-[7rem] leading-relaxed"
            rows={4}
            placeholder="What did the customer love about their visit?"
            maxLength={600}
            aria-invalid={Boolean(errors.quote)}
          />
          {errors.quote ? <p className="admin-field-error">{errors.quote}</p> : null}
          <p className="admin-hint">{quote.length}/600 characters</p>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-linen/70 px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">Show on website</p>
            <p className="text-xs text-taupe">{isActive ? "Visible to customers." : "Saved but hidden from your website."}</p>
          </div>
          <Toggle checked={isActive} onChange={setIsActive} label="Show review on website" />
        </div>
      </form>
    </Modal>
  );
}
