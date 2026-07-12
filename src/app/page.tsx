"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, XCircle, TrendingUp, Bot, Link2, AlertTriangle, Plus } from "lucide-react";
import StatCard from "@/components/StatCard";
import { getOrgId, setOrgId, clearAuth, apiFetch } from "@/lib/store";

interface DashboardData {
  totalDecisions: number;
  passCount: number;
  violationCount: number;
  passRate: number;
  assistants: Array<{
    id: string;
    name: string;
    creditScore: number;
    status: string;
  }>;
  chainValid: boolean;
  chainBrokenAt: number | null;
  recentDecisions: Array<{
    id: string;
    assistantName: string;
    decisionType: string;
    hash: string;
    worstResult: string;
    timestamp: string;
  }>;
}

function resultBadge(result: string) {
  switch (result) {
    case "pass":
      return <span className="inline-flex items-center rounded-md bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">通过</span>;
    case "warning":
      return <span className="inline-flex items-center rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">警告</span>;
    case "violation":
      return <span className="inline-flex items-center rounded-md bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">违规</span>;
    default:
      return <span className="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">未知</span>;
  }
}

function scoreColor(score: number) {
  if (score >= 70) return "text-green-600";
  if (score >= 50) return "text-amber-600";
  return "text-red-600";
}

export default function DashboardPage() {
  const [orgId, setOrgIdState] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showOrgInput, setShowOrgInput] = useState(false);
  const [orgInput, setOrgInput] = useState("");

  useEffect(() => {
    setMounted(true);
    const id = getOrgId();
    setOrgIdState(id);
    if (id) {
      fetchDashboard(id);
    } else {
      setLoading(false);
    }
  }, []);

  async function fetchDashboard(id: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/dashboard/${id}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `请求失败 (${res.status})`);
      }
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "未知错误");
    } finally {
      setLoading(false);
    }
  }

  function handleSetOrgId() {
    const trimmed = orgInput.trim();
    if (!trimmed) return;
    setOrgId(trimmed);
    setOrgIdState(trimmed);
    setShowOrgInput(false);
    setOrgInput("");
    fetchDashboard(trimmed);
  }

  if (!mounted) {
    return <div className="p-8 text-gray-400">加载中...</div>;
  }

  if (!orgId) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8">
        <div className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-8 shadow-sm">
          <h2 className="text-xl font-bold text-slate-800">欢迎使用信石</h2>
          <p className="mt-2 text-sm text-gray-500">
            AI 决策存证、验证与信用评分平台。请先注册组织或输入已有的组织 ID。
          </p>
          <div className="mt-6 space-y-3">
            <Link
              href="/organizations/register"
              className="flex items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
            >
              <Plus size={16} />
              注册新组织
            </Link>
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-gray-200" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white px-3 text-xs text-gray-400">或</span>
              </div>
            </div>
            {showOrgInput ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={orgInput}
                  onChange={(e) => setOrgInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSetOrgId()}
                  placeholder="输入组织 ID"
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <button
                  onClick={handleSetOrgId}
                  className="w-full rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  确认
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowOrgInput(true)}
                className="w-full rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                输入已有组织 ID
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">仪表盘</h1>
          <p className="mt-1 text-sm text-gray-500">组织 ID: {orgId}</p>
        </div>
        <button
          onClick={() => {
            clearAuth();
            setOrgIdState(null);
            setData(null);
          }}
          className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors"
        >
          切换组织
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-20 text-gray-400">加载中...</div>
      )}

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle size={16} />
          {error}
        </div>
      )}

      {!loading && !error && data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="决策总数" value={data.totalDecisions} icon={TrendingUp} color="blue" />
            <StatCard title="通过率" value={`${data.passRate.toFixed(1)}%`} icon={CheckCircle2} color="green" subtitle={`${data.passCount} 条通过`} />
            <StatCard title="违规数" value={data.violationCount} icon={XCircle} color="red" />
            <StatCard
              title="哈希链状态"
              value={data.chainValid ? "完整" : "断裂"}
              icon={Link2}
              color={data.chainValid ? "green" : "red"}
              subtitle={data.chainBrokenAt !== null ? `断裂于第 ${data.chainBrokenAt + 1} 条` : "所有记录验证通过"}
            />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
              <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-3.5">
                <Bot size={16} className="text-gray-400" />
                <h2 className="text-sm font-semibold text-slate-700">AI 助手信用分排名</h2>
              </div>
              <div className="p-5">
                {data.assistants.length === 0 ? (
                  <p className="py-6 text-center text-sm text-gray-400">暂无注册助手</p>
                ) : (
                  <div className="space-y-3">
                    {data.assistants.map((a, i) => (
                      <Link
                        key={a.id}
                        href={`/assistants/${a.id}`}
                        className="flex items-center justify-between rounded-md border border-gray-100 px-4 py-2.5 hover:border-blue-200 hover:bg-blue-50/50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-500">
                            {i + 1}
                          </span>
<span className="text-sm font-medium text-slate-700">{a.name}</span>
                          {a.status === "suspended" && (
                            <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-medium text-red-600">高风险</span>
                          )}
                        </div>
                        <span className={`text-lg font-bold ${scoreColor(a.creditScore)}`}>{a.creditScore}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-700">最近决策</h2>
                <Link href="/decisions" className="text-xs text-blue-600 hover:text-blue-700">
                  查看全部
                </Link>
              </div>
              <div className="divide-y divide-gray-50">
                {data.recentDecisions.length === 0 ? (
                  <p className="py-6 text-center text-sm text-gray-400">暂无决策记录</p>
                ) : (
                  data.recentDecisions.map((d) => (
                    <Link
                      key={d.id}
                      href={`/decisions/${d.id}`}
                      className="flex items-center justify-between px-5 py-3 hover:bg-gray-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-700">{d.decisionType}</p>
                        <p className="text-xs text-gray-400">
                          {d.assistantName} · {d.hash.slice(0, 16)}...
                        </p>
                      </div>
                      {resultBadge(d.worstResult)}
                    </Link>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {!loading && !error && !data && (
        <div className="py-20 text-center text-sm text-gray-400">暂无数据</div>
      )}
    </div>
  );
}
