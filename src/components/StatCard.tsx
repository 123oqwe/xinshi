import type { LucideIcon } from "lucide-react";

type ColorVariant = "blue" | "green" | "amber" | "red" | "slate";

const colorStyles: Record<ColorVariant, { text: string; icon: string }> = {
  blue: { text: "text-blue-700", icon: "bg-blue-100 text-blue-600" },
  green: { text: "text-green-700", icon: "bg-green-100 text-green-600" },
  amber: { text: "text-amber-700", icon: "bg-amber-100 text-amber-600" },
  red: { text: "text-red-700", icon: "bg-red-100 text-red-600" },
  slate: { text: "text-slate-700", icon: "bg-slate-100 text-slate-600" },
};

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  color?: ColorVariant;
  subtitle?: string;
}

export default function StatCard({ title, value, icon: Icon, color = "blue", subtitle }: StatCardProps) {
  const styles = colorStyles[color];
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className={`mt-2 text-3xl font-bold ${styles.text}`}>{value}</p>
          {subtitle && <p className="mt-1 text-xs text-gray-400">{subtitle}</p>}
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${styles.icon}`}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}
