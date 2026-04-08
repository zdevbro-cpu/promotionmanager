import Layout from "../components/Layout";

const cards = [
  { title: "총 지급액(이번달)", value: "₩ 0", color: "from-blue-500 to-blue-700" },
  { title: "실적 달성률", value: "0%", color: "from-emerald-500 to-emerald-700" },
  { title: "진행 중 프로모션", value: "0건", color: "from-amber-500 to-amber-700" },
  { title: "지급 보류 건", value: "0건", color: "from-rose-500 to-rose-700" },
];

export default function DashboardPage() {
  return (
    <Layout title="프로모션 관리 대시보드">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article
            key={card.title}
            className={`rounded-xl bg-gradient-to-r ${card.color} p-5 text-white shadow-md`}
          >
            <p className="text-sm opacity-90">{card.title}</p>
            <p className="mt-3 text-3xl font-semibold">{card.value}</p>
          </article>
        ))}
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-lg font-semibold">프로모션 목록</h3>
          <p className="text-sm text-slate-500">등록된 프로모션이 없습니다.</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-lg font-semibold">운영 이력</h3>
          <p className="text-sm text-slate-500">최근 운영 이력이 없습니다.</p>
        </div>
      </section>
    </Layout>
  );
}
