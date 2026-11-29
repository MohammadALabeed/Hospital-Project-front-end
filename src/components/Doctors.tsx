import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Plus, Search, ShieldAlert, Stethoscope } from "lucide-react";
import { useTranslation } from "react-i18next";
import { apiClient } from "../api.js";
import {
  getDoctorAvailabilityStatus,
  getDoctorPresenceMap,
  saveDoctorPresence,
  type DoctorAppointmentStatus,
} from "../doctorAvailability.js";
import { formatDisplayName, useAutoLocalizedText } from "../i18n.js";
import { RoleID, type UserSession } from "../types.js";
import DoctorModal from "./DoctorModal.jsx";

interface DoctorRecord {
  DoctorID: number | string;
  UserID: number | string;
  DoctorName?: string | null;
  Specialization: string;
  Specialty?: string | null;
  ClinicNumber?: string | number | null;
}

interface PersonalInfoRecord {
  UserID: number | string;
  FullName?: string | null;
  Email?: string | null;
  Address?: string | null;
}

interface DoctorDirectoryEntry extends DoctorRecord {
  FullName: string;
  Email: string;
  Address: string;
  ClinicNumber: string;
}

interface DoctorsProps {
  user: UserSession;
  searchTerm: string;
}

const isDoctorRecord = (value: unknown): value is DoctorRecord => {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    (typeof record.DoctorID === "number" || typeof record.DoctorID === "string") &&
    (typeof record.UserID === "number" || typeof record.UserID === "string") &&
    typeof (record.Specialization ?? record.Specialty) === "string" &&
    (record.DoctorName === undefined ||
      typeof record.DoctorName === "string" ||
      record.DoctorName === null) &&
    (record.ClinicNumber === undefined ||
      record.ClinicNumber === null ||
      typeof record.ClinicNumber === "string" ||
      typeof record.ClinicNumber === "number")
  );
};

const isAppointmentRecord = (
  value: unknown,
): value is DoctorAppointmentStatus => {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    (typeof record.DoctorID === "number" || typeof record.DoctorID === "string") &&
    typeof record.Status === "string" &&
    typeof record.AppointmentDate === "string"
  );
};

const isPersonalInfoRecord = (value: unknown): value is PersonalInfoRecord => {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    (typeof record.UserID === "number" || typeof record.UserID === "string") &&
    ["FullName", "Email", "Address"].every(
      (field) =>
        record[field] === undefined ||
        record[field] === null ||
        typeof record[field] === "string",
    )
  );
};

interface AutoLocalizedValueProps {
  text: string;
  className?: string;
}

function AutoLocalizedValue({ text, className = "" }: AutoLocalizedValueProps) {
  const localizedText = useAutoLocalizedText(text);
  return (
    <span dir="auto" className={`block ${className}`}>
      {localizedText}
    </span>
  );
}

