import React, { useEffect, useMemo, useState } from "react";
import { Calendar, CheckCircle2, Clock, Loader2, Pencil, Plus, Save, ShieldAlert, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { apiClient, getApiErrorStatus } from "../api.js";
import {
  getPersonLabel,
  parseDirectoryPeople,
  type DirectoryPerson,
} from "../personDirectory.js";
import { formatDisplayName } from "../i18n.js";
import { formatDateTime } from "../dateTime.js";
import FeedbackState from "./FeedbackState.jsx";
import SearchablePersonSelect from "./SearchablePersonSelect.jsx";
import { RoleID, type UserSession } from "../types.js";

interface AppointmentsProps {
  user: UserSession;
  searchTerm: string;
}

interface AppointmentRecord {
  AppointmentID: number | string;
  PatientID: number | string;
  DoctorID: number | string;
  PatientName?: string | null;
  DoctorName?: string | null;
  AppointmentDate: string;
  Status: string;
}

interface AppointmentPayload {
  PatientID: number;
  DoctorID: number;
  AppointmentDate: string;
  Status: AppointmentStatus;
}

type AppointmentStatus = "Scheduled" | "Completed" | "Cancelled";

const isAppointmentStatus = (value: string): value is AppointmentStatus =>
  value === "Scheduled" || value === "Completed" || value === "Cancelled";

const isAppointmentRecord = (value: unknown): value is AppointmentRecord => {
  if (!value || typeof value !== "object") return false;
  const appointment = value as Record<string, unknown>;
  return (
    (typeof appointment.AppointmentID === "number" ||
      typeof appointment.AppointmentID === "string") &&
    (typeof appointment.PatientID === "number" || typeof appointment.PatientID === "string") &&
    (typeof appointment.DoctorID === "number" || typeof appointment.DoctorID === "string") &&
    (appointment.PatientName === undefined ||
      typeof appointment.PatientName === "string" ||
      appointment.PatientName === null) &&
    (appointment.DoctorName === undefined ||
      typeof appointment.DoctorName === "string" ||
      appointment.DoctorName === null) &&
    typeof appointment.AppointmentDate === "string" &&
    typeof appointment.Status === "string"
  );
};

const getAppointmentKey = (appointmentId: AppointmentRecord["AppointmentID"]) =>
  String(appointmentId);

const appointmentStatuses: AppointmentStatus[] = [
  "Scheduled",
  "Completed",
  "Cancelled",
];

export default function Appointments({ user, searchTerm }: AppointmentsProps) {
  const { t, i18n } = useTranslation();
  const isAdmin = user.roleId === RoleID.Admin;
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [patientOptions, setPatientOptions] = useState<DirectoryPerson[]>([]);
  const [doctorOptions, setDoctorOptions] = useState<DirectoryPerson[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [status, setStatus] = useState<AppointmentStatus>("Scheduled");
  const [isSavingAppointment, setIsSavingAppointment] = useState(false);
  const [workingAppointmentId, setWorkingAppointmentId] = useState<string | null>(null);

  const sortedAppointments = useMemo(
    () =>
      [...appointments].sort(
        (firstAppointment, secondAppointment) =>
          Number(firstAppointment.AppointmentID) - Number(secondAppointment.AppointmentID),
      ),
    [appointments],
  );

  const fetchAppointments = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await apiClient.get("/appointments");
      if (!Array.isArray(response.data) || !response.data.every(isAppointmentRecord)) {
        setErrorMsg("appointments.errors.schemaError");
        return;
      }
      setAppointments(response.data);
    } catch (error) {
      console.error("Failed to retrieve appointments:", error);
      setErrorMsg("appointments.errors.fetchFailed");
    } finally {
      setLoading(false);
    }
  };

  const fetchDirectoryOptions = async () => {
    setDirectoryLoading(true);
    try {
      const [patientsResponse, doctorsResponse] = await Promise.all([
        apiClient.get("/patients"),
        apiClient.get("/doctors"),
      ]);
      const patients = parseDirectoryPeople(
        patientsResponse.data,
        "PatientID",
        "PatientName",
      );
      const doctors = parseDirectoryPeople(
        doctorsResponse.data,
        "DoctorID",
        "DoctorName",
      );
      if (!patients || !doctors) {
        throw new Error("The server returned an unexpected directory format.");
      }
      setPatientOptions(patients);
      setDoctorOptions(doctors);
    } catch (error) {
      console.error("Failed to retrieve patient and doctor directories:", error);
      setActionError("appointments.errors.directoryFetchFailed");
    } finally {
      setDirectoryLoading(false);
    }
  };

  useEffect(() => {
    void fetchAppointments();
    void fetchDirectoryOptions();
  }, []);

  const showNotification = (messageKey: string) => {
    setNotification(messageKey);
    window.setTimeout(() => setNotification(null), 4000);
  };

  const handleScheduleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingAppointment) return;
    const parsedPatientId = Number(patientId);
    const parsedDoctorId = Number(doctorId);
    if (
      !Number.isInteger(parsedPatientId) ||
      parsedPatientId <= 0 ||
      !Number.isInteger(parsedDoctorId) ||
      parsedDoctorId <= 0 ||
      !appointmentDate
    ) {
      setActionError("appointments.errors.requiredFields");
      return;
    }

    const parsedAppointmentDate = new Date(appointmentDate);
    if (Number.isNaN(parsedAppointmentDate.getTime())) {
      setActionError("appointments.errors.invalidDate");
      return;
    }

    const payload: AppointmentPayload = {
      PatientID: parsedPatientId,
      DoctorID: parsedDoctorId,
      AppointmentDate: parsedAppointmentDate.toISOString(),
      Status: status,
    };

    setActionError(null);
    setIsSavingAppointment(true);
    try {
      const response = await apiClient.post("/appointments", payload);
      const createdAppointment: unknown = response.data?.data;
      if (isAppointmentRecord(createdAppointment)) {
        setAppointments((previousAppointments) => [
          createdAppointment,
          ...previousAppointments,
        ]);
      } else {
        await fetchAppointments();
      }
      setPatientId("");
      setDoctorId("");
      setAppointmentDate("");
      setStatus("Scheduled");
      showNotification("appointments.notifications.saved");
    } catch (error) {
      console.error("Failed to create appointment:", error);
      setActionError("appointments.errors.saveFailed");
    } finally {
      setIsSavingAppointment(false);
    }
  };

  const handleStatusChange = async (
    appointment: AppointmentRecord,
    nextStatus: AppointmentStatus,
  ) => {
    const appointmentKey = getAppointmentKey(appointment.AppointmentID);
    const payload: AppointmentPayload = {
      PatientID: Number(appointment.PatientID),
      DoctorID: Number(appointment.DoctorID),
      AppointmentDate: appointment.AppointmentDate,
      Status: nextStatus,
    };

    setWorkingAppointmentId(appointmentKey);
    setActionError(null);
    try {
      const response = await apiClient.put(
        `/appointments/${appointment.AppointmentID}`,
        payload,
      );
      const updatedAppointment: unknown = response.data?.data;
      setAppointments((previousAppointments) =>
        previousAppointments.map((currentAppointment) =>
          getAppointmentKey(currentAppointment.AppointmentID) === appointmentKey
            ? isAppointmentRecord(updatedAppointment)
              ? updatedAppointment
              : { ...currentAppointment, Status: nextStatus }
            : currentAppointment,
        ),
      );
      showNotification("appointments.notifications.updated");
    } catch (error) {
      console.error("Failed to update appointment status:", error);
      setActionError("appointments.errors.updateFailed");
    } finally {
      setWorkingAppointmentId(null);
    }
  };

  const handleDeleteAppointment = async (appointment: AppointmentRecord) => {
    if (!isAdmin) return;
    const appointmentKey = getAppointmentKey(appointment.AppointmentID);
    setWorkingAppointmentId(appointmentKey);
    setActionError(null);
    try {
      await apiClient.delete(`/appointments/${appointment.AppointmentID}`);
      setAppointments((previousAppointments) =>
        previousAppointments.filter(
          (currentAppointment) =>
            getAppointmentKey(currentAppointment.AppointmentID) !== appointmentKey,
        ),
      );
      showNotification("appointments.notifications.deleted");
    } catch (error) {
      console.error("Failed to delete appointment:", error);
      setActionError(
        getApiErrorStatus(error) === 409
          ? "appointments.errors.deleteConflict"
          : "appointments.errors.deleteFailed",
      );
    } finally {
      setWorkingAppointmentId(null);
    }
  };

  const formatAppointmentDate = (date: string) => {
    return (
      formatDateTime(date, i18n.language) ?? t("appointments.table.invalidDate")
    );
  };

  const getStatusStyle = (appointmentStatus: string) => {
    switch (appointmentStatus.trim().toLowerCase()) {
      case "confirmed":
      case "completed":
        return "border-emerald-400/20 bg-emerald-50 text-emerald-800";
      case "cancelled":
        return "border-rose-400/20 bg-rose-50 text-rose-800";
      case "pending":
        return "border-amber-400/20 bg-amber-50 text-amber-800";
      case "scheduled":
        return "border-sky-400/20 bg-sky-50 text-sky-800";
      default:
        return "border-sky-400/20 bg-sky-50 text-sky-800";
    }
  };

  const getStatusLabel = (appointmentStatus: string) => {
    const statusKey = appointmentStatuses.find(
      (knownStatus) => knownStatus.toLowerCase() === appointmentStatus.trim().toLowerCase(),
    );
    return statusKey
      ? t(`appointments.status.${statusKey.toLowerCase().replace(/\s+/g, "")}`)
      : appointmentStatus;
  };

  const filteredAppointments = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();
    if (!query) return sortedAppointments;
    return sortedAppointments.filter((appointment) =>
      [
        appointment.AppointmentID,
        appointment.PatientID,
        appointment.DoctorID,
        appointment.PatientName,
        appointment.DoctorName,
        appointment.AppointmentDate,
        appointment.Status,
        getPersonLabel(appointment.PatientName, appointment.PatientID, patientOptions),
        getPersonLabel(appointment.DoctorName, appointment.DoctorID, doctorOptions),
        formatDisplayName(
          getPersonLabel(appointment.PatientName, appointment.PatientID, patientOptions),
          i18n.language,
        ),
        formatDisplayName(
          getPersonLabel(appointment.DoctorName, appointment.DoctorID, doctorOptions),
          i18n.language,
        ),
      ].some((value) => String(value ?? "").toLocaleLowerCase().includes(query)),
    );
  }, [doctorOptions, i18n.language, patientOptions, searchTerm, sortedAppointments]);

  const hasNearbyDoctorAppointment = useMemo(() => {
    if (!doctorId || !appointmentDate) return false;
    const selectedDate = new Date(appointmentDate);
    if (Number.isNaN(selectedDate.getTime())) return false;

    return appointments.some((appointment) => {
      if (
        String(appointment.DoctorID) !== doctorId ||
        appointment.Status.trim().toLowerCase() !== "scheduled"
      ) {
        return false;
      }
      const existingDate = new Date(appointment.AppointmentDate);
      return (
        !Number.isNaN(existingDate.getTime()) &&
        selectedDate.getFullYear() === existingDate.getFullYear() &&
        selectedDate.getMonth() === existingDate.getMonth() &&
        selectedDate.getDate() === existingDate.getDate() &&
        Math.abs(selectedDate.getTime() - existingDate.getTime()) < 30 * 60 * 1000
      );
    });
  }, [appointmentDate, appointments, doctorId]);

  return (
    <div
      dir={i18n.language.startsWith("ar") ? "rtl" : "ltr"}
      className="ui-page animate-in fade-in duration-300"
    >
      <header>
        <h2 className="ui-page-title">
          {t("appointments.title")}
        </h2>
        <p className="ui-page-subtitle">{t("appointments.subtitle")}</p>
      </header>

      {notification && (
        <div role="status" className="ui-notice ui-notice--success">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{t(notification)}</span>
        </div>
      )}
      {(errorMsg || actionError) && (
        <div role="alert" className="ui-notice ui-notice--error">
          <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600" />
          <span>
            {t(actionError ?? errorMsg ?? "appointments.errors.fetchFailed", {
              defaultValue: actionError ?? errorMsg ?? "appointments.errors.fetchFailed",
            })}
          </span>
        </div>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
        <section className="ui-card h-fit p-5 sm:p-6 lg:col-span-4">
          <h3 className="mb-5 flex items-center gap-2 border-b border-slate-100 pb-3.5 text-sm font-bold uppercase tracking-wider text-primary">
            <Plus className="h-4 w-4" />
            {t("appointments.form.title")}
          </h3>
          <form onSubmit={handleScheduleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="appointment-patient-id" className="block text-xs font-semibold text-on-surface-variant">
                {t("appointments.form.patientIdLabel")}
              </label>
              <SearchablePersonSelect
                id="appointment-patient-id"
                disabled={directoryLoading || patientOptions.length === 0}
                value={patientId}
                people={patientOptions}
                onChange={setPatientId}
                placeholder={
                  directoryLoading
                    ? t("appointments.form.loadingPatients")
                    : patientOptions.length
                      ? t("common.searchByNameOrId")
                      : t("appointments.form.noPatientsAvailable")
                }
                noResultsMessage={t("common.noSearchResults")}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="appointment-doctor-id" className="block text-xs font-semibold text-on-surface-variant">
                {t("appointments.form.doctorIdLabel")}
              </label>
              <SearchablePersonSelect
                id="appointment-doctor-id"
                disabled={directoryLoading || doctorOptions.length === 0}
                value={doctorId}
                people={doctorOptions}
                onChange={setDoctorId}
                placeholder={
                  directoryLoading
                    ? t("appointments.form.loadingDoctors")
                    : doctorOptions.length
                      ? t("common.searchByNameOrId")
                      : t("appointments.form.noDoctorsAvailable")
                }
                noResultsMessage={t("common.noSearchResults")}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="appointment-date" className="block text-xs font-semibold text-on-surface-variant">
                {t("appointments.form.dateLabel")}
              </label>
              <input
                id="appointment-date"
                type="datetime-local"
                dir="ltr"
                required
                value={appointmentDate}
                onChange={(event) => setAppointmentDate(event.target.value)}
                className="ui-control"
              />
              {hasNearbyDoctorAppointment && (
                <p
                  role="status"
                  className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800"
                >
                  {t("appointments.form.nearbyAppointmentWarning")}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <label htmlFor="appointment-status" className="block text-xs font-semibold text-on-surface-variant">
                {t("appointments.table.status")}
              </label>
              <select
                id="appointment-status"
                value={status}
                onChange={(event) => {
                  if (isAppointmentStatus(event.target.value)) {
                    setStatus(event.target.value);
                  }
                }}
                className="ui-control"
              >
                {appointmentStatuses.map((appointmentStatus) => (
                  <option key={appointmentStatus} value={appointmentStatus}>
                    {getStatusLabel(appointmentStatus)}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={isSavingAppointment}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3 text-xs font-bold text-white shadow-sm transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSavingAppointment ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {t("appointments.form.saveButton")}
            </button>
          </form>
        </section>

        <section className="ui-card flex min-w-0 flex-col overflow-hidden lg:col-span-8">
          <div className="ui-card-header">
            <h3 className="flex items-center gap-2 text-base font-bold text-primary">
              <Calendar className="h-5 w-5" />
              {t("appointments.table.title")}
            </h3>
            <span className="text-xs font-bold text-secondary">
              {t("appointments.table.total", { count: appointments.length })}
            </span>
          </div>

          <div
            className="ui-table-scroll"
            role="region"
            aria-label={t("appointments.table.title")}
            tabIndex={0}
          >
            {loading ? (
              <FeedbackState variant="loading">
                {t("appointments.loading")}
              </FeedbackState>
            ) : errorMsg ? (
              <div className="ui-feedback">
                <button
                  type="button"
                  onClick={() => void fetchAppointments()}
                  className="rounded px-2 py-1 text-sm font-bold text-primary underline"
                >
                  {t("appointments.table.retry")}
                </button>
              </div>
            ) : appointments.length === 0 ? (
              <FeedbackState variant="empty">
                {t("appointments.noAppointments")}
              </FeedbackState>
            ) : filteredAppointments.length === 0 ? (
              <FeedbackState variant="empty">
                {t("appointments.searchNoResults", { term: searchTerm })}
              </FeedbackState>
            ) : (
              <table className="ui-data-table">
                <thead className="border-b border-outline-variant bg-slate-50">
                  <tr>
                    <th className="px-5 py-3 text-start text-xs font-bold uppercase tracking-wider text-secondary">
                      {t("appointments.table.appointmentId")}
                    </th>
                    <th className="px-5 py-3 text-start text-xs font-bold uppercase tracking-wider text-secondary">
                      {t("appointments.table.patientName")}
                    </th>
                    <th className="px-5 py-3 text-start text-xs font-bold uppercase tracking-wider text-secondary">
                      {t("appointments.table.doctor")}
                    </th>
                    <th className="px-5 py-3 text-start text-xs font-bold uppercase tracking-wider text-secondary">
                      {t("appointments.table.date")}
                    </th>
                    <th className="px-5 py-3 text-start text-xs font-bold uppercase tracking-wider text-secondary">
                      {t("appointments.table.status")}
                    </th>
                    <th className="px-5 py-3 text-start text-xs font-bold uppercase tracking-wider text-secondary">
                      {t("appointments.table.actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant text-xs">
                  {filteredAppointments.map((appointment, index) => {
                    const appointmentKey = getAppointmentKey(appointment.AppointmentID);
                    const isWorking = workingAppointmentId === appointmentKey;
                    return (
                      <tr key={appointmentKey} className="transition-colors hover:bg-primary/5">
                        <td className="px-5 py-4 text-start font-mono text-sm font-bold text-primary">
                          #{index + 1}
                        </td>
                        <td className="px-5 py-4 text-start font-semibold text-on-surface">
                          <span dir="auto">
                            {formatDisplayName(
                              getPersonLabel(
                                appointment.PatientName,
                                appointment.PatientID,
                                patientOptions,
                              ),
                              i18n.language,
                            )}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-start font-semibold text-on-surface">
                          <span dir="auto">
                            {formatDisplayName(
                              getPersonLabel(
                                appointment.DoctorName,
                                appointment.DoctorID,
                                doctorOptions,
                              ),
                              i18n.language,
                            )}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-start font-semibold text-on-surface">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-secondary" />
                            {formatAppointmentDate(appointment.AppointmentDate)}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-start">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              title={t("appointments.table.editStatus", {
                                id: appointment.AppointmentID,
                              })}
                            >
                              <Pencil aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
                            </span>
                            <select
                              aria-label={t("appointments.table.editStatus", {
                                id: appointment.AppointmentID,
                              })}
                              value={appointment.Status}
                              disabled={isWorking || Boolean(workingAppointmentId)}
                              onChange={(event) => {
                                if (isAppointmentStatus(event.target.value)) {
                                  void handleStatusChange(appointment, event.target.value);
                                }
                              }}
                              className={`rounded-full border px-3 py-1 text-xs font-bold outline-none disabled:opacity-60 ${getStatusStyle(appointment.Status)}`}
                            >
                              {!appointmentStatuses.some(
                                (knownStatus) =>
                                  knownStatus.toLowerCase() === appointment.Status.trim().toLowerCase(),
                              ) && <option value={appointment.Status}>{appointment.Status}</option>}
                              {appointmentStatuses.map((appointmentStatus) => (
                                <option key={appointmentStatus} value={appointmentStatus}>
                                  {getStatusLabel(appointmentStatus)}
                                </option>
                              ))}
                            </select>
                          </span>
                        </td>
                        <td className="px-5 py-4 text-start">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteAppointment(appointment)}
                              disabled={isWorking || Boolean(workingAppointmentId)}
                              aria-label={t("appointments.table.deleteAppointment", {
                                id: appointment.AppointmentID,
                              })}
                              className="rounded-lg p-2 text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50"
                            >
                              {isWorking ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          <footer className="border-t border-outline-variant bg-slate-50 px-4 py-3 text-xs font-semibold text-secondary sm:px-6 sm:py-4">
            {t("appointments.table.footer")}
          </footer>
        </section>
      </div>
    </div>
  );
}
