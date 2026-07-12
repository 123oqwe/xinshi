"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Bot, ShieldCheck, FileText, ScrollText, Shield } from "lucide-react";

const navItems = [
  { href: "/", label: "仪表盘", icon: LayoutDashboard },
  { href: "/assistants", label: "AI 助手", icon: Bot },
  { href: "/rules", label: "规则", icon: ShieldCheck },
  { href: "/decisions", label: "决策", icon: FileText },
  { href: "/audit", label: "审计", icon: ScrollText },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-screen w-60 flex-shrink-0 flex-col bg-slate-900">
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-slate-800">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600">
          <Shield size={20} className="text-white" />
        </div>
        <div>
          <h1 className="text-base font-bold text-white">信石</h1>
          <p className="text-[11px] text-slate-400">AI 信任基础设施</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4">
        <ul className="space-y-1">
          {navItems.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-slate-800 text-white"
                      : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                  }`}
                >
                  <item.icon size={18} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-slate-800 px-5 py-4">
        <Link
          href="/organizations/register"
          className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
        >
          注册新组织
        </Link>
      </div>
    </aside>
  );
}