export default function Doctors({ user, searchTerm }: DoctorsProps) {
  const { t, i18n } = useTranslation();
  const [doctors, setDoctors] = useState<DoctorDirectoryEntry[]>([]);
  const [appointments, setAppointments] = useState<DoctorAppointmentStatus[]>([]);
  const [doctorPresence, setDoctorPresence] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [presenceError, setPresenceError] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [filterTerm, setFilterTerm] = useState("");

  const fetchDoctors = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [doctorsResponse, personalInfoResponse, appointmentsResponse] = await Promise.all([
        apiClient.get("/doctors"),
        apiClient.get("/personal-info"),
        apiClient.get("/appointments"),
      ]);
      const doctorRecords: unknown = doctorsResponse.data;
      const personalInfoRecords: unknown = personalInfoResponse.data;
      const appointmentRecords: unknown = appointmentsResponse.data;
      if (
        !Array.isArray(doctorRecords) ||
        !doctorRecords.every(isDoctorRecord) ||
        !Array.isArray(personalInfoRecords) ||
        !personalInfoRecords.every(isPersonalInfoRecord) ||
        !Array.isArray(appointmentRecords) ||
        !appointmentRecords.every(isAppointmentRecord)
      ) {
        setErrorMsg("doctors.errors.schemaError");
        return;
      }

      const personalInfoByUserId = new Map(
        personalInfoRecords.map((record) => [String(record.UserID), record]),
      );
      setAppointments(appointmentRecords);
      setDoctorPresence(
        getDoctorPresenceMap(doctorRecords.map((doctor) => doctor.DoctorID)),
      );
      setDoctors(
        doctorRecords.map((doctor) => {
          const personalInfo = personalInfoByUserId.get(String(doctor.UserID));
          return {
            ...doctor,
            Specialization: doctor.Specialization ?? doctor.Specialty ?? "",
            FullName: personalInfo?.FullName?.trim() || doctor.DoctorName?.trim() || "",
            Email: personalInfo?.Email ?? "",
            Address: personalInfo?.Address ?? "",
            ClinicNumber: String(doctor.ClinicNumber ?? ""),
          };
        }),
      );
    } catch (error) {
      console.error("Failed to retrieve doctor directory:", error);
      setErrorMsg("doctors.errors.fetchFailed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user.roleId === RoleID.Admin) void fetchDoctors();
  }, [user.roleId]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const handlePresenceChange = (doctorId: number | string, isPresent: boolean) => {
    try {
      saveDoctorPresence(doctorId, isPresent);
      setDoctorPresence((previousPresence) => ({
        ...previousPresence,
        [String(doctorId)]: isPresent,
      }));
      setPresenceError(null);
    } catch (error) {
      console.error("Failed to save doctor presence:", error);
      setPresenceError("doctors.errors.presenceSaveFailed");
    }
  };

  const sortedDoctors = useMemo(
    () =>
      [...doctors].sort(
        (firstDoctor, secondDoctor) =>
          Number(firstDoctor.DoctorID) - Number(secondDoctor.DoctorID),
      ),
    [doctors],
  );
  const filteredDoctors = useMemo(() => {
    const globalQuery = searchTerm.trim().toLocaleLowerCase();
    const localQuery = filterTerm.trim().toLocaleLowerCase();
    if (!globalQuery && !localQuery) return sortedDoctors;
    return sortedDoctors.filter((doctor) => {
      const globalMatch =
        !globalQuery ||
        [
          doctor.DoctorID,
          doctor.UserID,
          doctor.FullName,
          doctor.Specialization,
          doctor.Email,
          doctor.Address,
          doctor.ClinicNumber,
          formatDisplayName(doctor.FullName, i18n.language),
        ].some((value) => String(value ?? "").toLocaleLowerCase().includes(globalQuery));
      const localMatch =
        !localQuery ||
        [
          doctor.FullName,
          formatDisplayName(doctor.FullName, i18n.language),
          doctor.Specialization,
          doctor.ClinicNumber,
        ].some((value) => String(value ?? "").toLocaleLowerCase().includes(localQuery));
      return globalMatch && localMatch;
    });
  }, [filterTerm, i18n.language, searchTerm, sortedDoctors]);
  const activeSearchTerm = [searchTerm.trim(), filterTerm.trim()]
    .filter(Boolean)
    .join(" ");

  const handleDoctorCreated = () => {
    setShowModal(false);
    setNotification("doctors.notifications.created");
    window.setTimeout(() => setNotification(null), 4000);
    void fetchDoctors();
  };

  if (user.roleId !== RoleID.Admin) return null;

  return (
    <div
      dir={i18n.language.startsWith("ar") ? "rtl" : "ltr"}
      className="space-y-8 animate-in fade-in duration-300"
    >
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-primary">
            {t("doctors.header.title")}
          </h2>
          <p className="mt-1 text-sm text-secondary">{t("doctors.header.subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-xs font-bold text-white shadow-md transition-colors hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          {t("doctors.header.addButton")}
        </button>
      </header>

      {notification && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{t(notification)}</span>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-50 p-4 text-sm font-semibold text-rose-800">
          <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600" />
          <span>{t(errorMsg)}</span>
        </div>
      )}
      {presenceError && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-50 p-4 text-sm font-semibold text-rose-800">
          <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600" />
          <span>{t(presenceError)}</span>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-outline-variant bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-outline-variant bg-slate-50/50 px-6 py-4 md:flex-row md:items-center md:justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold text-on-surface">
            <Stethoscope className="h-5 w-5 text-primary" />
            {t("doctors.table.title")}
          </h3>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative block w-full sm:w-72">
              <span className="sr-only">{t("doctors.table.filterLabel")}</span>
              <Search
                aria-hidden="true"
                className={`absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 ${
                  i18n.language.startsWith("ar") ? "right-3" : "left-3"
                }`}
              />
              <input
                type="search"
                value={filterTerm}
                onChange={(event) => setFilterTerm(event.target.value)}
                placeholder={t("doctors.table.filterPlaceholder")}
                aria-label={t("doctors.table.filterLabel")}
                dir="auto"
                className={`w-full rounded-lg border border-outline-variant bg-white py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary ${
                  i18n.language.startsWith("ar") ? "pl-3 pr-9" : "pl-9 pr-3"
                }`}
              />
            </label>
            <span className="text-xs font-bold text-secondary">
              {t("doctors.table.total", { count: filteredDoctors.length })}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div role="status" className="p-16 text-center text-sm font-semibold text-secondary">
              {t("doctors.table.loading")}
            </div>
          ) : errorMsg ? (
            <div className="p-16 text-center">
              <button
                type="button"
                onClick={() => void fetchDoctors()}
                className="text-sm font-bold text-primary underline"
              >
                {t("doctors.table.retry")}
              </button>
            </div>
          ) : filteredDoctors.length === 0 ? (
            <div className="p-16 text-center text-sm font-semibold text-secondary">
              {activeSearchTerm
                ? t("doctors.table.noSearchResults", { term: activeSearchTerm })
                : t("doctors.table.empty")}
            </div>
          ) : (
            <table className="w-full border-collapse">
              <thead className="border-b border-outline-variant bg-slate-50">
                <tr>
                  {[
                    "name",
                    "specialization",
                    "clinicNumber",
                    "presence",
                    "availability",
                    "email",
                    "address",
                  ].map((column) => (
                    <th
                      key={column}
                      className="px-6 py-4 text-start text-xs font-bold uppercase tracking-wider text-secondary"
                    >
                      {t(`doctors.table.${column}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredDoctors.map((doctor) => (
                  <tr key={String(doctor.DoctorID)} className="transition-colors hover:bg-primary/5">
                    <td className="px-6 py-4 text-start font-semibold text-on-surface">
                      <span dir="auto">
                        {formatDisplayName(
                          doctor.FullName || `#${doctor.DoctorID}`,
                          i18n.language,
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-start font-semibold text-on-surface">
                      <AutoLocalizedValue text={doctor.Specialization} />
                    </td>
                    <td className="px-6 py-4 text-start font-semibold text-on-surface">
                      <span dir="auto">
                        {doctor.ClinicNumber || t("doctors.table.notProvided")}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-start">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={doctorPresence[String(doctor.DoctorID)] ?? true}
                        aria-label={t("doctors.table.presenceToggle", {
                          name: formatDisplayName(
                            doctor.FullName || `#${doctor.DoctorID}`,
                            i18n.language,
                          ),
                        })}
                        onClick={() =>
                          handlePresenceChange(
                            doctor.DoctorID,
                            !(doctorPresence[String(doctor.DoctorID)] ?? true),
                          )
                        }
                        className="inline-flex items-center gap-2 text-xs font-semibold text-on-surface"
                      >
                        <span
                          className={`relative h-6 w-11 rounded-full transition-colors ${
                            doctorPresence[String(doctor.DoctorID)] ?? true
                              ? "bg-emerald-500"
                              : "bg-slate-400"
                          }`}
                        >
                          <span
                            className={`absolute top-1 inset-s-1 h-4 w-4 rounded-full bg-white transition-transform ${
                              (doctorPresence[String(doctor.DoctorID)] ?? true)
                                ? i18n.language.startsWith("ar")
                                  ? "-translate-x-6"
                                  : "translate-x-6"
                                : ""
                            }`}
                          />
                        </span>
                        {t(
                          doctorPresence[String(doctor.DoctorID)] ?? true
                            ? "doctors.table.present"
                            : "doctors.table.offDuty",
                        )}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-start">
                      {(() => {
                        const availability = getDoctorAvailabilityStatus(
                          doctor.DoctorID,
                          appointments,
                          doctorPresence[String(doctor.DoctorID)] ?? true,
                          now,
                        );
                        const statusClassName = {
                          "off-duty": "bg-slate-100 text-slate-700",
                          "in-session": "bg-amber-50 text-amber-800",
                          available: "bg-emerald-50 text-emerald-800",
                        }[availability];
                        return (
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${statusClassName}`}
                          >
                            {t(`doctors.table.status.${availability}`)}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-4 text-start font-semibold text-on-surface">
                      <span dir="auto">{doctor.Email || t("doctors.table.notProvided")}</span>
                    </td>
                    <td className="px-6 py-4 text-start font-semibold text-on-surface">
                      {doctor.Address ? (
                        <AutoLocalizedValue text={doctor.Address} />
                      ) : (
                        t("doctors.table.notProvided")
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {showModal && (
        <DoctorModal
          onClose={() => setShowModal(false)}
          onCreated={handleDoctorCreated}
        />
      )}
    </div>
  );
}
