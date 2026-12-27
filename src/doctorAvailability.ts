// يحتوي منطق فحص توفر الطبيب (أوقات دوامه، أو إذا عنده موعد متعارض قبل ما تحجز لمريض).
export interface DoctorAppointmentStatus {
  DoctorID: number | string;
  Status: string;
  AppointmentDate: string;
}

export type DoctorAvailabilityStatus = "off-duty" | "in-session" | "available";

const doctorPresenceStorageKey = "hospital.doctorPresence";

const readDoctorPresence = (): Record<string, boolean> => {
  const storedPresence = window.localStorage.getItem(doctorPresenceStorageKey);
  if (!storedPresence) return {};

  try {
    const parsed: unknown = JSON.parse(storedPresence);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Stored doctor presence data must be an object.");
    }

    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, boolean] => typeof entry[1] === "boolean",
      ),
    );
  } catch (error) {
    console.error("Failed to read stored doctor presence:", error);
    return {};
  }
};

export const getDoctorPresenceMap = (
  doctorIds: readonly (number | string)[],
): Record<string, boolean> => {
  const storedPresence = readDoctorPresence();
  return Object.fromEntries(
    doctorIds.map((doctorId) => {
      const key = String(doctorId);
      return [key, storedPresence[key] ?? true];
    }),
  );
};

export const saveDoctorPresence = (
  doctorId: number | string,
  isPresent: boolean,
): void => {
  const storedPresence = readDoctorPresence();
  storedPresence[String(doctorId)] = isPresent;
  window.localStorage.setItem(
    doctorPresenceStorageKey,
    JSON.stringify(storedPresence),
  );
  window.dispatchEvent(new Event("doctor-presence-change"));
};

const isScheduled = (appointment: DoctorAppointmentStatus) =>
  appointment.Status.trim().toLowerCase() === "scheduled";

const isSameLocalDay = (first: Date, second: Date) =>
  first.getFullYear() === second.getFullYear() &&
  first.getMonth() === second.getMonth() &&
  first.getDate() === second.getDate();

export const getScheduledAppointmentsTodayCount = (
  doctorId: number | string,
  appointments: readonly DoctorAppointmentStatus[],
  now: Date,
): number =>
  appointments.filter((appointment) => {
    if (String(appointment.DoctorID) !== String(doctorId) || !isScheduled(appointment)) {
      return false;
    }
    const appointmentDate = new Date(appointment.AppointmentDate);
    return (
      !Number.isNaN(appointmentDate.getTime()) &&
      isSameLocalDay(appointmentDate, now)
    );
  }).length;

export const getDoctorAvailabilityStatus = (
  doctorId: number | string,
  appointments: readonly DoctorAppointmentStatus[],
  isPresent: boolean,
  now: Date,
): DoctorAvailabilityStatus => {
  if (!isPresent) return "off-duty";

  const hasAppointmentNow = appointments.some((appointment) => {
    if (String(appointment.DoctorID) !== String(doctorId) || !isScheduled(appointment)) {
      return false;
    }
    const appointmentDate = new Date(appointment.AppointmentDate);
    return (
      !Number.isNaN(appointmentDate.getTime()) &&
      isSameLocalDay(appointmentDate, now) &&
      Math.abs(appointmentDate.getTime() - now.getTime()) < 60 * 60 * 1000
    );
  });

  return hasAppointmentNow ? "in-session" : "available";
};
