import { FormEvent, useState } from "react";
import { User } from "firebase/auth";
import Layout from "../components/Layout";
import {
  api,
  PromotionAmbiguityInput,
  PromotionConditionGroupInput,
  PromotionDataModelImpactInput,
  PromotionExclusionInput,
  PromotionOverlapPolicyInput,
  PromotionRewardRuleInput,
  PromotionReviewChecklistItemInput,
} from "../lib/api";
import { Chip, FieldLabel, PrimaryButton, SecondaryButton, SectionCard, SelectField, TextAreaField, TextField } from "../components/ui";

type ConditionRow = {
  field: string;
  operator: string;
  value: string;
};

type ConditionGroup = {
  groupName: string;
  logic: "AND" | "OR";
  conditions: ConditionRow[];
};

type RewardRuleRow = {
  ruleName: string;
  conditionRef: string;
  rewardType: "FIXED_AMOUNT" | "RATE" | "TIERED_AMOUNT";
  calculationBase: string;
  amount: string;
  rate: string;
  description: string;
};

type ExclusionRow = {
  field: string;
  operator: string;
  value: string;
  description: string;
};

type ReviewChecklistRow = {
  category: string;
  item: string;
};

type DataModelImpactRow = {
  fieldName: string;
  labelKo: string;
  dataType: string;
  nullable: boolean;
  description: string;
  exampleValue: string;
};

const conditionPresets = [
  "employee.branch_id",
  "candidate.profession",
  "candidate.annual_income",
  "recruitment.status",
  "contract.status",
  "contract.amount",
  "customer.type",
  "training.completed",
  "referral.exists",
  "approval.manager_approved",
];

const categoryOptions = [
  ["recruitment/professional_talent_acquisition", "전문인 영입"],
  ["recruitment", "채용 / 영입"],
  ["sales", "영업 / 계약"],
  ["customer_onboarding", "고객 온보딩"],
  ["branch_campaign", "지점 캠페인"],
  ["referral", "추천 / 소개"],
  ["certification", "자격 / 인증"],
  ["training", "교육 / 수료"],
  ["retention", "유지 / 리텐션"],
  ["team_achievement", "팀 실적"],
];

const overlapOptions = [
  ["ALLOW_ALL", "중복 가능"],
  ["EXCLUSIVE", "중복 불가"],
  ["HIGHEST_ONLY", "더 큰 금액 우선"],
  ["PRIORITY_FIRST", "우선순위 우선"],
  ["ALLOW_BASE_PLUS_BONUS", "기본수당 + 추가수당"],
  ["CONDITIONAL_COMBINATION", "조건부 조합"],
];

const rewardTypeOptions = [
  ["FIXED_AMOUNT", "정액"],
  ["RATE", "정률"],
  ["TIERED_AMOUNT", "구간형"],
];

const operatorOptions = ["=", ">=", "<=", "contains", "IN"];

const createBaseGroup = (index: number): ConditionGroup => ({
  groupName: `기본 조건 ${index + 1}`,
  logic: "AND",
  conditions: [
    { field: "employee.branch_id", operator: "=", value: "SEOUL_BRANCH" },
    { field: "candidate.profession", operator: "IN", value: "의사, 변호사, 세무사" },
    { field: "recruitment.status", operator: "=", value: "COMPLETED" },
    { field: "contract.status", operator: "=", value: "COMPLETED" },
  ],
});

const createBonusGroup = (): ConditionGroup => ({
  groupName: "추가 수당 조건",
  logic: "AND",
  conditions: [{ field: "candidate.annual_income", operator: ">=", value: "100000000" }],
});

const createRewardRule = (name: string, conditionRef: string, amount: string, description: string): RewardRuleRow => ({
  ruleName: name,
  conditionRef,
  rewardType: "FIXED_AMOUNT",
  calculationBase: "per_qualified_case",
  amount,
  rate: "",
  description,
});

const createExclusion = (): ExclusionRow => ({
  field: "promotion_overlap.group",
  operator: "IN",
  value: "VIP_CUSTOMER_ACQUISITION",
  description: "VIP 고객 유치 프로모션과 중복 불가",
});

const createReviewItem = (category: string, item: string): ReviewChecklistRow => ({ category, item });

const createImpactRow = (
  fieldName: string,
  labelKo: string,
  dataType: string,
  nullable: boolean,
  description: string,
  exampleValue: string,
): DataModelImpactRow => ({
  fieldName,
  labelKo,
  dataType,
  nullable,
  description,
  exampleValue,
});

const splitLines = (value: string) =>
  value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

