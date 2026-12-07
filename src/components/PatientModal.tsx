import React, { useState } from "react";
import { Loader2, Save, ShieldAlert, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { apiClient, getApiErrorMessage } from "../api.js";
import { PatientRecord } from "../types.js";

interface PatientModalProps {
  onClose: () => void;
  onSaveSuccess: (patient: PatientRecord | null) => void;
  patient?: PatientRecord;
  personalInfoId?: number | string;
}

const isPatientRecord = (value: unknown): value is PatientRecord => {
  if (!value || typeof value !== "object") return false;
  const patient = value as Record<string, unknown>;
  return (
    (typeof patient.PatientID === "number" || typeof patient.PatientID === "string") &&
    (typeof patient.UserID === "number" || typeof patient.UserID === "string") &&
    (typeof patient.BloodType === "string" || patient.BloodType === null)
  );
};

const bloodTypes = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
const inputClassName = "ui-control bg-surface";

interface PatientFormData {
  FullName: string;
  FirstName: string;
  LastName: string;
  Username: string;
  Email: string;
  Password: string;
  DateOfBirth: string;
  Gender: string;
  Address: string;
  BloodType: string;
}

interface PatientCreatePayload extends Omit<PatientFormData, "FullName" | "Gender"> {
  Gender: "Male" | "Female";
}

const initialFormData: PatientFormData = {
  FullName: "",
  FirstName: "",
  LastName: "",
  Username: "",
  Email: "",
  Password: "",
  DateOfBirth: "",
  Gender: "",
  Address: "",
  BloodType: "",
};

const patientTextFields: Array<{
  name: keyof PatientFormData;
  type: "text" | "email" | "password" | "date";
  minLength?: number;
  maxLength?: number;
  pattern?: string;
}> = [
  { name: "FirstName", type: "text", maxLength: 74 },
  { name: "LastName", type: "text", maxLength: 75 },
  { name: "Username", type: "text", minLength: 3, maxLength: 50, pattern: "[A-Za-z0-9]+" },
  { name: "Email", type: "email", maxLength: 100 },
  { name: "Password", type: "password", minLength: 8 },
  { name: "DateOfBirth", type: "date" },
  { name: "Address", type: "text", maxLength: 255 },
];

export default function PatientModal({
  onClose,
  onSaveSuccess,
  patient,
  personalInfoId,
}: PatientModalProps) {
  const { t, i18n } = useTranslation();
  const isEditing = Boolean(patient);
  const initialFullName =
    patient?.FullName?.trim() ||
    patient?.PatientName?.trim() ||
    [patient?.FirstName, patient?.LastName]
      .filter((name): name is string => typeof name === "string" && name.trim() !== "")
      .join(" ");
  const [formData, setFormData] = useState<PatientFormData>(() => ({
    ...initialFormData,
    FullName: initialFullName,
    FirstName: patient?.FirstName ?? "",
    LastName: patient?.LastName ?? "",
    Email: patient?.Email ?? "",
    DateOfBirth:
      typeof patient?.DateOfBirth === "string" ? patient.DateOfBirth.slice(0, 10) : "",
    Gender: patient?.Gender ?? "",
    Address: patient?.Address ?? "",
    BloodType: patient?.BloodType ?? "",
  }));
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const updateField = (field: keyof PatientFormData, value: string) => {
    setFormData((previous) => ({ ...previous, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const requiredEditFields = [
      formData.FullName,
      formData.Email,
      formData.DateOfBirth,
      formData.Gender,
      formData.BloodType,
    ];
    const requiredCreateFields = Object.entries(formData)
      .filter(([field]) => field !== "Address" && field !== "FullName")
      .map(([, value]) => value);
    if (
      (isEditing && requiredEditFields.some((value) => !value.trim())) ||
      (!isEditing && requiredCreateFields.some((value) => !value.trim())) ||
      (formData.Gender !== "Male" && formData.Gender !== "Female")
    ) {
      setErrorMsg(t("patientModal.errors.requiredFields"));
      return;
    }

    if (isEditing && (!patient || personalInfoId === undefined)) {
      setErrorMsg(t("patientModal.errors.updateFailed"));
      return;
    }

    if (isEditing && patient) {
      const fullName = formData.FullName.trim();
      const personalInfoPayload = {
        FullName: fullName,
        Email: formData.Email.trim(),
        Address: formData.Address.trim(),
        DateOfBirth: formData.DateOfBirth,
        Gender: formData.Gender,
      };

      setLoading(true);
      setErrorMsg(null);
      try {
        await Promise.all([
          apiClient.put(`/patients/${patient.PatientID}`, {
            BloodType: formData.BloodType,
          }),
          apiClient.put(`/personal-info/${personalInfoId}`, personalInfoPayload),
        ]);
        onSaveSuccess({
          ...patient,
          FullName: fullName,
          PatientName: fullName,
          Email: personalInfoPayload.Email,
          Address: personalInfoPayload.Address,
          DateOfBirth: personalInfoPayload.DateOfBirth,
          Gender: personalInfoPayload.Gender,
          BloodType: formData.BloodType,
        });
      } catch (error) {
        console.error("Failed to update patient:", error);
        setErrorMsg(getApiErrorMessage(error) ?? t("patientModal.errors.updateFailed"));
      } finally {
        setLoading(false);
      }
      return;
    }

    const payload: PatientCreatePayload = {
      FirstName: formData.FirstName.trim(),
      LastName: formData.LastName.trim(),
      Email: formData.Email,
      Username: formData.Username,
      Password: formData.Password,
      DateOfBirth: formData.DateOfBirth,
      Gender: formData.Gender,
      Address: formData.Address,
      BloodType: formData.BloodType,
    };

    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await apiClient.post("/patients", payload);
      const createdPatient: unknown = response.data?.data;
      onSaveSuccess(isPatientRecord(createdPatient) ? createdPatient : null);
    } catch (error) {
      console.error("Failed to create patient:", error);
      setErrorMsg(getApiErrorMessage(error) ?? t("patientModal.errors.saveFailed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-modal-title"
        dir={i18n.language === "ar" ? "rtl" : "ltr"}
        className="ui-modal max-w-lg"
      >
        <header className="flex items-center justify-between gap-3 border-b border-outline-variant bg-slate-50 px-4 py-4 sm:px-6 sm:py-5">
          <div>
            <h2 id="patient-modal-title" className="text-xl font-bold text-primary">
              {t(isEditing ? "patientModal.editTitle" : "patientModal.title")}
            </h2>
            <p className="mt-1 text-sm text-secondary">
              {t(isEditing ? "patientModal.editSubtitle" : "patientModal.subtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("patientModal.buttons.cancel")}
            className="shrink-0 rounded-lg p-2 text-secondary transition-colors hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="space-y-5 p-4 sm:p-6">
          {errorMsg && (
            <div role="alert" className="ui-notice ui-notice--error">
              <ShieldAlert className="h-5 w-5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            {isEditing && (
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="patient-FullName"
                  className="block text-sm font-semibold text-on-surface-variant"
                >
                  {t("patientModal.form.fullNameLabel")}
                </label>
                <input
                  id="patient-FullName"
                  name="FullName"
                  type="text"
                  dir="auto"
                  required
                  maxLength={100}
                  value={formData.FullName}
                  onChange={(event) => updateField("FullName", event.target.value)}
                  placeholder={t("patientModal.form.fullNamePlaceholder")}
                  className={inputClassName}
                />
              </div>
            )}
            {patientTextFields
              .filter(({ name }) =>
                !isEditing || name === "Email" || name === "DateOfBirth" || name === "Address",
              )
              .map(({ name, type, minLength, maxLength, pattern }) => (
                <div key={name} className="space-y-1.5">
                  <label
                    htmlFor={`patient-${name}`}
                    className="block text-sm font-semibold text-on-surface-variant"
                  >
                    {t(`patientModal.form.${name}Label`)}
                  </label>
                  <input
                    id={`patient-${name}`}
                    name={name}
                    type={type}
                    dir={
                      name === "Email" ||
                      name === "Username" ||
                      name === "Password" ||
                      name === "DateOfBirth"
                        ? "ltr"
                        : "auto"
                    }
                    required={name !== "Address"}
                    minLength={minLength}
                    maxLength={maxLength}
                    pattern={pattern}
                    autoComplete={name === "Password" ? "new-password" : undefined}
                    value={formData[name]}
                    onChange={(event) => updateField(name, event.target.value)}
                    placeholder={t(`patientModal.form.${name}Placeholder`)}
                    className={inputClassName}
                  />
                </div>
              ))}

            <div className="space-y-1.5">
              <label htmlFor="patient-Gender" className="block text-sm font-semibold text-on-surface-variant">
                {t("patientModal.form.GenderLabel")}
              </label>
              <select
                id="patient-Gender"
                name="Gender"
                required
                value={formData.Gender}
                onChange={(event) => updateField("Gender", event.target.value)}
                className={inputClassName}
              >
                <option value="">{t("patientModal.form.GenderPlaceholder")}</option>
                <option value="Male">{t("patientModal.gender.male")}</option>
                <option value="Female">{t("patientModal.gender.female")}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="patient-BloodType" className="block text-sm font-semibold text-on-surface-variant">
                {t("patientModal.form.BloodTypeLabel")}
              </label>
              <select
                id="patient-BloodType"
                name="BloodType"
                required
                value={formData.BloodType}
                onChange={(event) => updateField("BloodType", event.target.value)}
                className={inputClassName}
              >
                <option value="">{t("patientModal.form.BloodTypePlaceholder")}</option>
                {bloodTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <footer className="flex justify-end gap-3 border-t border-outline-variant pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="min-h-11 rounded-lg border border-outline-variant px-4 py-2.5 text-sm font-bold text-secondary transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              {t("patientModal.buttons.cancel")}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {t(isEditing ? "patientModal.buttons.saveChanges" : "patientModal.buttons.save")}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
