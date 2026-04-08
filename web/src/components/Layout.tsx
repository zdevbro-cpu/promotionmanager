import { ReactNode } from "react";
import { NavLink } from "react-router-dom";

type LayoutProps = {
  title: string;
  children: ReactNode;
};

const navItems = [
  { to: "/dashboard", label: "대시보드" },
  { to: "/promotions", label: "생성(조건입력)" },
  { to: "/performance", label: "실적입력" },
];

export default function Layout({ title, children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-slate-100">
      <div className="mx-auto min-h-screen max-w-6xl px-3 py-4 sm:px-4 sm:py-5">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <header className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-teal-700 sm:text-2xl">{title}</h1>
                <p className="mt-1 text-sm text-slate-500">프로모션매니저</p>
              </div>
              <nav className="flex flex-wrap gap-2">
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                        isActive
                          ? "border-teal-600 bg-teal-50 text-teal-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </div>
          </header>
          <main className="p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
