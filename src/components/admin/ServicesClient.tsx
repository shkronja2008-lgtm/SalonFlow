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
  ImageUploadField,
  Modal,
  Spinner,
  Toggle,
} from "@/components/admin/ui";
import {
  IconCheck,
  IconGrid,
  IconPencil,
  IconPlus,
  IconScissors,
  IconTrash,
  IconX,
} from "@/components/icons";
import { centsToInput, formatDuration, formatMoney } from "@/lib/format";
import { useLang, useT } from "@/components/LangProvider";
import type { Category, Service } from "@/lib/types";

export interface ServiceWithStaff extends Service {
  staffIds: number[];
}

export interface StaffLite {
  id: number;
  name: string;
  isActive: boolean;
}

interface ServicesClientProps {
  currency: string;
  categories: Category[];
  services: ServiceWithStaff[];
  staff: StaffLite[];
}

export function ServicesClient({ currency, categories, services, staff }: ServicesClientProps) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const [modal, setModal] = useState<{ service: ServiceWithStaff | null } | null>(null);
  const [confirmService, setConfirmService] = useState<ServiceWithStaff | null>(null);
  const [confirmCategory, setConfirmCategory] = useState<Category | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const [toggleBusyId, setToggleBusyId] = useState<number | null>(null);

  const [newCategoryName, setNewCategoryName] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const [addCategoryError, setAddCategoryError] = useState<string | null>(null);

  const [editingCategory, setEditingCategory] = useState<{ id: number; name: string } | null>(null);
  const [savingCategory, setSavingCategory] = useState(false);
  const [editCategoryError, setEditCategoryError] = useState<string | null>(null);

  const afterChange = (message: string) => {
    setNotice(message);
    setPageError(null);
    router.refresh();
  };

  const toggleActive = async (service: ServiceWithStaff) => {
    setToggleBusyId(service.id);
    setPageError(null);
    const result = await adminApi(`/api/admin/services/${service.id}`, {
      method: "PATCH",
      body: { isActive: !service.isActive },
    });
    setToggleBusyId(null);
    if (!result.ok) {
      setPageError(result.error.message);
      return;
    }
    afterChange(
      !service.isActive
        ? t(`“${service.name}” tani shfaqet në faqen tuaj.`, `“${service.name}” is now live on your website.`)
        : t(`“${service.name}” u fsheh nga klientët.`, `“${service.name}” is now hidden from customers.`),
    );
  };

  const deleteService = async (service: ServiceWithStaff) => {
    setConfirmBusy(true);
    setConfirmError(null);
    const result = await adminApi(`/api/admin/services/${service.id}`, { method: "DELETE" });
    setConfirmBusy(false);
    if (!result.ok) {
      setConfirmError(result.error.message);
      return;
    }
    setConfirmService(null);
    afterChange(t(`“${service.name}” u fshi.`, `Deleted “${service.name}”.`));
  };

  const addCategory = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = newCategoryName.trim();
    if (name.length < 2) {
      setAddCategoryError(t("Emri i kategorisë duhet të ketë të paktën 2 karaktere.", "Category name must be at least 2 characters."));
      return;
    }
    setAddingCategory(true);
    setAddCategoryError(null);
    const result = await adminApi("/api/admin/categories", { method: "POST", body: { name } });
    setAddingCategory(false);
    if (!result.ok) {
      setAddCategoryError(result.error.fieldErrors?.name ?? result.error.message);
      return;
    }
    setNewCategoryName("");
    afterChange(t(`Kategoria “${name}” u shtua.`, `Added the “${name}” category.`));
  };

  const saveCategory = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingCategory) return;
    const name = editingCategory.name.trim();
    if (name.length < 2) {
      setEditCategoryError(t("Emri i kategorisë duhet të ketë të paktën 2 karaktere.", "Category name must be at least 2 characters."));
      return;
    }
    setSavingCategory(true);
    setEditCategoryError(null);
    const result = await adminApi(`/api/admin/categories/${editingCategory.id}`, { method: "PATCH", body: { name } });
    setSavingCategory(false);
    if (!result.ok) {
      setEditCategoryError(result.error.fieldErrors?.name ?? result.error.message);
      return;
    }
    setEditingCategory(null);
    afterChange(t(`Kategoria u riemërtua në “${name}”.`, `Renamed the category to “${name}”.`));
  };

  const deleteCategory = async (category: Category) => {
    setConfirmBusy(true);
    setConfirmError(null);
    const result = await adminApi(`/api/admin/categories/${category.id}`, { method: "DELETE" });
    setConfirmBusy(false);
    if (!result.ok) {
      setConfirmError(result.error.message);
      return;
    }
    setConfirmCategory(null);
    afterChange(t(`Kategoria “${category.name}” u fshi.`, `Deleted the “${category.name}” category.`));
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={t("Shërbimet", "Services")}
        title={t("Shërbimet dhe katalogu", "Services & catalogue")}
        description={t(
          "Gjithçka që klientët mund të shfletojnë dhe rezervojnë. Çmimet, kohëzgjatjet dhe përshkrimet përditësohen menjëherë në faqen tuaj.",
          "Everything customers can browse and book. Prices, durations and descriptions update on your website instantly.",
        )}
        actions={
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => setModal({ service: null })}>
            <IconPlus className="h-4 w-4" /> {t("Shto shërbim", "Add service")}
          </button>
        }
      />

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {pageError ? <Alert tone="error">{pageError}</Alert> : null}

      <section className="admin-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sand text-espresso">
              <IconGrid className="h-4 w-4" />
            </span>
            <h2 className="font-serif text-xl font-semibold text-ink">{t("Kategoritë", "Categories")}</h2>
            <span className="admin-badge bg-sand text-taupe">{categories.length}</span>
          </div>
          <p className="text-xs text-taupe">
            {t(
              "Kategoritë i grupojnë shërbimet në faqen tuaj dhe në procesin e rezervimit.",
              "Categories group services on your website and in the booking flow.",
            )}
          </p>
        </div>

        {categories.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line-strong bg-linen px-4 py-4 text-sm text-taupe">
            {t(
              "Ende pa kategori. Shtoni kategorinë e parë më poshtë, më pas krijoni shërbimet brenda saj.",
              "No categories yet. Add your first category below, then create services inside it.",
            )}
          </p>
        ) : (
          <ul className="mt-4 flex flex-wrap items-center gap-2">
            {categories.map((category) =>
              editingCategory?.id === category.id ? (
                <li key={category.id}>
                  <form onSubmit={saveCategory} className="flex flex-wrap items-center gap-1.5 rounded-xl border border-espresso/30 bg-cream p-1.5">
                    <label className="sr-only" htmlFor={`edit-category-${category.id}`}>
                      {t("Emri i kategorisë", "Category name")}
                    </label>
                    <input
                      id={`edit-category-${category.id}`}
                      value={editingCategory.name}
                      onChange={(event) => setEditingCategory({ id: category.id, name: event.target.value })}
                      className="admin-input !w-44 !py-1.5 !text-xs"
                      maxLength={50}
                      autoFocus
                      aria-invalid={Boolean(editCategoryError)}
                    />
                    <button type="submit" className="admin-btn admin-btn-primary admin-btn-sm" disabled={savingCategory}>
                      {savingCategory ? <Spinner className="h-3.5 w-3.5" /> : <IconCheck className="h-3.5 w-3.5" />} {t("Ruaj", "Save")}
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn-ghost admin-btn-sm"
                      disabled={savingCategory}
                      onClick={() => {
                        setEditingCategory(null);
                        setEditCategoryError(null);
                      }}
                    >
                      <IconX className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </li>
              ) : (
                <li
                  key={category.id}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-linen py-1 pr-1 pl-3 text-xs font-bold text-ink"
                >
                  {category.name}
                  <span className="ml-1 rounded-full bg-sand px-1.5 py-0.5 text-[0.65rem] font-bold text-taupe">
                    {category.serviceCount ?? 0}
                  </span>
                  <button
                    type="button"
                    className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-taupe hover:bg-sand hover:text-ink"
                    aria-label={t(`Riemërto ${category.name}`, `Rename ${category.name}`)}
                    onClick={() => {
                      setEditCategoryError(null);
                      setEditingCategory({ id: category.id, name: category.name });
                    }}
                  >
                    <IconPencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-taupe hover:bg-danger-soft hover:text-danger"
                    aria-label={t(`Fshij ${category.name}`, `Delete ${category.name}`)}
                    onClick={() => {
                      setConfirmError(null);
                      setConfirmCategory(category);
                    }}
                  >
                    <IconTrash className="h-3.5 w-3.5" />
                  </button>
                </li>
              ),
            )}
          </ul>
        )}
        {editCategoryError ? <p className="admin-field-error">{editCategoryError}</p> : null}

        <form onSubmit={addCategory} noValidate className="mt-4 flex flex-wrap items-start gap-2 border-t border-line pt-4">
          <div className="min-w-[12rem] flex-1">
            <label htmlFor="new-category" className="sr-only">
              {t("Emri i kategorisë së re", "New category name")}
            </label>
            <input
              id="new-category"
              value={newCategoryName}
              onChange={(event) => {
                setNewCategoryName(event.target.value);
                setAddCategoryError(null);
              }}
              className="admin-input"
              placeholder={t("Emri i kategorisë së re (p.sh. Qerpikë)", "New category name (e.g. Lashes)")}
              maxLength={50}
              aria-invalid={Boolean(addCategoryError)}
            />
            {addCategoryError ? <p className="admin-field-error">{addCategoryError}</p> : null}
          </div>
          <button type="submit" className="admin-btn admin-btn-secondary" disabled={addingCategory}>
            {addingCategory ? <Spinner /> : <IconPlus className="h-4 w-4" />} {t("Shto kategorinë", "Add category")}
          </button>
        </form>
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl font-semibold text-ink">
            {t("Të gjitha shërbimet", "All services")} <span className="text-lg font-medium text-taupe">({services.length})</span>
          </h2>
          <p className="text-xs text-taupe">
            {t(
              "Shërbimet e fshehura mbeten në regjistrat tuaj por zhduken nga faqja publike.",
              "Hidden services stay in your records but disappear from the public site.",
            )}
          </p>
        </div>

        {services.length === 0 ? (
          <div className="admin-card mt-3">
            <EmptyState
              icon={<IconScissors className="h-5 w-5" />}
              title={t("Ende pa shërbime", "No services yet")}
              description={t(
                "Shtoni shërbimin tuaj të parë që klientët të fillojnë të rezervojnë online.",
                "Add your first service so customers can start booking online.",
              )}
              action={
                <button type="button" className="admin-btn admin-btn-primary" onClick={() => setModal({ service: null })}>
                  <IconPlus className="h-4 w-4" /> {t("Shto shërbim", "Add service")}
                </button>
              }
            />
          </div>
        ) : (
          <div className="mt-3 grid gap-3 xl:grid-cols-2">
            {services.map((service) => (
              <article
                key={service.id}
                className={`admin-card flex flex-col gap-4 p-4 sm:flex-row ${service.isActive ? "" : "bg-linen/80"}`}
              >
                <div className="h-28 w-full shrink-0 overflow-hidden rounded-xl border border-line bg-sand sm:h-28 sm:w-28">
                  {service.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={service.imageUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-taupe">
                      <IconScissors className="h-6 w-6" />
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="admin-badge bg-sand text-ink-soft">{service.categoryName}</span>
                    {service.isDemo ? <DemoBadge /> : null}
                    <span className={`admin-badge ${service.isActive ? "status-confirmed" : "bg-sand text-taupe"}`}>
                      {service.isActive ? t("Aktiv", "Live") : t("I fshehur", "Hidden")}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-serif text-xl leading-tight font-semibold text-ink">{service.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-taupe">
                    {service.description || t("Ende pa përshkrim.", "No description yet.")}
                  </p>
                  <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold text-ink">
                    <span>{formatMoney(service.priceCents, currency, lang)}</span>
                    <span className="text-xs font-semibold text-taupe">{formatDuration(service.durationMinutes, lang)}</span>
                    <span className="text-xs font-semibold text-taupe">
                      {service.staffIds.length} {service.staffIds.length === 1 ? t("specialist", "specialist") : t("specialistë", "specialists")}
                    </span>
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                    <button
                      type="button"
                      className="admin-btn admin-btn-secondary admin-btn-sm"
                      onClick={() => setModal({ service })}
                    >
                      <IconPencil className="h-3.5 w-3.5" /> {t("Ndrysho", "Edit")}
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn-secondary admin-btn-sm"
                      onClick={() => {
                        setConfirmError(null);
                        setConfirmService(service);
                      }}
                    >
                      <IconTrash className="h-3.5 w-3.5" /> {t("Fshij", "Delete")}
                    </button>
                    <label className="ml-auto flex cursor-pointer items-center gap-2 text-[0.7rem] font-bold text-taupe">
                      {service.isActive ? t("Aktiv", "Live") : t("I fshehur", "Hidden")}
                      <Toggle
                        checked={service.isActive}
                        onChange={() => void toggleActive(service)}
                        label={t(`Shfaq ${service.name} në faqe`, `Show ${service.name} on the website`)}
                        disabled={toggleBusyId === service.id}
                      />
                    </label>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {modal ? (
        <ServiceFormModal
          key={modal.service?.id ?? "new"}
          service={modal.service}
          categories={categories}
          staff={staff}
          currency={currency}
          onClose={() => setModal(null)}
          onSaved={(message) => {
            setModal(null);
            afterChange(message);
          }}
        />
      ) : null}

      {confirmService ? (
        <ConfirmDialog
          title={t(`Të fshihet “${confirmService.name}”?`, `Delete “${confirmService.name}”?`)}
          message={t(
            "Kjo e heq shërbimin nga faqja juaj dhe nga procesi i rezervimit. Shërbimet me takime të ardhshme nuk mund të fshihen — fshihni ato në vend të kësaj.",
            "This removes the service from your website and booking flow. Services with upcoming appointments cannot be deleted — hide them instead.",
          )}
          confirmLabel={t("Fshij shërbimin", "Delete service")}
          loading={confirmBusy}
          error={confirmError}
          onCancel={() => {
            setConfirmService(null);
            setConfirmError(null);
          }}
          onConfirm={() => void deleteService(confirmService)}
        />
      ) : null}

      {confirmCategory ? (
        <ConfirmDialog
          title={t(`Të fshihet kategoria “${confirmCategory.name}”?`, `Delete the “${confirmCategory.name}” category?`)}
          message={t(
            "Kategoritë mund të fshihen vetëm kur janë bosh. Së pari zhvendosni ose fshini shërbimet brenda saj.",
            "Categories can only be deleted once they are empty. Move or delete the services inside it first.",
          )}
          confirmLabel={t("Fshij kategorinë", "Delete category")}
          loading={confirmBusy}
          error={confirmError}
          onCancel={() => {
            setConfirmCategory(null);
            setConfirmError(null);
          }}
          onConfirm={() => void deleteCategory(confirmCategory)}
        />
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Add / edit service modal
// ---------------------------------------------------------------------------

function ServiceFormModal({
  service,
  categories,
  staff,
  currency,
  onClose,
  onSaved,
}: {
  service: ServiceWithStaff | null;
  categories: Category[];
  staff: StaffLite[];
  currency: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const t = useT();
  const [name, setName] = useState(service?.name ?? "");
  const [categoryId, setCategoryId] = useState(
    service ? String(service.categoryId) : categories[0] ? String(categories[0].id) : "",
  );
  const [description, setDescription] = useState(service?.description ?? "");
  const [price, setPrice] = useState(service ? centsToInput(service.priceCents) : "");
  const [duration, setDuration] = useState(service ? String(service.durationMinutes) : "45");
  const [imageUrl, setImageUrl] = useState(service?.imageUrl ?? "");
  const [staffIds, setStaffIds] = useState<number[]>(() =>
    service ? service.staffIds : staff.filter((member) => member.isActive).map((member) => member.id),
  );
  const [isActive, setIsActive] = useState(service?.isActive ?? true);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const toggleStaff = (id: number) => {
    setStaffIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) nextErrors.name = t("Emri i shërbimit duhet të ketë të paktën 2 karaktere.", "Service name must be at least 2 characters.");
    if (!categoryId) nextErrors.categoryId = t("Ju lutemi zgjidhni një kategori.", "Please choose a category.");
    const priceNumber = Number(price.replace(",", "."));
    if (price.trim() === "" || !Number.isFinite(priceNumber) || priceNumber < 0) {
      nextErrors.priceCents = t("Shkruani një çmim të vlefshëm, p.sh. 35 ose 35.50.", "Enter a valid price, e.g. 35 or 35.50.");
    }
    const durationNumber = Number(duration);
    if (!Number.isInteger(durationNumber) || durationNumber < 5 || durationNumber > 600) {
      nextErrors.durationMinutes = t(
        "Kohëzgjatja duhet të jetë një numër i plotë midis 5 dhe 600 minutash.",
        "Duration must be a whole number between 5 and 600 minutes.",
      );
    }
    if (!imageUrl) nextErrors.imageUrl = t("Ju lutemi ngarkoni një foto për këtë shërbim.", "Please upload a photo for this service.");
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    const payload = {
      name: name.trim(),
      categoryId: Number(categoryId),
      description,
      priceCents: Math.round(priceNumber * 100),
      durationMinutes: durationNumber,
      imageUrl,
      staffIds,
      isActive,
    };
    const result = service
      ? await adminApi(`/api/admin/services/${service.id}`, { method: "PATCH", body: payload })
      : await adminApi("/api/admin/services", { method: "POST", body: payload });
    setSaving(false);
    if (!result.ok) {
      setMessage(result.error.message);
      setErrors(result.error.fieldErrors ?? {});
      return;
    }
    onSaved(
      service
        ? t(`“${payload.name}” u përditësua.`, `Updated “${payload.name}”.`)
        : t(`“${payload.name}” u shtua në katalogun tuaj.`, `Added “${payload.name}” to your catalogue.`),
    );
  };

  return (
    <Modal
      title={service ? t("Ndrysho shërbimin", "Edit service") : t("Shto një shërbim", "Add a service")}
      subtitle={t(
        "Klientët i shohin këto informacione në faqen tuaj dhe gjatë rezervimit.",
        "Customers see this information on your website and in the booking wizard.",
      )}
      onClose={() => {
        if (!saving) onClose();
      }}
      size="lg"
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} disabled={saving}>
            {t("Anulo", "Cancel")}
          </button>
          <button type="submit" form="service-form" className="admin-btn admin-btn-primary" disabled={saving || categories.length === 0}>
            {saving ? <Spinner /> : <IconCheck className="h-4 w-4" />} {service ? t("Ruaj ndryshimet", "Save changes") : t("Shto shërbimin", "Add service")}
          </button>
        </>
      }
    >
      <form id="service-form" onSubmit={submit} noValidate className="space-y-4">
        {message ? <Alert tone="error">{message}</Alert> : null}
        {categories.length === 0 ? (
          <Alert tone="warning">
            {t(
              "Krijoni së pari një kategori — çdo shërbim i përket një kategorie.",
              "Create a category first — every service belongs to one category.",
            )}
          </Alert>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="service-name" className="admin-label">
              {t("Emri i shërbimit", "Service name")} <span className="text-danger">*</span>
            </label>
            <input
              id="service-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="admin-input"
              placeholder={t("p.sh. Manikyr gel", "e.g. Gel Manicure")}
              maxLength={100}
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name ? <p className="admin-field-error">{errors.name}</p> : null}
          </div>

          <div>
            <label htmlFor="service-category" className="admin-label">
              {t("Kategoria", "Category")} <span className="text-danger">*</span>
            </label>
            <select
              id="service-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="admin-input"
              aria-invalid={Boolean(errors.categoryId)}
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            {errors.categoryId ? <p className="admin-field-error">{errors.categoryId}</p> : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="service-price" className="admin-label">
                {t("Çmimi", "Price")} ({currency}) <span className="text-danger">*</span>
              </label>
              <input
                id="service-price"
                inputMode="decimal"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                className="admin-input"
                placeholder="35.00"
                aria-invalid={Boolean(errors.priceCents)}
              />
              {errors.priceCents ? <p className="admin-field-error">{errors.priceCents}</p> : null}
            </div>
            <div>
              <label htmlFor="service-duration" className="admin-label">
                {t("Minuta", "Minutes")} <span className="text-danger">*</span>
              </label>
              <input
                id="service-duration"
                type="number"
                min={5}
                max={600}
                step={5}
                value={duration}
                onChange={(event) => setDuration(event.target.value)}
                className="admin-input"
                aria-invalid={Boolean(errors.durationMinutes)}
              />
              {errors.durationMinutes ? <p className="admin-field-error">{errors.durationMinutes}</p> : null}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="service-description" className="admin-label">
              {t("Përshkrimi", "Description")}
            </label>
            <textarea
              id="service-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="admin-input min-h-[5.5rem] resize-y"
              placeholder={t(
                "Çfarë përfshihet, sa zgjat, si kujdesemi pas tij…",
                "What is included, how long it lasts, aftercare…",
              )}
              maxLength={1000}
            />
            {errors.description ? <p className="admin-field-error">{errors.description}</p> : null}
          </div>

          <div className="sm:col-span-2">
            <ImageUploadField
              label={t("Fotoja e shërbimit", "Service photo")}
              required
              value={imageUrl}
              onChange={setImageUrl}
              error={errors.imageUrl}
              previewClassName="h-32 w-full"
            />
          </div>

          <div className="sm:col-span-2">
            <span className="admin-label">{t("Kush mund ta kryejë këtë shërbim?", "Who can perform this service?")}</span>
            {staff.length === 0 ? (
              <p className="admin-hint">
                {t(
                  "Ende pa anëtarë të ekipit — mund të caktoni specialistë pasi t'i shtoni te Ekipi.",
                  "No team members yet — you can assign specialists after adding them under Team.",
                )}
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {staff.map((member) => (
                  <label
                    key={member.id}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                      staffIds.includes(member.id) ? "border-espresso/40 bg-sand text-ink" : "border-line bg-cream text-ink-soft"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={staffIds.includes(member.id)}
                      onChange={() => toggleStaff(member.id)}
                      className="h-4 w-4 accent-espresso"
                    />
                    {member.name}
                    {member.isActive ? null : <span className="text-xs font-medium text-taupe">{t("(joaktiv)", "(inactive)")}</span>}
                  </label>
                ))}
              </div>
            )}
            <p className="admin-hint">
              {t(
                "Vetëm specialistët e zgjedhur shfaqen si opsione kur klientët rezervojnë këtë shërbim.",
                "Only selected specialists appear as choices when customers book this service.",
              )}
            </p>
            {errors.staffIds ? <p className="admin-field-error">{errors.staffIds}</p> : null}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-linen px-3.5 py-3 sm:col-span-2">
            <div>
              <p className="text-sm font-bold text-ink">{t("E dukshme në faqe", "Visible on website")}</p>
              <p className="text-xs text-taupe">
                {t("Fikeni për ta fshehur këtë shërbim pa e fshirë.", "Turn off to hide this service without deleting it.")}
              </p>
            </div>
            <Toggle checked={isActive} onChange={setIsActive} label={t("E dukshme në faqe", "Visible on website")} />
          </div>
        </div>
      </form>
    </Modal>
  );
}
