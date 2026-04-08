import Layout from "../components/Layout";
import { Chip, PrimaryButton, SectionCard, SecondaryButton } from "../components/ui";

const summaryCards = [
  { title: "진행 중 프로모션", value: "8건", accent: "border-teal-500 text-teal-700" },
  { title: "이번달 예상 지급액", value: "₩ 36,750,000", accent: "border-blue-500 text-blue-700" },
  { title: "실적 달성률", value: "78.5%", accent: "border-emerald-500 text-emerald-700" },
  { title: "지급 보류 건", value: "12건", accent: "border-rose-500 text-rose-700" },
];

const promotionRows = [
  { name: "신입 특별 보너스", period: "2024-05-01 ~ 2024-05-31", status: "진행중", amount: "₩ 933,000", tone: "teal" as const },
  { name: "상음 A 집중 프로모션", period: "2024-05-02 ~ 2024-05-30", status: "집행중", amount: "₩ 1,000,000", tone: "blue" as const },
  { name: "우수사원 보너스", period: "2024-05-21 ~ 2024-05-21", status: "대기", amount: "₩ 930,000", tone: "amber" as const },
];

const activityRows = [
  { title: "신입 특별 보너스", type: "프로모션 등록", owner: "이민호", amount: "80,000원" },
  { title: "상음 A 집중 프로모션", type: "조건 변경", owner: "이민호", amount: "60,000원" },
  { title: "우수사원 보너스", type: "실적 등록", owner: "김철수", amount: "50,000원" },
];

export default function DashboardPage() {
  return (
    <Layout title="대시보드">
      <div className="space-y-4">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <article key={card.title} className={`rounded-2xl border-l-4 bg-white p-4 shadow-sm ${card.accent}`}>
              <p className="text-sm text-slate-500">{card.title}</p>
              <p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-800">{card.value}</p>
            </article>
          ))}
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <SectionCard
            title="프로모션 목록"
            subtitle="운영 중인 프로모션을 확인합니다."
            action={<SecondaryButton>전체보기</SecondaryButton>}
          >
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 text-left">프로모션명</th>
                    <th className="px-4 py-3 text-left">적용기간</th>
                    <th className="px-4 py-3 text-left">상태</th>
                    <th className="px-4 py-3 text-right">지급액</th>
                  </tr>
                </thead>
                <tbody>
                  {promotionRows.map((row) => (
                    <tr key={row.name} className="border-t border-slate-200">
                      <td className="px-4 py-3 font-medium text-slate-800">{row.name}</td>
                      <td className="px-4 py-3 text-slate-600">{row.period}</td>
                      <td className="px-4 py-3"><Chip tone={row.tone}>{row.status}</Chip></td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-700">{row.amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard title="운영 이력" subtitle="최근 등록, 조건 변경, 실적 반영 내역">
            <div className="space-y-3">
              {activityRows.map((row) => (
                <div key={`${row.type}-${row.title}`} className="rounded-xl border border-slate-200 px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{row.title}</p>
                      <p className="mt-1 text-xs text-slate-500">{row.type} · 담당자 {row.owner}</p>
                    </div>
                    <p className="text-sm font-bold text-slate-700">{row.amount}</p>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </section>
      </div>
    </Layout>
  );
}
