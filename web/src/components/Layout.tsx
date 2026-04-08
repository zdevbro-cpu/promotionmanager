import { ReactNode } from "react";
import { NavLink } from "react-router-dom";

type LayoutProps = {
  title: string;
  children: ReactNode;
};

const navItems = [
  { to: "/performance", label: "실적 입력(앱)" },
  { to: "/promotions", label: "프로모션 조건" },
  { to: "/", label: "현황" },
];

export default function Layout({ title, children }: LayoutProps) {
  return (
    <div className="min-h-screen">
      <header className="bg-gradient-to-r from-brand-900 to-brand-500 text-white shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <h1 className="text-xl font-bold">프로모션매니저</h1>
          <nav className="flex gap-2">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-sm ${isActive ? "bg-white/20" : "hover:bg-white/10"}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4">
        <h2 className="mb-4 text-2xl font-semibold text-slate-800">{title}</h2>
        {children}
      </main>
    </div>
  );
}
