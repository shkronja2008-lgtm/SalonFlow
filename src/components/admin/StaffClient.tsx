"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { adminApi } from "@/components/admin/api";
import {
  AdminPageHeader,
  Alert,
  ConfirmDialog,
  EmptyState,
  ImageUploadField,
  Modal,
  Spinner,
  Toggle,
} from "@/components/admin/ui";
import {
  IconCheck,
  IconClock,
  IconCoffee,
  IconPencil,
  IconPlus,
  IconTrash,
  IconUsers,
  IconX,
} from "@/components/icons";
import { dayShort, formatDateMedium, initials, weekdaysFor } from "@/lib/format";
import { useLang, useT } from "@/components/LangProvider";
import type { Lang } from "@/lib/i18n";
import type { BusinessHours, Staff } from "@/lib/types";

export interface ServiceLite {
  id: number;
  name: string;
  categoryName: string;
  isActive: boolean;
}

interface StaffClientProps {
  staff: Staff[];
  services: ServiceLite[];
  businessHours: BusinessHours[];
  today: string;
}

function hoursSummary(member: Staff, lang: Lang): string {
  if (member.hours.length === 0) return "";
  const days = member.hours
    .slice()
    .sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7))
    .map((entry) => dayShort(entry.dayOfWeek, lang));
  return days.join(", ");
}

