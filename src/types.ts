//نستخدمه لضمان "سلامة النوع" (Type Safety) ومنع الأخطاء البرمجية أثناء تمرير البيانات بين المكونات بفضل الـ TypeScript.
// تحديد الأدوار المختلفة في النظام باستخدام (Enum)
export enum RoleID {
  Admin = 1,
  Doctor = 2,
  Employee = 3,
  Patient = 4,
}

// تحديد أسماء الأدوار المختلفة في النظام باستخدام نوع (Type)
export type RoleName = "Admin" | "Doctor" | "Employee" | "Patient";

// تحدد هيكل البيانات الذي سيتناقله الخادم مع المتصفح لتعريف هيكل المستخدم المُسجل دخوله حالياً
export interface UserSession {
  username: string;
  fullName: string;
  roleId: RoleID;
  roleName: RoleName;
}

export interface PatientRecord {
  PatientID: number | string;
  UserID: number | string;
  PersonalInfoID?: number | string;
  PatientName?: string | null;
  FullName?: string | null;
  FirstName?: string | null;
  LastName?: string | null;
  Email?: string | null;
  Phone?: string | null;
  Address?: string | null;
  DateOfBirth?: string | null;
  Gender?: string | null;
  BloodType: string | null;
  [key: string]: unknown;
}
