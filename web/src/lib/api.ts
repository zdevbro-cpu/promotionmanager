export const apiBaseUrl = import.meta.env.VITE_FUNCTIONS_BASE_URL ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    throw new Error(`API 오류(${response.status})`);
  }

  return response.json() as Promise<T>;
}

export type ReceiptExtractRequest = {
  imageUrl: string;
  paymentType: "CARD" | "CASH";
};

export type ReceiptExtractResponse = {
  merchantName?: string;
  paidAmount?: number;
  approvedAt?: string;
  approvalNumber?: string;
  depositorName?: string;
  bankName?: string;
  rawText?: string;
};

export type AppUser = {
  user_id: string;
  firebase_uid: string | null;
  email: string;
  display_name: string | null;
  status: string;
  roles: string[];
};

export const api = {
  getMe: (token: string) =>
    request<{ user: AppUser }>("/api/me", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }),
  extractReceipt: (body: ReceiptExtractRequest) =>
    request<ReceiptExtractResponse>("/api/ocr/receipt", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  savePerformance: (body: Record<string, unknown>, token: string) =>
    request<{ performanceId: string }>("/api/performance", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    }),
};
