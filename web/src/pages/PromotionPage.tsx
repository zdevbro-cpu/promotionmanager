import { useState } from "react";
import Layout from "../components/Layout";

type ConditionRow = {
  field: string;
  operator: string;
  value: string;
};

export default function PromotionPage() {
  const [promotionName, setPromotionName] = useState("");
  const [conditions, setConditions] = useState<ConditionRow[]>([
    { field: "계약금액", operator: ">=", value: "1000000" },
  ]);

  const addCondition = () => {
    setConditions((current) => [...current, { field: "", operator: "=", value: "" }]);
  };

  const updateCondition = (index: number, key: keyof ConditionRow, value: string) => {
    setConditions((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, [key]: value } : item))
    );
  };

  const removeCondition = (index: number) => {
    setConditions((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  return (
    <Layout title="프로모션 조건">
      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-lg font-semibold">프로모션 기본정보</h3>
          <div className="space-y-2">
            <input
              className="w-full rounded-md border border-slate-300 p-2"
              placeholder="프로모션명"
              value={promotionName}
              onChange={(e) => setPromotionName(e.target.value)}
            />
            <input className="w-full rounded-md border border-slate-300 p-2" placeholder="적용 기간" />
            <input className="w-full rounded-md border border-slate-300 p-2" placeholder="대상 조직" />
            <input className="w-full rounded-md border border-slate-300 p-2" placeholder="대상 상품" />
          </div>
        </article>

        <article className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-lg font-semibold">조건 추가</h3>
            <button
              type="button"
              onClick={addCondition}
              className="rounded-md bg-brand-500 px-3 py-2 text-sm font-semibold text-white"
            >
              + 조건 추가
            </button>
          </div>
          <div className="space-y-3">
            {conditions.map((condition, index) => (
              <div
                key={`${index}-${condition.field}`}
                className="grid grid-cols-1 gap-2 md:grid-cols-[1.2fr_1fr_1.4fr_auto]"
              >
                <input
                  className="rounded-md border border-slate-300 p-2"
                  placeholder="필드"
                  value={condition.field}
                  onChange={(e) => updateCondition(index, "field", e.target.value)}
                />
                <select
                  className="rounded-md border border-slate-300 p-2"
                  value={condition.operator}
                  onChange={(e) => updateCondition(index, "operator", e.target.value)}
                >
                  <option value="=">=</option>
                  <option value=">=">&gt;=</option>
                  <option value="<=">&lt;=</option>
                  <option value="contains">포함</option>
                </select>
                <input
                  className="rounded-md border border-slate-300 p-2"
                  placeholder="값"
                  value={condition.value}
                  onChange={(e) => updateCondition(index, "value", e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => removeCondition(index)}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700"
                >
                  삭제
                </button>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-slate-500">
            조건은 계속 추가할 수 있고, 나중에 AND / OR 그룹과 우선순위 규칙을 붙입니다.
          </p>
        </article>
      </section>
    </Layout>
  );
}