export function StaffClient({ staff, services, businessHours, today }: StaffClientProps) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modal, setModal] = useState<{ member: Staff | null } | null>(null);
  const [confirmMember, setConfirmMember] = useState<Staff | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [toggleBusyId, setToggleBusyId] = useState<number | null>(null);

  const serviceNameById = new Map(services.map((service) => [service.id, service.name]));

  const afterChange = (message: string) => {
    setNotice(message);
    setPageError(null);
    router.refresh();
  };

  const toggleActive = async (member: Staff) => {
    setToggleBusyId(member.id);
    setPageError(null);
    const result = await adminApi(`/api/admin/staff/${member.id}`, {
      method: "PATCH",
      body: { isActive: !member.isActive },
    });
    setToggleBusyId(null);
    if (!result.ok) {
      setPageError(result.error.message);
      return;
    }
    afterChange(
      !member.isActive
        ? t(`${member.name} tani mund të rezervohet në faqen tuaj.`, `${member.name} is now bookable on your website.`)
        : t(`${member.name} u fsheh nga faqja publike.`, `${member.name} is now hidden from the public site.`),
    );
  };

  const deleteMember = async (member: Staff) => {
    setConfirmBusy(true);
    setConfirmError(null);
    const result = await adminApi(`/api/admin/staff/${member.id}`, { method: "DELETE" });
    setConfirmBusy(false);
    if (!result.ok) {
      setConfirmError(result.error.message);
      return;
    }
    setConfirmMember(null);
    afterChange(t(`${member.name} u fshi nga ekipi.`, `Deleted ${member.name} from the team.`));
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={t("Ekipi", "Team")}
        title={t("Specialistët dhe oraret", "Specialists & schedules")}
        description={t(
          "Shtoni ekipin tuaj, zgjidhni cilat shërbime kryen secili dhe caktoni oraret javore, pushimet e përsëritura dhe ditët e lira.",
          "Add your team, choose which services each person performs, and set their weekly hours, recurring breaks and days off.",
        )}
        actions={
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => setModal({ member: null })}>
            <IconPlus className="h-4 w-4" /> {t("Shto anëtar ekipi", "Add team member")}
          </button>
        }
      />

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {pageError ? <Alert tone="error">{pageError}</Alert> : null}

      {staff.length === 0 ? (
        <div className="admin-card">
          <EmptyState
            icon={<IconUsers className="h-5 w-5" />}
            title={t("Ende pa anëtarë ekipi", "No team members yet")}
            description={t(
              "Shtoni specialistë që klientët të zgjedhin kush kujdeset për ta gjatë rezervimit.",
              "Add specialists so customers can choose who looks after them when booking.",
            )}
            action={
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => setModal({ member: null })}>
                <IconPlus className="h-4 w-4" /> {t("Shto anëtar ekipi", "Add team member")}
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {staff.map((member) => {
            const upcomingTimeOff = member.timeOff
              .filter((entry) => entry.date >= today)
              .sort((a, b) => a.date.localeCompare(b.date));
            const nextOff = upcomingTimeOff[0];
            return (
              <article key={member.id} className={`admin-card p-4 sm:p-5 ${member.isActive ? "" : "bg-linen/80"}`}>
                <div className="flex items-start gap-4">
                  {member.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={member.imageUrl}
                      alt=""
                      className="h-16 w-16 shrink-0 rounded-full border border-line object-cover"
                    />
                  ) : (
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-sand font-serif text-xl font-semibold text-espresso">
                      {initials(member.name)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="font-serif text-xl leading-tight font-semibold text-ink">{member.name}</h3>
                      <span className={`admin-badge ${member.isActive ? "status-confirmed" : "bg-sand text-taupe"}`}>
                        {member.isActive ? t("Aktiv", "Active") : t("I fshehur", "Hidden")}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-bold tracking-wide text-caramel-deep uppercase">
                      {member.role || t("Anëtar i ekipit", "Team member")}
                    </p>
                    {member.bio ? (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-taupe">{member.bio}</p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 text-xs">
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sand text-espresso">
                      <IconClock className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-ink-soft">
                        {member.hours.length === 0
                          ? t("Ende pa orare pune", "No working hours set")
                          : t(`Punon ${hoursSummary(member, lang)}`, `Works ${hoursSummary(member, lang)}`)}
                      </p>
                      {member.hours.length > 0 ? (
                        <p className="mt-0.5 text-taupe">
                          {member.hours
                            .slice()
                            .sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7))
                            .map((entry) => `${dayShort(entry.dayOfWeek, lang)} ${entry.startTime}–${entry.endTime}`)
                            .join(" · ")}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sand text-espresso">
                      <IconCoffee className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-ink-soft">
                        {member.breaks.length === 0
                          ? t("Pa pushime të përsëritura", "No recurring breaks")
                          : t(
                              `${member.breaks.length} pushim${member.breaks.length === 1 ? "" : "e"} të përsëritura`,
                              `${member.breaks.length} recurring ${member.breaks.length === 1 ? "break" : "breaks"}`,
                            )}
                      </p>
                      {nextOff ? (
                        <p className="mt-0.5 text-taupe">
                          {t(`Ditë e lirë pasardhëse: ${formatDateMedium(nextOff.date, lang)}`, `Next day off: ${formatDateMedium(nextOff.date, lang)}`)}
                          {nextOff.startTime && nextOff.endTime
                            ? ` (${nextOff.startTime}–${nextOff.endTime})`
                            : t(" (ditë e plotë)", " (full day)")}
                          {nextOff.reason ? ` — ${nextOff.reason}` : ""}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {member.serviceIds.length === 0 ? (
                      <span className="text-taupe">{t("Ende pa shërbime të caktuara", "No services assigned yet")}</span>
                    ) : (
                      member.serviceIds.slice(0, 6).map((serviceId) => (
                        <span key={serviceId} className="rounded-full bg-sand px-2 py-0.5 text-[0.68rem] font-bold text-ink-soft">
                          {serviceNameById.get(serviceId) ?? t("Shërbim", "Service")}
                        </span>
                      ))
                    )}
                    {member.serviceIds.length > 6 ? (
                      <span className="rounded-full bg-sand px-2 py-0.5 text-[0.68rem] font-bold text-taupe">
                        +{member.serviceIds.length - 6} {t("të tjera", "more")}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary admin-btn-sm"
                    onClick={() => setModal({ member })}
                  >
                    <IconPencil className="h-3.5 w-3.5" /> {t("Ndrysho", "Edit")}
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary admin-btn-sm"
                    onClick={() => {
                      setConfirmError(null);
                      setConfirmMember(member);
                    }}
                  >
                    <IconTrash className="h-3.5 w-3.5" /> {t("Fshij", "Delete")}
                  </button>
                  <label className="ml-auto flex cursor-pointer items-center gap-2 text-[0.7rem] font-bold text-taupe">
                    {member.isActive ? t("E rezervueshme", "Bookable") : t("I fshehur", "Hidden")}
                    <Toggle
                      checked={member.isActive}
                      onChange={() => void toggleActive(member)}
                      label={t(`Shfaq ${member.name} në faqe`, `Show ${member.name} on the website`)}
                      disabled={toggleBusyId === member.id}
                    />
                  </label>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modal ? (
        <StaffFormModal
          key={modal.member?.id ?? "new"}
          member={modal.member}
          services={services}
          businessHours={businessHours}
          onClose={() => setModal(null)}
          onSaved={(message) => {
            setModal(null);
            afterChange(message);
          }}
        />
      ) : null}

      {confirmMember ? (
        <ConfirmDialog
          title={t(`Të hiqet ${confirmMember.name}?`, `Remove ${confirmMember.name}?`)}
          message={t(
            "Anëtarët e ekipit me histori takimesh nuk mund të fshihen — fshihni ata me çelësin “E rezervueshme” për të ruajtur regjistrat dhe takimet e kaluara.",
            "Team members with appointment history cannot be deleted — hide them with the Bookable switch instead to keep their records and past appointments.",
          )}
          confirmLabel={t("Fshij anëtarin e ekipit", "Delete team member")}
          loading={confirmBusy}
          error={confirmError}
          onCancel={() => {
            setConfirmMember(null);
            setConfirmError(null);
          }}
          onConfirm={() => void deleteMember(confirmMember)}
        />
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Add / edit team member modal
// ---------------------------------------------------------------------------

interface DayHoursDraft {
  dayOfWeek: number;
  enabled: boolean;
  start: string;
  end: string;
}

interface BreakDraft {
  key: string;
  dayOfWeek: number;
  start: string;
  end: string;
  label: string;
}

interface TimeOffDraft {
  key: string;
  date: string;
  fullDay: boolean;
  start: string;
  end: string;
  reason: string;
}

function StaffFormModal({
  member,
  services,
  businessHours,
  onClose,
  onSaved,
}: {
  member: Staff | null;
  services: ServiceLite[];
  businessHours: BusinessHours[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const t = useT();
  const lang = useLang();
  const weekdayOptions = weekdaysFor(lang);
  const keyCounter = useRef(0);
  const nextKey = (prefix: string) => {
    keyCounter.current += 1;
    return `${prefix}-${keyCounter.current}`;
  };

  const [name, setName] = useState(member?.name ?? "");
  const [role, setRole] = useState(member?.role ?? "");
  const [bio, setBio] = useState(member?.bio ?? "");
  const [imageUrl, setImageUrl] = useState(member?.imageUrl ?? "");
  const [isActive, setIsActive] = useState(member?.isActive ?? true);
  const [serviceIds, setServiceIds] = useState<number[]>(member?.serviceIds ?? []);

  const [hours, setHours] = useState<DayHoursDraft[]>(() =>
    weekdayOptions.map((day) => {
      const existing = member?.hours.find((entry) => entry.dayOfWeek === day.value);
      const businessDay = businessHours.find((entry) => entry.dayOfWeek === day.value);
      if (existing) {
        return { dayOfWeek: day.value, enabled: true, start: existing.startTime, end: existing.endTime };
      }
      const fallbackStart = businessDay?.openTime ?? "09:00";
      const fallbackEnd = businessDay?.closeTime ?? "17:00";
      if (!member) {
        return {
          dayOfWeek: day.value,
          enabled: Boolean(businessDay && !businessDay.isClosed),
          start: fallbackStart,
          end: fallbackEnd,
        };
      }
      return { dayOfWeek: day.value, enabled: false, start: fallbackStart, end: fallbackEnd };
    }),
  );

  const [breaks, setBreaks] = useState<BreakDraft[]>(() =>
    (member?.breaks ?? []).map((entry, index) => ({
      key: `existing-break-${index}`,
      dayOfWeek: entry.dayOfWeek,
      start: entry.startTime,
      end: entry.endTime,
      label: entry.label,
    })),
  );

  const [timeOff, setTimeOff] = useState<TimeOffDraft[]>(() =>
    (member?.timeOff ?? []).map((entry, index) => ({
      key: `existing-off-${index}`,
      date: entry.date,
      fullDay: !entry.startTime || !entry.endTime,
      start: entry.startTime ?? "",
      end: entry.endTime ?? "",
      reason: entry.reason,
    })),
  );

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const updateHour = (dayOfWeek: number, patch: Partial<DayHoursDraft>) => {
    setHours((current) => current.map((entry) => (entry.dayOfWeek === dayOfWeek ? { ...entry, ...patch } : entry)));
  };

  const updateBreak = (key: string, patch: Partial<BreakDraft>) => {
    setBreaks((current) => current.map((entry) => (entry.key === key ? { ...entry, ...patch } : entry)));
  };

  const updateTimeOff = (key: string, patch: Partial<TimeOffDraft>) => {
    setTimeOff((current) => current.map((entry) => (entry.key === key ? { ...entry, ...patch } : entry)));
  };

  const toggleService = (id: number) => {
    setServiceIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) nextErrors.name = t("Emri duhet të ketë të paktën 2 karaktere.", "Name must be at least 2 characters.");
    const enabledHours = hours.filter((entry) => entry.enabled);
    if (enabledHours.some((entry) => !entry.start || !entry.end || entry.start >= entry.end)) {
      nextErrors.hours = t(
        "Kontrolloni oraret: çdo ditë e aktivizuar duhet të ketë orë fillimi dhe mbarimi, me mbarimin pas fillimit.",
        "Check working hours: each enabled day needs a start and end time, with the end after the start.",
      );
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      name: name.trim(),
      role,
      bio,
      imageUrl,
      isActive,
      serviceIds,
      hours: enabledHours.map((entry) => ({
        dayOfWeek: entry.dayOfWeek,
        startTime: entry.start,
        endTime: entry.end,
      })),
      breaks: breaks.map((entry) => ({
        dayOfWeek: entry.dayOfWeek,
        startTime: entry.start,
        endTime: entry.end,
        label: entry.label,
      })),
      timeOff: timeOff.map((entry) => ({
        date: entry.date,
        startTime: entry.fullDay ? "" : entry.start,
        endTime: entry.fullDay ? "" : entry.end,
        reason: entry.reason,
      })),
    };

    setSaving(true);
    const result = member
      ? await adminApi(`/api/admin/staff/${member.id}`, { method: "PATCH", body: payload })
      : await adminApi("/api/admin/staff", { method: "POST", body: payload });
    setSaving(false);
    if (!result.ok) {
      setMessage(result.error.message);
      setErrors(result.error.fieldErrors ?? {});
      return;
    }
    onSaved(
      member
        ? t(`Profili dhe orari i ${payload.name} u përditësuan.`, `Updated ${payload.name}’s profile and schedule.`)
        : t(`${payload.name} u shtua në ekipin tuaj.`, `${payload.name} was added to your team.`),
    );
  };

  const firstEnabledDay = hours.find((entry) => entry.enabled)?.dayOfWeek ?? 1;

  return (
    <Modal
      title={member ? t(`Ndrysho ${member.name}`, `Edit ${member.name}`) : t("Shto një anëtar ekipi", "Add a team member")}
      subtitle={t(
        "Profili, shërbimet dhe disponueshmëria — klientët shohin vetëm anëtarët aktivë të ekipit në faqen tuaj.",
        "Profile, services and availability — customers only see active team members on your website.",
      )}
      onClose={() => {
        if (!saving) onClose();
      }}
      size="xl"
      footer={
        <>
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} disabled={saving}>
            {t("Anulo", "Cancel")}
          </button>
          <button type="submit" form="staff-form" className="admin-btn admin-btn-primary" disabled={saving}>
            {saving ? <Spinner /> : <IconCheck className="h-4 w-4" />} {member ? t("Ruaj ndryshimet", "Save changes") : t("Shto anëtarin e ekipit", "Add team member")}
          </button>
        </>
      }
    >
      <form id="staff-form" onSubmit={submit} noValidate className="space-y-6">
        {message ? <Alert tone="error">{message}</Alert> : null}

        {/* Profile ---------------------------------------------------------- */}
        <section>
          <h3 className="font-serif text-lg font-semibold text-ink">{t("Profili", "Profile")}</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="staff-name" className="admin-label">
                {t("Emri i plotë", "Full name")} <span className="text-danger">*</span>
              </label>
              <input
                id="staff-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="admin-input"
                placeholder={t("p.sh. Elira Krasniqi", "e.g. Elira Krasniqi")}
                maxLength={80}
                aria-invalid={Boolean(errors.name)}
              />
              {errors.name ? <p className="admin-field-error">{errors.name}</p> : null}
            </div>
            <div>
              <label htmlFor="staff-role" className="admin-label">
                {t("Roli / titulli", "Role / title")}
              </label>
              <input
                id="staff-role"
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className="admin-input"
                placeholder={t("p.sh. Specialiste e lartë thonjve", "e.g. Senior Nail Artist")}
                maxLength={80}
              />
              {errors.role ? <p className="admin-field-error">{errors.role}</p> : null}
            </div>
            <div className="sm:col-span-2">
              <ImageUploadField
                label={t("Fotoja e profilit", "Profile photo")}
                value={imageUrl}
                onChange={setImageUrl}
                error={errors.imageUrl}
                previewClassName="h-36 w-full"
                hint={t(
                  "JPG, PNG ose WebP deri në 4 MB. Kur është bosh, në faqe shfaqen inicialet.",
                  "JPG, PNG or WebP up to 4 MB. When empty, initials are shown on the website.",
                )}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="staff-bio" className="admin-label">
                {t("Biografi e shkurtër", "Short bio")}
              </label>
              <textarea
                id="staff-bio"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                className="admin-input min-h-[5rem] resize-y"
                placeholder={t(
                  "Përvoja, specialitetet dhe çfarë mund të presin klientët.",
                  "Experience, specialities and what clients can expect.",
                )}
                maxLength={1000}
              />
              {errors.bio ? <p className="admin-field-error">{errors.bio}</p> : null}
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-linen px-3.5 py-3 sm:col-span-2">
              <div>
                <p className="text-sm font-bold text-ink">{t("Aktiv dhe i rezervueshëm", "Active & bookable")}</p>
                <p className="text-xs text-taupe">
                  {t(
                    "Fikeni për ta fshehur këtë specialist nga faqja dhe procesi i rezervimit.",
                    "Turn off to hide this specialist from the website and booking wizard.",
                  )}
                </p>
              </div>
              <Toggle checked={isActive} onChange={setIsActive} label={t("Aktiv dhe i rezervueshëm", "Active and bookable")} />
            </div>
          </div>
        </section>

        {/* Services --------------------------------------------------------- */}
        <section className="border-t border-line pt-5">
          <h3 className="font-serif text-lg font-semibold text-ink">{t("Shërbimet që kryen", "Services performed")}</h3>
          {services.length === 0 ? (
            <p className="admin-hint">{t("Ende pa shërbime — krijoni së pari shërbimet.", "No services exist yet — create services first.")}</p>
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {services.map((service) => (
                <label
                  key={service.id}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                    serviceIds.includes(service.id) ? "border-espresso/40 bg-sand text-ink" : "border-line bg-cream text-ink-soft"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={serviceIds.includes(service.id)}
                    onChange={() => toggleService(service.id)}
                    className="h-4 w-4 accent-espresso"
                  />
                  <span className="min-w-0 flex-1 truncate">{service.name}</span>
                  <span className="shrink-0 text-[0.66rem] font-semibold text-taupe">
                    {service.isActive ? service.categoryName : t("Shërbim i fshehur", "Hidden service")}
                  </span>
                </label>
              ))}
            </div>
          )}
          {errors.serviceIds ? <p className="admin-field-error">{errors.serviceIds}</p> : null}
        </section>

        {/* Working hours ---------------------------------------------------- */}
        <section className="border-t border-line pt-5">
          <h3 className="font-serif text-lg font-semibold text-ink">{t("Orari javor i punës", "Weekly working hours")}</h3>
          <p className="admin-hint !mt-1">
            {t(
              "Një interval në ditë. Takimet ofrohen vetëm kur biznesi dhe specialisti janë të hapur njëkohësisht.",
              "One interval per day. Appointments are only offered while both the business and the specialist are open.",
            )}
          </p>
          <div className="mt-3 space-y-2">
            {weekdayOptions.map((day) => {
              const entry = hours.find((item) => item.dayOfWeek === day.value);
              if (!entry) return null;
              return (
                <div
                  key={day.value}
                  className={`flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 ${
                    entry.enabled ? "border-line bg-cream" : "border-line/70 bg-linen"
                  }`}
                >
                  <label className="flex w-32 shrink-0 cursor-pointer items-center gap-2 text-sm font-bold text-ink">
                    <input
                      type="checkbox"
                      checked={entry.enabled}
                      onChange={(event) => updateHour(day.value, { enabled: event.target.checked })}
                      className="h-4 w-4 accent-espresso"
                    />
                    <span className={entry.enabled ? "" : "text-taupe"}>{day.label}</span>
                  </label>
                  {entry.enabled ? (
                    <div className="flex items-center gap-2">
                      <label className="sr-only" htmlFor={`hours-start-${day.value}`}>
                        {t(`Ora e fillimit — ${day.label}`, `${day.label} start time`)}
                      </label>
                      <input
                        id={`hours-start-${day.value}`}
                        type="time"
                        value={entry.start}
                        onChange={(event) => updateHour(day.value, { start: event.target.value })}
                        className="admin-input !w-auto !py-1.5 !text-xs"
                      />
                      <span className="text-xs font-semibold text-taupe">{t("deri", "to")}</span>
                      <label className="sr-only" htmlFor={`hours-end-${day.value}`}>
                        {t(`Ora e mbarimit — ${day.label}`, `${day.label} end time`)}
                      </label>
                      <input
                        id={`hours-end-${day.value}`}
                        type="time"
                        value={entry.end}
                        onChange={(event) => updateHour(day.value, { end: event.target.value })}
                        className="admin-input !w-auto !py-1.5 !text-xs"
                      />
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-taupe">{t("Nuk punon", "Not working")}</span>
                  )}
                </div>
              );
            })}
          </div>
          {errors.hours ? <p className="admin-field-error">{errors.hours}</p> : null}
        </section>

        {/* Recurring breaks ------------------------------------------------- */}
        <section className="border-t border-line pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-semibold text-ink">{t("Pushimet e përsëritura", "Recurring breaks")}</h3>
              <p className="admin-hint !mt-1">
                {t(
                  "Pushime javore si dreka ose koha për punë administrative. Gjatë pushimit nuk ofrohen rezervime.",
                  "Weekly breaks such as lunch or admin time. No bookings are offered during a break.",
                )}
              </p>
            </div>
            <button
              type="button"
              className="admin-btn admin-btn-secondary admin-btn-sm"
              onClick={() =>
                setBreaks((current) => [
                  ...current,
                  { key: nextKey("break"), dayOfWeek: firstEnabledDay, start: "12:00", end: "13:00", label: t("Drekë", "Lunch") },
                ])
              }
            >
              <IconPlus className="h-3.5 w-3.5" /> {t("Shto pushim", "Add break")}
            </button>
          </div>
          {breaks.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-line-strong bg-linen px-3.5 py-3 text-xs text-taupe">
              {t("Pa pushime të përsëritura.", "No recurring breaks.")}
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {breaks.map((entry) => (
                <div key={entry.key} className="grid gap-2 rounded-xl border border-line bg-cream p-2.5 sm:grid-cols-[8.5rem_1fr_1fr_1.2fr_auto] sm:items-center">
                  <label className="sr-only" htmlFor={`${entry.key}-day`}>
                    {t("Dita e pushimit", "Break day")}
                  </label>
                  <select
                    id={`${entry.key}-day`}
                    value={entry.dayOfWeek}
                    onChange={(event) => updateBreak(entry.key, { dayOfWeek: Number(event.target.value) })}
                    className="admin-input !py-1.5 !text-xs"
                  >
                    {weekdayOptions.map((day) => (
                      <option key={day.value} value={day.value}>
                        {day.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      aria-label={t("Ora e fillimit të pushimit", "Break start time")}
                      value={entry.start}
                      onChange={(event) => updateBreak(entry.key, { start: event.target.value })}
                      className="admin-input !py-1.5 !text-xs"
                    />
                    <span className="text-xs text-taupe">–</span>
                    <input
                      type="time"
                      aria-label={t("Ora e mbarimit të pushimit", "Break end time")}
                      value={entry.end}
                      onChange={(event) => updateBreak(entry.key, { end: event.target.value })}
                      className="admin-input !py-1.5 !text-xs"
                    />
                  </div>
                  <input
                    aria-label={t("Etiketa e pushimit", "Break label")}
                    value={entry.label}
                    onChange={(event) => updateBreak(entry.key, { label: event.target.value })}
                    placeholder={t("Etiketa (p.sh. Drekë)", "Label (e.g. Lunch)")}
                    maxLength={50}
                    className="admin-input !py-1.5 !text-xs sm:col-span-2"
                  />
                  <button
                    type="button"
                    onClick={() => setBreaks((current) => current.filter((item) => item.key !== entry.key))}
                    className="inline-flex h-8 w-8 items-center justify-center justify-self-end rounded-full text-taupe hover:bg-danger-soft hover:text-danger"
                    aria-label={t("Hiq pushimin", "Remove break")}
                  >
                    <IconX className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
          {errors.breaks ? <p className="admin-field-error">{errors.breaks}</p> : null}
        </section>

        {/* Time off --------------------------------------------------------- */}
        <section className="border-t border-line pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-semibold text-ink">{t("Ditët e lira dhe mungesat", "Days off & time away")}</h3>
              <p className="admin-hint !mt-1">
                {t(
                  "Pushime, trajnime ose angazhime. Zgjidhni një ditë të plotë ose vetëm një interval kohor.",
                  "Holidays, training or appointments. Choose a full day or just a time window.",
                )}
              </p>
            </div>
            <button
              type="button"
              className="admin-btn admin-btn-secondary admin-btn-sm"
              onClick={() =>
                setTimeOff((current) => [
                  ...current,
                  { key: nextKey("off"), date: "", fullDay: true, start: "", end: "", reason: "" },
                ])
              }
            >
              <IconPlus className="h-3.5 w-3.5" /> {t("Shto ditë të lirë", "Add day off")}
            </button>
          </div>
          {timeOff.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-line-strong bg-linen px-3.5 py-3 text-xs text-taupe">
              {t("Pa ditë të lira të planifikuara.", "No days off scheduled.")}
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {timeOff.map((entry) => (
                <div key={entry.key} className="grid gap-2 rounded-xl border border-line bg-cream p-2.5 sm:grid-cols-[10rem_auto_1fr_auto] sm:items-center">
                  <input
                    type="date"
                    aria-label={t("Data e ditës së lirë", "Day off date")}
                    value={entry.date}
                    onChange={(event) => updateTimeOff(entry.key, { date: event.target.value })}
                    className="admin-input !py-1.5 !text-xs"
                  />
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-ink-soft">
                    <input
                      type="checkbox"
                      checked={entry.fullDay}
                      onChange={(event) => updateTimeOff(entry.key, { fullDay: event.target.checked })}
                      className="h-4 w-4 accent-espresso"
                    />
                    {t("Ditë e plotë", "Full day")}
                  </label>
                  {entry.fullDay ? (
                    <input
                      aria-label={t("Arsyeja", "Reason")}
                      value={entry.reason}
                      onChange={(event) => updateTimeOff(entry.key, { reason: event.target.value })}
                      placeholder={t("Arsyeja (opsionale)", "Reason (optional)")}
                      maxLength={100}
                      className="admin-input !py-1.5 !text-xs"
                    />
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="time"
                        aria-label={t("Fillimi i mungesës", "Time off start")}
                        value={entry.start}
                        onChange={(event) => updateTimeOff(entry.key, { start: event.target.value })}
                        className="admin-input !w-auto !py-1.5 !text-xs"
                      />
                      <span className="text-xs text-taupe">–</span>
                      <input
                        type="time"
                        aria-label={t("Mbarimi i mungesës", "Time off end")}
                        value={entry.end}
                        onChange={(event) => updateTimeOff(entry.key, { end: event.target.value })}
                        className="admin-input !w-auto !py-1.5 !text-xs"
                      />
                      <input
                        aria-label={t("Arsyeja", "Reason")}
                        value={entry.reason}
                        onChange={(event) => updateTimeOff(entry.key, { reason: event.target.value })}
                        placeholder={t("Arsyeja", "Reason")}
                        maxLength={100}
                        className="admin-input !min-w-[7rem] !flex-1 !py-1.5 !text-xs"
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setTimeOff((current) => current.filter((item) => item.key !== entry.key))}
                    className="inline-flex h-8 w-8 items-center justify-center justify-self-end rounded-full text-taupe hover:bg-danger-soft hover:text-danger"
                    aria-label={t("Hiq ditën e lirë", "Remove day off")}
                  >
                    <IconX className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
          {errors.timeOff ? <p className="admin-field-error">{errors.timeOff}</p> : null}
        </section>

      </form>
    </Modal>
  );
}
