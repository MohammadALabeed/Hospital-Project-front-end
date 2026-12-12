import axios, { isAxiosError } from "axios";

const configuredApiBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";

const getApiBaseUrl = (baseUrl: string): string => {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, "");
  const pageHost = window.location.hostname;
  if (pageHost !== "localhost" && pageHost !== "127.0.0.1") {
    return normalizedBaseUrl;
  }

  try {
    const parsedUrl = new URL(normalizedBaseUrl);
    if (parsedUrl.hostname === "localhost" || parsedUrl.hostname === "127.0.0.1") {
      parsedUrl.hostname = pageHost;
      return parsedUrl.toString().replace(/\/+$/, "");
    }
  } catch {
    return normalizedBaseUrl;
  }

  return normalizedBaseUrl;
};

const API_BASE_URL = getApiBaseUrl(configuredApiBaseUrl);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // ضروري جداً لإرسال واستقبال كوكيز JWT (HttpOnly)
  headers: {
    "Content-Type": "application/json",
  },
});

export const getApiErrorMessage = (error: unknown): string | null => {
  if (!isAxiosError(error)) return null;
  const data: unknown = error.response?.data;
  if (!data || typeof data !== "object") return null;

  const responseData = data as Record<string, unknown>;
  const detail = responseData.message ?? responseData.errors ?? responseData.error;
  if (typeof detail === "string") return detail;
  if (!Array.isArray(detail)) return null;

  return (
    detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "message" in item) {
          return String(item.message);
        }
        return "";
      })
      .filter(Boolean)
      .join("; ") || null
  );
};

export const getApiErrorStatus = (error: unknown): number | null => {
  if (!isAxiosError(error)) return null;
  return error.response?.status ?? null;
};

// 2. معترض الاستجابات (Response Interceptor) للتعامل المركزي مع انتهاء الجلسة
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // في حال انتهاء صلاحية التوكن أو عدم المصادقة
    if (error.response && error.response.status === 401) {
      console.warn("انتهت الجلسة أو غير مصرح بالوصول.");
      // يمكن هنا مسح حالة المستخدم المحلية إذا لزم الأمر
    }
    return Promise.reject(error);
  }
);