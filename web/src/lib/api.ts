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

export type PromotionConditionInput = {
  field: string;
  operator: string;
  value: string;
};

export type PromotionConditionGroupInput = {
  logic: "AND" | "OR";
  groupName?: string;
  conditions: PromotionConditionInput[];
};

export type PromotionRewardRuleInput = {
  ruleName: string;
  conditionRef: number[];
  rewardType: "FIXED_AMOUNT" | "RATE" | "TIERED_AMOUNT";
  calculationBase: string;
  amount: number | null;
  rate: number | null;
  currency: "KRW";
  description: string;
};

export type PromotionExclusionInput = {
  field: string;
  operator: string;
  value: string;
  description: string;
};

export type PromotionTimingRuleInput = {
  qualificationEvent: string;
  effectiveDateBasis: string;
  settlementTiming: string;
};

export type PromotionOverlapPolicyInput = {
  policyType: "ALLOW_ALL" | "EXCLUSIVE" | "HIGHEST_ONLY" | "PRIORITY_FIRST" | "ALLOW_BASE_PLUS_BONUS" | "CONDITIONAL_COMBINATION";
  exclusiveGroup: string;
  priority: number | null;
  combinableWith: string[];
  resolutionStrategy: string;
};

export type PromotionAmbiguityInput = {
  level: "MUST_DECIDE" | "SHOULD_CONFIRM" | "OPTIONAL_ASSUMPTION";
  sourceText: string;
  issue: string;
  recommendation: string;
};

export type PromotionReviewChecklistItemInput = {
  category: string;
  item: string;
};

export type PromotionDataModelImpactInput = {
  fieldName: string;
  labelKo: string;
  dataType: string;
  nullable: boolean;
  description: string;
  exampleValue: string;
};

export type PromotionSaveRequest = {
  name: string;
  promotionCategory: string;
  sourcePolicyText: string;
  description: string;
  startDate: string;
  endDate: string;
  targetOrg?: string;
  targetProduct?: string;
  targets: Array<Record<string, unknown>>;
  groups: PromotionConditionGroupInput[];
  exclusions: PromotionExclusionInput[];
  rewardRules: PromotionRewardRuleInput[];
  timingRule: PromotionTimingRuleInput;
  overlapPolicy: PromotionOverlapPolicyInput;
  requiredDataFields: string[];
  ambiguities: PromotionAmbiguityInput[];
  reviewChecklist: PromotionReviewChecklistItemInput[];
  dataModelImpact: PromotionDataModelImpactInput[];
  implementationHints: string[];
  adminReviewRequired: boolean;
};

export type PerformanceListItem = {
  performance_id: string;
  performance_date: string;
  payment_type: "CARD" | "CASH";
  amount: string;
  customer_name: string;
  product_name: string | null;
  bank_name: string | null;
  depositor_name: string | null;
  created_at: string;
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
  savePromotion: (body: PromotionSaveRequest, token: string) =>
    request<{ promotionId: string }>("/api/promotions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    }),
  listPerformances: (token: string, limit = 20) =>
    request<{ performances: PerformanceListItem[] }>(`/api/performance?limit=${limit}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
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
