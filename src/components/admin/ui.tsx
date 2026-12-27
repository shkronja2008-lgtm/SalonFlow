"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  IconAlert,
  IconCheckCircle,
  IconInfo,
  IconLoader,
  IconStar,
  IconUpload,
  IconX,
} from "@/components/icons";
import { uploadImageFile } from "@/components/admin/api";
import type { BookingStatus } from "@/lib/types";
import { STATUS_LABELS } from "@/lib/types";

// ---------------------------------------------------------------------------
// Alert
// ---------------------------------------------------------------------------

export function Alert({
  tone = "info",
  children,
  className = "",
}: {
  tone?: "success" | "error" | "info" | "warning";
  children: ReactNode;
  className?: string;
}) {
  const styles: Record<string, string> = {
    success: "border-sage/30 bg-sage-soft text-sage",
    error: "border-danger/30 bg-danger-soft text-danger",
    info: "border-info/30 bg-info-soft text-info",
    warning: "border-amber/30 bg-amber-soft text-amber",
  };
  const Icon = tone === "success" ? IconCheckCircle : tone === "info" ? IconInfo : IconAlert;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm font-semibold ${styles[tone]} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Spinner
// ---------------------------------------------------------------------------

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return <IconLoader className={`animate-spin ${className}`} aria-hidden="true" />;
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------

export function StatusBadge({ status }: { status: BookingStatus }) {
  return <span className={`admin-badge status-${status}`}>{STATUS_LABELS[status]}</span>;
}

export function DemoBadge({ label = "Demo data" }: { label?: string }) {
  return <span className="admin-badge demo-badge">{label}</span>;
}

// ---------------------------------------------------------------------------
// Toggle
// ---------------------------------------------------------------------------

export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "bg-espresso" : "bg-line-strong"
      }`}
    >
      <span
        className={`inline-block h-[1.125rem] w-[1.125rem] transform rounded-full bg-white shadow-sm transition-transform ${
          checked ? "translate-x-[1.4rem]" : "translate-x-[0.15rem]"
        }`}
      />
    </button>
  );
}

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------

const MODAL_SIZES: Record<string, string> = {
  sm: "sm:max-w-md",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
};

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  size = "md",
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <div
      className="admin-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className={`admin-modal ${MODAL_SIZES[size]}`}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-serif text-[1.6rem] leading-tight font-semibold text-ink">{title}</h2>
            {subtitle ? <p className="mt-1 text-xs leading-relaxed text-taupe">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-sand"
            aria-label="Close dialog"
          >
            <IconX className="h-4.5 w-4.5" />
          </button>
        </div>
        <div className="px-5 py-5 sm:px-6">{children}</div>
        {footer ? (
          <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-cream px-5 py-4 sm:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Confirm dialog
// ---------------------------------------------------------------------------

export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  loading = false,
  error = null,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  loading?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={loading ? () => undefined : onCancel}
      size="sm"
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`admin-btn ${tone === "danger" ? "admin-btn-danger" : "admin-btn-primary"}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? <Spinner /> : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-ink-soft">{message}</p>
      {error ? <Alert tone="error" className="mt-4">{error}</Alert> : null}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Image upload field
// ---------------------------------------------------------------------------

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export function ImageUploadField({
  label,
  value,
  onChange,
  hint,
  required = false,
  previewClassName = "h-36 w-full",
  rounded = "rounded-xl",
  error,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  hint?: string;
  required?: boolean;
  previewClassName?: string;
  rounded?: string;
  error?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setUploadError("Choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError("Image must be 4 MB or smaller.");
      return;
    }
    setUploading(true);
    const result = await uploadImageFile(file);
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
    if (!result.ok) {
      setUploadError(result.error.message);
      return;
    }
    onChange(result.data.media.url);
  };

  const shownError = uploadError ?? error;

  return (
    <div>
      <span className="admin-label">
        {label} {required ? <span className="text-danger">*</span> : <span className="font-medium text-taupe">(optional)</span>}
      </span>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div
          className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-dashed border-line-strong bg-sand sm:w-44 ${previewClassName} ${rounded}`}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="px-3 text-center text-[0.7rem] font-semibold tracking-wide text-taupe uppercase">
              No image yet
            </span>
          )}
          {uploading ? (
            <span className="absolute inset-0 flex items-center justify-center bg-cream/80 text-espresso">
              <Spinner className="h-5 w-5" />
            </span>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="admin-btn admin-btn-secondary admin-btn-sm"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? <Spinner className="h-3.5 w-3.5" /> : <IconUpload className="h-3.5 w-3.5" />}
              {value ? "Replace image" : "Upload image"}
            </button>
            {value ? (
              <button
                type="button"
                className="admin-btn admin-btn-ghost admin-btn-sm"
                onClick={() => {
                  setUploadError(null);
                  onChange("");
                }}
                disabled={uploading}
              >
                Remove
              </button>
            ) : null}
          </div>
          <p className="text-[0.72rem] leading-relaxed text-taupe">
            {hint ?? "JPG, PNG or WebP up to 4 MB. Images are stored privately in the platform database."}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(",")}
            className="hidden"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
        </div>
      </div>
      {shownError ? <p className="admin-field-error">{shownError}</p> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

export function Stars({ rating, className = "h-3.5 w-3.5" }: { rating: number; className?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-caramel-deep" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <IconStar
          key={value}
          className={`${className} ${value <= rating ? "" : "opacity-25"}`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon ? (
        <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-sand text-taupe">
          {icon}
        </span>
      ) : null}
      <p className="font-serif text-xl font-semibold text-ink">{title}</p>
      {description ? <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-taupe">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page header (shared across admin pages)
// ---------------------------------------------------------------------------

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[0.68rem] font-bold tracking-[0.16em] text-caramel-deep uppercase">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1 font-serif text-[2rem] leading-tight font-semibold text-ink sm:text-[2.4rem]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-taupe">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