const splitCommaOrLine = (value: string) =>
  value
    .split(/[\r\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);

export default function PromotionPage({ user }: { user: User }) {
  const [promotionName, setPromotionName] = useState("전문인 영입 프로모션");
  const [promotionCategory, setPromotionCategory] = useState("recruitment/professional_talent_acquisition");
  const [sourcePolicyText, setSourcePolicyText] = useState(
    "의사, 변호사, 세무사 등 전문인을 신규 영입하면 1건당 20만원 지급한다.\n단, 소속 영업사원이 서울지점인 경우에만 적용한다.\n영입 대상자의 연소득이 1억원 이상이면 추가 10만원을 지급한다.\n기존 VIP 고객 유치 프로모션과는 중복 불가이며, 중복 시 더 높은 금액의 프로모션만 적용한다.\n실적 인정 기준은 최종 계약 완료일 기준으로 한다."
  );
  const [description, setDescription] = useState(
    "서울지점 소속 영업사원이 전문인을 신규 영입하고 최종 계약 완료 시 기본 20만원을 지급하며, 연소득 1억원 이상이면 10만원을 추가 지급한다."
  );
  const [applyPeriod, setApplyPeriod] = useState("2026-04-01 ~ 2026-12-31");
  const [targetOrg, setTargetOrg] = useState("서울지점");
  const [targetProduct, setTargetProduct] = useState("전문인 영입");
  const [adminReviewRequired, setAdminReviewRequired] = useState(true);
  const [qualificationEvent, setQualificationEvent] = useState("recruitment.completed_and_contract.completed");
  const [effectiveDateBasis, setEffectiveDateBasis] = useState("contract.final_completed_date");
  const [settlementTiming, setSettlementTiming] = useState("정산일 별도 설정 필요");
  const [overlapPolicyType, setOverlapPolicyType] = useState<PromotionOverlapPolicyInput["policyType"]>("HIGHEST_ONLY");
  const [exclusiveGroup, setExclusiveGroup] = useState("VIP_CUSTOMER_ACQUISITION");
  const [priority, setPriority] = useState("100");
  const [combinableWith, setCombinableWith] = useState("");
  const [resolutionStrategy, setResolutionStrategy] = useState(
    "예상 지급액이 더 큰 프로모션 1개만 적용한다. 금액이 같으면 priority 값을 우선하고, 동률이면 관리자 수동 승인으로 보류한다."
  );
  const [requiredDataFieldsText, setRequiredDataFieldsText] = useState(
    [
      "employee.id",
      "employee.name",
      "employee.branch_id",
      "candidate.id",
      "candidate.profession",
      "candidate.annual_income",
      "candidate.is_verified",
      "recruitment.status",
      "recruitment.completed_date",
      "recruitment.owner_employee_id",
      "contract.id",
      "contract.date",
      "contract.status",
      "contract.is_cancelled",
      "approval.manager_approved",
    ].join("\n")
  );
  const [implementationHintsText, setImplementationHintsText] = useState(
    ["rule engine / DMN 기반 평가", "structured_rule_json 저장", "overlap policy table 별도 관리", "감사로그 필수"].join("\n")
  );
  const [groups, setGroups] = useState<ConditionGroup[]>([createBaseGroup(0), createBonusGroup()]);
  const [rewardRules, setRewardRules] = useState<RewardRuleRow[]>([
    createRewardRule("기본 지급", "1,2,3,4", "200000", "전문인 영입 1건당 기본 20만원 지급"),
    createRewardRule("추가 지급", "1,2,3,4,5", "100000", "연소득 1억원 이상이면 추가 10만원 지급"),
  ]);
  const [exclusions, setExclusions] = useState<ExclusionRow[]>([createExclusion()]);
  const [ambiguities, setAmbiguities] = useState<PromotionAmbiguityInput[]>([
    {
      level: "MUST_DECIDE",
      sourceText: "전문인",
      issue: "전문인 범위가 법적/업무적으로 불명확합니다.",
      recommendation: "직군 코드 테이블로 관리하고 의사/변호사/세무사처럼 명시 리스트를 운영하세요.",
    },
    {
      level: "SHOULD_CONFIRM",
      sourceText: "최종 계약 완료일",
      issue: "계약서 서명일, 승인일, 입금 완료일 중 무엇인지 불명확합니다.",
      recommendation: "contract.final_completed_date 또는 별도 완료일 필드를 확정하세요.",
    },
    {
      level: "SHOULD_CONFIRM",
      sourceText: "연소득",
      issue: "세전/세후, 최근연도/예상연봉 여부가 명확하지 않습니다.",
      recommendation: "최근 확정 세전 연소득으로 정의하고 증빙을 필수로 하세요.",
    },
  ]);
  const [reviewChecklist, setReviewChecklist] = useState<ReviewChecklistRow[]>([
    createReviewItem("조건 정의 확인", "전문인 직군과 지점 코드가 확정되었는가"),
    createReviewItem("데이터 존재 여부", "candidate.annual_income와 증빙 파일이 입력되는가"),
    createReviewItem("중복 정책 확인", "VIP 고객 유치와의 비교 기준이 총액으로 통일되었는가"),
    createReviewItem("정산 기준 시점 확인", "계약 완료일 기준과 정산월이 일치하는가"),
  ]);
  const [dataModelImpact, setDataModelImpact] = useState<DataModelImpactRow[]>([
    createImpactRow("candidate.profession_code", "전문인 직군 코드", "varchar(50)", false, "전문인 판정용 표준 코드", "PROF_DOCTOR"),
    createImpactRow("candidate.annual_income_proof_url", "연소득 증빙 파일", "text", true, "증빙 파일 URL", "gs://bucket/proof.pdf"),
    createImpactRow("promotion_overlap_group", "프로모션 중복 그룹", "varchar(100)", false, "중복 판단용 그룹 키", "VIP_CUSTOMER_ACQUISITION"),
  ]);
  const [status, setStatus] = useState("");

  const conditionCount = groups.reduce((sum, group) => sum + group.conditions.length, 0);

  const addGroup = () => {
    setGroups((current) => [...current, { groupName: `추가 조건 ${current.length + 1}`, logic: "AND", conditions: [{ field: "", operator: "=", value: "" }] }]);
  };

  const updateGroup = (groupIndex: number, key: keyof ConditionGroup, value: string) => {
    setGroups((current) =>
      current.map((group, index) => (index === groupIndex ? { ...group, [key]: value } : group))
    );
  };

  const addCondition = (groupIndex: number) => {
    setGroups((current) =>
      current.map((group, index) =>
        index === groupIndex
          ? { ...group, conditions: [...group.conditions, { field: "", operator: "=", value: "" }] }
          : group
      )
    );
  };

  const updateCondition = (
    groupIndex: number,
    conditionIndex: number,
    key: keyof ConditionRow,
    value: string
  ) => {
    setGroups((current) =>
      current.map((group, index) => {
        if (index !== groupIndex) return group;
        return {
          ...group,
          conditions: group.conditions.map((condition, itemIndex) =>
            itemIndex === conditionIndex ? { ...condition, [key]: value } : condition
          ),
        };
      })
    );
  };

  const removeCondition = (groupIndex: number, conditionIndex: number) => {
    setGroups((current) =>
      current.map((group, index) => {
        if (index !== groupIndex) return group;
        return { ...group, conditions: group.conditions.filter((_, itemIndex) => itemIndex !== conditionIndex) };
      })
    );
  };

  const removeGroup = (groupIndex: number) => {
    setGroups((current) => current.filter((_, index) => index !== groupIndex));
  };

  const addRewardRule = () => {
    setRewardRules((current) => [...current, createRewardRule(`보상 규칙 ${current.length + 1}`, "", "", "")]);
  };

  const updateRewardRule = (index: number, key: keyof RewardRuleRow, value: string) => {
    setRewardRules((current) => current.map((rule, itemIndex) => (itemIndex === index ? { ...rule, [key]: value } : rule)));
  };

  const removeRewardRule = (index: number) => {
    setRewardRules((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const addExclusion = () => {
    setExclusions((current) => [...current, { field: "", operator: "=", value: "", description: "" }]);
  };

  const updateExclusion = (index: number, key: keyof ExclusionRow, value: string) => {
    setExclusions((current) => current.map((row, itemIndex) => (itemIndex === index ? { ...row, [key]: value } : row)));
  };

  const removeExclusion = (index: number) => {
    setExclusions((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const addAmbiguity = () => {
    setAmbiguities((current) => [
      ...current,
      { level: "SHOULD_CONFIRM", sourceText: "", issue: "", recommendation: "" },
    ]);
  };

  const updateAmbiguity = (index: number, key: keyof PromotionAmbiguityInput, value: string) => {
    setAmbiguities((current) => current.map((row, itemIndex) => (itemIndex === index ? { ...row, [key]: value } : row)));
  };

  const removeAmbiguity = (index: number) => {
    setAmbiguities((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const addChecklistItem = () => {
    setReviewChecklist((current) => [...current, { category: "검토", item: "" }]);
  };

  const updateChecklistItem = (index: number, key: keyof ReviewChecklistRow, value: string) => {
    setReviewChecklist((current) => current.map((row, itemIndex) => (itemIndex === index ? { ...row, [key]: value } : row)));
  };

  const removeChecklistItem = (index: number) => {
    setReviewChecklist((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const addImpactRow = () => {
    setDataModelImpact((current) => [
      ...current,
      { fieldName: "", labelKo: "", dataType: "varchar(100)", nullable: true, description: "", exampleValue: "" },
    ]);
  };

  const updateImpactRow = (index: number, key: keyof DataModelImpactRow, value: string | boolean) => {
    setDataModelImpact((current) => current.map((row, itemIndex) => (itemIndex === index ? { ...row, [key]: value } : row)));
  };

  const removeImpactRow = (index: number) => {
    setDataModelImpact((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const structuredPreview = {
    promotion_name: promotionName,
    promotion_category: promotionCategory,
    description,
    version: "1.0.0",
    status: "draft",
    targets: [
      { field: "employee.branch_id", operator: "EQ", value: targetOrg, description: "대상 조직" },
      { field: "contract.product_category", operator: "EQ", value: targetProduct, description: "대상 상품" },
    ],
    conditions: groups.flatMap((group, groupIndex) =>
      group.conditions.map((condition, conditionIndex) => ({
        field: condition.field,
        operator: condition.operator,
        value: condition.value,
        logical_group: group.logic,
        description: `${group.groupName} - 조건 ${conditionIndex + 1}`,
        group_index: groupIndex + 1,
      }))
    ),
    exclusions: exclusions.filter((row) => row.field || row.value || row.description),
    reward_rules: rewardRules.map((rule) => ({
      rule_name: rule.ruleName,
      condition_ref: rule.conditionRef
        .split(",")
        .map((item) => Number(item.trim()))
        .filter((item) => Number.isFinite(item) && item > 0),
      reward_type: rule.rewardType,
      calculation_base: rule.calculationBase,
      amount: rule.amount ? Number(rule.amount) : null,
      rate: rule.rate ? Number(rule.rate) : null,
      currency: "KRW",
      description: rule.description,
    })),
    timing_rule: {
      qualification_event: qualificationEvent,
      effective_date_basis: effectiveDateBasis,
      settlement_timing: settlementTiming,
    },
    overlap_policy: {
      policy_type: overlapPolicyType,
      exclusive_group: exclusiveGroup,
      priority: priority ? Number(priority) : null,
      combinable_with: splitCommaOrLine(combinableWith),
      resolution_strategy: resolutionStrategy,
    },
    required_data_fields: splitLines(requiredDataFieldsText),
    admin_review_required: adminReviewRequired,
    explanation_template: {
      qualified_reason: ["서울지점 소속 영업사원", "전문인 직군", "신규 영입 완료", "최종 계약 완료"],
      disqualified_reason: [
        "서울지점 조건 불충족",
        "전문인 직군 아님",
        "영입 완료 아님",
        "계약 완료 아님",
        "VIP 고객 유치와 충돌하여 더 낮은 금액으로 제외",
      ],
      reward_breakdown: ["기본 지급 200,000원", "연소득 1억원 이상 추가 지급 100,000원", "총 지급액 300,000원"],
    },
    audit_fields: ["created_by", "created_at", "reviewed_by", "reviewed_at", "approved_by", "approved_at", "version"],
    ambiguities,
    review_checklist: reviewChecklist,
    data_model_impact: dataModelImpact,
    implementation_hints: splitLines(implementationHintsText),
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus("저장 중...");

    try {
      const token = await user.getIdToken();
      const [startDate, endDate] = applyPeriod.split(" ~ ");
      const payload = {
        name: promotionName,
        promotionCategory,
        sourcePolicyText,
        description,
        startDate: startDate ?? "",
        endDate: endDate ?? "",
        targetOrg,
        targetProduct,
        targets: structuredPreview.targets,
        groups: groups.map<PromotionConditionGroupInput>((group) => ({
          logic: group.logic,
          groupName: group.groupName,
          conditions: group.conditions,
        })),
        exclusions: exclusions.filter((row) => row.field || row.value || row.description),
        rewardRules: rewardRules.map<PromotionRewardRuleInput>((rule) => ({
          ruleName: rule.ruleName,
          conditionRef: rule.conditionRef
            .split(",")
            .map((item) => Number(item.trim()))
            .filter((item) => Number.isFinite(item) && item > 0),
          rewardType: rule.rewardType,
          calculationBase: rule.calculationBase,
          amount: rule.amount ? Number(rule.amount) : null,
          rate: rule.rate ? Number(rule.rate) : null,
          currency: "KRW",
          description: rule.description,
        })),
        timingRule: {
          qualificationEvent,
          effectiveDateBasis,
          settlementTiming,
        },
        overlapPolicy: {
          policyType: overlapPolicyType,
          exclusiveGroup,
          priority: priority ? Number(priority) : null,
          combinableWith: splitCommaOrLine(combinableWith),
          resolutionStrategy,
        },
        requiredDataFields: splitLines(requiredDataFieldsText),
        ambiguities: ambiguities.filter((row) => row.sourceText || row.issue || row.recommendation),
        reviewChecklist: reviewChecklist.filter((row) => row.category || row.item),
        dataModelImpact: dataModelImpact.filter((row) => row.fieldName || row.labelKo || row.description || row.exampleValue),
        implementationHints: splitLines(implementationHintsText),
        adminReviewRequired,
      };

      const result = await api.savePromotion(payload, token);
      setStatus(`프로모션 저장 완료: ${result.promotionId}`);
    } catch (error) {
      setStatus(`저장 실패: ${String(error)}`);
    }
  };

  return (
    <Layout title="프로모션 생성(조건입력)">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone="teal">묶음 내부: AND / OR</Chip>
            <Chip tone="blue">보상 규칙: condition_ref 참조</Chip>
          </div>
          <p className="mt-2">
            조건 묶음은 설명용 구조로 두고, 실제 지급 규칙은 아래 보상 규칙에서 조건 번호를 참조해 계산합니다.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <SectionCard title="프로모션 기본정보" subtitle="원문, 요약, 분류, 적용 범위를 함께 설정합니다.">
            <div className="space-y-3">
              <div>
                <FieldLabel>프로모션명</FieldLabel>
                <TextField value={promotionName} onChange={(e) => setPromotionName(e.target.value)} />
              </div>
              <div>
                <FieldLabel>프로모션 카테고리</FieldLabel>
                <SelectField value={promotionCategory} onChange={(e) => setPromotionCategory(e.target.value)}>
                  {categoryOptions.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </SelectField>
              </div>
              <div>
                <FieldLabel>적용 기간</FieldLabel>
                <TextField value={applyPeriod} onChange={(e) => setApplyPeriod(e.target.value)} />
              </div>
              <div>
                <FieldLabel>대상 조직</FieldLabel>
                <TextField value={targetOrg} onChange={(e) => setTargetOrg(e.target.value)} />
              </div>
              <div>
                <FieldLabel>대상 상품</FieldLabel>
                <TextField value={targetProduct} onChange={(e) => setTargetProduct(e.target.value)} />
              </div>
              <div>
                <FieldLabel>정책 원문</FieldLabel>
                <TextAreaField className="min-h-32 resize-y" value={sourcePolicyText} onChange={(e) => setSourcePolicyText(e.target.value)} />
              </div>
              <div>
                <FieldLabel>해석 요약</FieldLabel>
                <TextAreaField className="min-h-24 resize-y" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div>
                <FieldLabel>관리자 검토 필요</FieldLabel>
                <button
                  type="button"
                  onClick={() => setAdminReviewRequired((current) => !current)}
                  className={`flex h-[46px] w-full items-center justify-between rounded-xl border px-3 text-sm font-semibold shadow-sm transition ${adminReviewRequired ? "border-teal-200 bg-teal-50 text-teal-700" : "border-slate-300 bg-white text-slate-600"}`}
                >
                  <span>{adminReviewRequired ? "필요" : "불필요"}</span>
                  <span className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 ${adminReviewRequired ? "bg-teal-600" : "bg-slate-300"}`}>
                    <span className={`h-4 w-4 rounded-full bg-white transition ${adminReviewRequired ? "translate-x-4" : "translate-x-0"}`} />
                  </span>
                </button>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="조건 묶음"
            subtitle="묶음 내부는 AND 또는 OR로 계산하고, 보상 규칙은 별도 condition_ref로 연결합니다."
            action={<PrimaryButton type="button" onClick={addGroup}>+ 그룹 추가</PrimaryButton>}
          >
            <div className="space-y-4">
              {groups.map((group, groupIndex) => (
                <div key={`${groupIndex}-${group.groupName}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="grid flex-1 gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
                      <div>
                        <FieldLabel>그룹명</FieldLabel>
                        <TextField
                          value={group.groupName}
                          onChange={(e) => updateGroup(groupIndex, "groupName", e.target.value)}
                        />
                      </div>
                      <div>
                        <FieldLabel>그룹 논리</FieldLabel>
                        <SelectField
                          value={group.logic}
                          onChange={(e) => updateGroup(groupIndex, "logic", e.target.value)}
                        >
                          <option value="AND">AND</option>
                          <option value="OR">OR</option>
                        </SelectField>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 lg:justify-end">
                      <SecondaryButton type="button" onClick={() => addCondition(groupIndex)}>+ 조건 추가</SecondaryButton>
                      <SecondaryButton type="button" onClick={() => removeGroup(groupIndex)}>그룹 삭제</SecondaryButton>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3">
                    {group.conditions.map((condition, conditionIndex) => (
                      <div key={`${groupIndex}-${conditionIndex}-${condition.field}`} className="grid gap-2 sm:grid-cols-[1.1fr_120px_1.1fr_72px] sm:items-start">
                        <div>
                          <FieldLabel>조건 항목</FieldLabel>
                          <TextField
                            list={`condition-fields-${groupIndex}-${conditionIndex}`}
                            value={condition.field}
                            onChange={(e) => updateCondition(groupIndex, conditionIndex, "field", e.target.value)}
                          />
                          <datalist id={`condition-fields-${groupIndex}-${conditionIndex}`}>
                            {conditionPresets.map((preset) => (
                              <option key={preset} value={preset} />
                            ))}
                          </datalist>
                        </div>
                        <div>
                          <FieldLabel>연산자</FieldLabel>
                          <SelectField
                            value={condition.operator}
                            onChange={(e) => updateCondition(groupIndex, conditionIndex, "operator", e.target.value)}
                          >
                            <option value="=">=</option>
                            <option value=">=">&gt;=</option>
                            <option value="<=">&lt;=</option>
                            <option value="contains">포함</option>
                          </SelectField>
                        </div>
                        <div>
                          <FieldLabel>값</FieldLabel>
                          <TextField
                            value={condition.value}
                            onChange={(e) => updateCondition(groupIndex, conditionIndex, "value", e.target.value)}
                          />
                        </div>
                        <div className="pt-7">
                          <SecondaryButton type="button" onClick={() => removeCondition(groupIndex, conditionIndex)} className="w-full px-0">삭제</SecondaryButton>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                    <p className="text-sm text-slate-500">이 그룹은 <span className="font-bold text-teal-700">{group.logic}</span> 조건으로 계산됩니다.</p>
                    <Chip tone={group.logic === "AND" ? "teal" : "blue"}>{group.logic}</Chip>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
              그룹 간 결합은 <span className="font-bold text-teal-700">OR</span> 입니다. 예: (그룹1) OR (그룹2) OR (그룹3)
            </div>
          </SectionCard>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <SectionCard
            title="지급 규칙"
            subtitle="기본수당과 추가수당을 조건 참조로 분리합니다."
            action={<PrimaryButton type="button" onClick={addRewardRule}>+ 규칙 추가</PrimaryButton>}
          >
            <div className="space-y-3">
              {rewardRules.map((rule, index) => (
                <div key={`${index}-${rule.ruleName}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="grid gap-3 md:grid-cols-[1fr_130px]">
                    <div>
                      <FieldLabel>규칙명</FieldLabel>
                      <TextField value={rule.ruleName} onChange={(e) => updateRewardRule(index, "ruleName", e.target.value)} />
                    </div>
                    <div>
                      <FieldLabel>보상 유형</FieldLabel>
                      <SelectField value={rule.rewardType} onChange={(e) => updateRewardRule(index, "rewardType", e.target.value)}>
                        {rewardTypeOptions.map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </SelectField>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_120px]">
                    <div>
                      <FieldLabel>조건 참조</FieldLabel>
                      <TextField value={rule.conditionRef} onChange={(e) => updateRewardRule(index, "conditionRef", e.target.value)} placeholder="1,2,3,4" />
                    </div>
                    <div>
                      <FieldLabel>계산 기준</FieldLabel>
                      <TextField value={rule.calculationBase} onChange={(e) => updateRewardRule(index, "calculationBase", e.target.value)} placeholder="per_qualified_case" />
                    </div>
                    <div>
                      <FieldLabel>금액</FieldLabel>
                      <TextField value={rule.amount} onChange={(e) => updateRewardRule(index, "amount", e.target.value)} inputMode="numeric" placeholder="200000" />
                    </div>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-[120px_1fr_70px]">
                    <div>
                      <FieldLabel>정률</FieldLabel>
                      <TextField value={rule.rate} onChange={(e) => updateRewardRule(index, "rate", e.target.value)} inputMode="decimal" placeholder="0.1" />
                    </div>
                    <div>
                      <FieldLabel>설명</FieldLabel>
                      <TextField value={rule.description} onChange={(e) => updateRewardRule(index, "description", e.target.value)} />
                    </div>
                    <div className="pt-6">
                      <SecondaryButton type="button" onClick={() => removeRewardRule(index)} className="w-full px-0">
                        삭제
                      </SecondaryButton>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="제외 조건 / 중복 정책"
            subtitle="적용되지 않아야 하는 경우와 우선순위 기준을 지정합니다."
            action={<SecondaryButton type="button" onClick={addExclusion}>+ 제외 조건</SecondaryButton>}
          >
            <div className="space-y-3">
              <div className="grid gap-3 md:grid-cols-[1.1fr_100px_1.1fr]">
                <div>
                  <FieldLabel>중복 정책</FieldLabel>
                  <SelectField value={overlapPolicyType} onChange={(e) => setOverlapPolicyType(e.target.value as PromotionOverlapPolicyInput["policyType"])}>
                    {overlapOptions.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </SelectField>
                </div>
                <div>
                  <FieldLabel>우선순위</FieldLabel>
                  <TextField value={priority} onChange={(e) => setPriority(e.target.value)} inputMode="numeric" />
                </div>
                <div>
                  <FieldLabel>배타 그룹</FieldLabel>
                  <TextField value={exclusiveGroup} onChange={(e) => setExclusiveGroup(e.target.value)} />
                </div>
              </div>
              <div>
                <FieldLabel>조합 가능 프로모션</FieldLabel>
                <TextAreaField
                  className="min-h-20 resize-y"
                  value={combinableWith}
                  onChange={(e) => setCombinableWith(e.target.value)}
                  placeholder="한 줄에 하나씩 또는 콤마로 구분"
                />
              </div>
              <div>
                <FieldLabel>해결 전략</FieldLabel>
                <TextAreaField
                  className="min-h-24 resize-y"
                  value={resolutionStrategy}
                  onChange={(e) => setResolutionStrategy(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                {exclusions.map((row, index) => (
                  <div key={`${index}-${row.field}`} className="grid gap-2 md:grid-cols-[1fr_100px_1fr_70px] md:items-end">
                    <div>
                      <FieldLabel>제외 필드</FieldLabel>
                      <TextField value={row.field} onChange={(e) => updateExclusion(index, "field", e.target.value)} />
                    </div>
                    <div>
                      <FieldLabel>연산자</FieldLabel>
                      <SelectField value={row.operator} onChange={(e) => updateExclusion(index, "operator", e.target.value)}>
                        {operatorOptions.map((op) => (
                          <option key={op} value={op}>{op}</option>
                        ))}
                      </SelectField>
                    </div>
                    <div>
                      <FieldLabel>값</FieldLabel>
                      <TextField value={row.value} onChange={(e) => updateExclusion(index, "value", e.target.value)} />
                    </div>
                    <div>
                      <SecondaryButton type="button" onClick={() => removeExclusion(index)} className="w-full px-0">
                        삭제
                      </SecondaryButton>
                    </div>
                    <div className="md:col-span-4">
                      <FieldLabel>설명</FieldLabel>
                      <TextField value={row.description} onChange={(e) => updateExclusion(index, "description", e.target.value)} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </SectionCard>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <SectionCard
            title="필수 데이터 / 시간 기준"
            subtitle="실행에 필요한 데이터 필드와 판정 시점을 고정합니다."
            action={<Chip tone="slate">검토 대상</Chip>}
          >
            <div className="space-y-3">
              <div className="grid gap-3 md:grid-cols-3">
                <div>
                  <FieldLabel>자격 이벤트</FieldLabel>
                  <TextField value={qualificationEvent} onChange={(e) => setQualificationEvent(e.target.value)} />
                </div>
                <div>
                  <FieldLabel>유효일 기준</FieldLabel>
                  <TextField value={effectiveDateBasis} onChange={(e) => setEffectiveDateBasis(e.target.value)} />
                </div>
                <div>
                  <FieldLabel>정산 시점</FieldLabel>
                  <TextField value={settlementTiming} onChange={(e) => setSettlementTiming(e.target.value)} />
                </div>
              </div>
              <div>
                <FieldLabel>필수 데이터 필드</FieldLabel>
                <TextAreaField
                  className="min-h-40 resize-y"
                  value={requiredDataFieldsText}
                  onChange={(e) => setRequiredDataFieldsText(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel>구현 힌트</FieldLabel>
                <TextAreaField
                  className="min-h-28 resize-y"
                  value={implementationHintsText}
                  onChange={(e) => setImplementationHintsText(e.target.value)}
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="모호성 / 누락 정보"
            subtitle="실행 전 반드시 사람이 확정해야 하는 항목입니다."
            action={<SecondaryButton type="button" onClick={addAmbiguity}>+ 항목 추가</SecondaryButton>}
          >
            <div className="space-y-3">
              {ambiguities.map((row, index) => (
                <div key={`${index}-${row.sourceText}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="grid gap-3 md:grid-cols-[120px_1fr_70px] md:items-end">
                    <div>
                      <FieldLabel>판정 수준</FieldLabel>
                      <SelectField value={row.level} onChange={(e) => updateAmbiguity(index, "level", e.target.value)}>
                        <option value="MUST_DECIDE">MUST_DECIDE</option>
                        <option value="SHOULD_CONFIRM">SHOULD_CONFIRM</option>
                        <option value="OPTIONAL_ASSUMPTION">OPTIONAL_ASSUMPTION</option>
                      </SelectField>
                    </div>
                    <div>
                      <FieldLabel>원문 표현</FieldLabel>
                      <TextField value={row.sourceText} onChange={(e) => updateAmbiguity(index, "sourceText", e.target.value)} />
                    </div>
                    <div>
                      <SecondaryButton type="button" onClick={() => removeAmbiguity(index)} className="w-full px-0">
                        삭제
                      </SecondaryButton>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <div>
                      <FieldLabel>문제점</FieldLabel>
                      <TextAreaField className="min-h-24 resize-y" value={row.issue} onChange={(e) => updateAmbiguity(index, "issue", e.target.value)} />
                    </div>
                    <div>
                      <FieldLabel>추천 기준</FieldLabel>
                      <TextAreaField className="min-h-24 resize-y" value={row.recommendation} onChange={(e) => updateAmbiguity(index, "recommendation", e.target.value)} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>

        <SectionCard
          title="관리자 검토 체크리스트"
          subtitle="오픈 전 운영자가 확인해야 할 항목입니다."
          action={<SecondaryButton type="button" onClick={addChecklistItem}>+ 체크 항목</SecondaryButton>}
        >
          <div className="space-y-3">
            {reviewChecklist.map((row, index) => (
              <div key={`${index}-${row.category}-${row.item}`} className="grid gap-3 md:grid-cols-[140px_1fr_70px] md:items-end">
                <div>
                  <FieldLabel>범주</FieldLabel>
                  <TextField value={row.category} onChange={(e) => updateChecklistItem(index, "category", e.target.value)} />
                </div>
                <div>
                  <FieldLabel>항목</FieldLabel>
                  <TextField value={row.item} onChange={(e) => updateChecklistItem(index, "item", e.target.value)} />
                </div>
                <div>
                  <SecondaryButton type="button" onClick={() => removeChecklistItem(index)} className="w-full px-0">
                    삭제
                  </SecondaryButton>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="시스템 데이터 영향도"
          subtitle="현재 표준 필드로 못 담는 값은 코드 테이블/신규 컬럼으로 확장합니다."
          action={<SecondaryButton type="button" onClick={addImpactRow}>+ 필드 추가</SecondaryButton>}
        >
          <div className="space-y-3">
            {dataModelImpact.map((row, index) => (
              <div key={`${index}-${row.fieldName}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="grid gap-3 md:grid-cols-[1fr_1fr_140px_90px] md:items-end">
                  <div>
                    <FieldLabel>field_name</FieldLabel>
                    <TextField value={row.fieldName} onChange={(e) => updateImpactRow(index, "fieldName", e.target.value)} />
                  </div>
                  <div>
                    <FieldLabel>label_ko</FieldLabel>
                    <TextField value={row.labelKo} onChange={(e) => updateImpactRow(index, "labelKo", e.target.value)} />
                  </div>
                  <div>
                    <FieldLabel>data_type</FieldLabel>
                    <TextField value={row.dataType} onChange={(e) => updateImpactRow(index, "dataType", e.target.value)} />
                  </div>
                  <div>
                    <FieldLabel>nullable</FieldLabel>
                    <button
                      type="button"
                      onClick={() => updateImpactRow(index, "nullable", !row.nullable)}
                      className={`flex h-[46px] w-full items-center justify-between rounded-xl border px-3 text-sm font-semibold shadow-sm transition ${row.nullable ? "border-teal-200 bg-teal-50 text-teal-700" : "border-slate-300 bg-white text-slate-600"}`}
                    >
                      <span>{row.nullable ? "true" : "false"}</span>
                      <span className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 ${row.nullable ? "bg-teal-600" : "bg-slate-300"}`}>
                        <span className={`h-4 w-4 rounded-full bg-white transition ${row.nullable ? "translate-x-4" : "translate-x-0"}`} />
                      </span>
                    </button>
                  </div>
                </div>
                <div className="mt-3 grid gap-3 md:grid-cols-[1.4fr_1fr_auto] md:items-end">
                  <div>
                    <FieldLabel>description</FieldLabel>
                    <TextField value={row.description} onChange={(e) => updateImpactRow(index, "description", e.target.value)} />
                  </div>
                  <div>
                    <FieldLabel>example_value</FieldLabel>
                    <TextField value={row.exampleValue} onChange={(e) => updateImpactRow(index, "exampleValue", e.target.value)} />
                  </div>
                  <div>
                    <SecondaryButton type="button" onClick={() => removeImpactRow(index)} className="w-full px-0">
                      삭제
                    </SecondaryButton>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="구조화 미리보기" subtitle="저장될 JSON 구조를 그대로 확인합니다.">
          <TextAreaField className="min-h-80 resize-y font-mono text-xs leading-5" value={JSON.stringify(structuredPreview, null, 2)} readOnly />
        </SectionCard>

        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="text-sm text-slate-600">
            현재 묶음 수 <span className="font-bold text-slate-900">{groups.length}</span>개, 전체 조건 수 <span className="font-bold text-slate-900">{conditionCount}</span>개, 보상 규칙 <span className="font-bold text-slate-900">{rewardRules.length}</span>개
          </div>
          <PrimaryButton type="submit">프로모션 저장</PrimaryButton>
        </div>

        {status && <p className="text-sm text-slate-600">{status}</p>}
      </form>
    </Layout>
  );
}
