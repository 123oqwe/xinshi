"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bot, AlertTriangle, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { apiFetch } from "@/lib/store";

interface AssistantDetail {
  id: string;
  orgId: string;
  name: string;
  description: string;
  modelVersion: string;
  capabilities: Record<string, unknown>;
  creditScore: number;
  status: string;
  createdAt: string;
  creditEvents: Array<{
    id: string;
    delta: number;
    reason: string;
    createdAt: string;
  }>;
  decisions: Array<{
    id: string;
    decisionType: string;
    hash: string;
    timestamp: string;
    verifications: Array<{ result: string }>;
  }>;
}

function scoreColor(score: number) {
  if (score >= 70) return "text-green-600";
  if (score >= 50) return "text-amber-600";
  return "text-red-600";
}

function scoreBg(score: number) {
  if (score >= 70) return "bg-green-100 text-green-700";
  if (score >= 50) return "bg-amber-100 text-amber-700";
  return "bg-red-100 text-red-700";
}

function deltaIcon(delta: number) {
  if (delta > 0) return <TrendingUp size={14} className="text-green-500" />;
  if (delta < 0) return <TrendingDown size={14} className="text-red-500" />;
  return <Minus size={14} className="text-gray-400" />;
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

export default function AssistantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<AssistantDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDetail() {
      try {
        const res = await apiFetch(`/api/assistants/${id}`);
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
    fetchDetail();
  }, [id]);

  if (loading) {
    return <div className="p-8 text-gray-400">加载中...</div>;
  }

  if (error) {
    return (
      <div className="p-8">
        <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle size={16} />
          {error}
        </div>
        <Link href="/assistants" className="mt-4 inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700">
          <ArrowLeft size={14} />
          返回助手列表
        </Link>
      </div>
    );
  }

  if (!data) return null;

  let capabilities: string[] = [];
  if (Array.isArray(data.capabilities)) {
    capabilities = data.capabilities.map(String);
  } else if (data.capabilities && typeof data.capabilities === "object") {
    capabilities = Object.keys(data.capabilities);
  }

  return (
    <div className="p-6 lg:p-8">
      <Link href="/assistants" className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft size={14} />
        返回助手列表
      </Link>

      {/* Header */}
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100">
              <Bot size={24} className="text-blue-600" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-800">{data.name}</h1>
              {data.description && <p className="text-sm text-gray-500">{data.description}</p>}
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-400">信用分</p>
            <p className={`text-3xl font-bold ${scoreColor(data.creditScore)}`}>{data.creditScore}</p>
            <span className={`mt-1 inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${scoreBg(data.creditScore)}`}>
              {data.creditScore >= 70 ? "良好" : data.creditScore >= 50 ? "一般" : "高风险"}
            </span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-gray-100 pt-4 lg:grid-cols-4">
          <div>
            <p className="text-xs text-gray-400">模型版本</p>
            <p className="mt-1 text-sm font-medium text-slate-700">{data.modelVersion}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400">状态</p>
            <p className="mt-1 text-sm font-medium text-slate-700">
              {data.status === "active" ? "活跃" : "已暂停"}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-400">创建时间</p>
            <p className="mt-1 text-sm font-medium text-slate-700">
              {new Date(data.createdAt).toLocaleString("zh-CN")}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-400">助手 ID</p>
            <p className="mt-1 truncate text-sm font-mono text-gray-500">{data.id}</p>
          </div>
        </div>

        {capabilities.length > 0 && (
          <div className="mt-4 border-t border-gray-100 pt-4">
            <p className="text-xs text-gray-400">能力范围</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {capabilities.map((cap, i) => (
                <span key={i} className="rounded-md bg-gray-100 px-2.5 py-1 text-xs text-gray-600">
                  {cap}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Credit score history */}
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-700">信用分变动历史</h2>
          </div>
          <div className="p-5">
            {data.creditEvents.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-400">暂无信用分变动记录</p>
            ) : (
              <div className="space-y-3">
                {data.creditEvents.map((ev, index) => (
                  <div key={ev.id ?? index} className="flex items-center gap-3 border-b border-gray-50 pb-3 last:border-0">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-gray-50">
                      {deltaIcon(ev.delta)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-slate-700">{ev.reason}</p>
                      <p className="text-xs text-gray-400">{new Date(ev.createdAt).toLocaleString("zh-CN")}</p>
                    </div>
                    <span className={`text-sm font-bold ${ev.delta > 0 ? "text-green-600" : ev.delta < 0 ? "text-red-600" : "text-gray-400"}`}>
                      {ev.delta > 0 ? "+" : ""}{ev.delta}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent decisions */}
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-700">最近决策</h2>
          </div>
          <div className="divide-y divide-gray-50">
            {data.decisions.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-400">暂无决策记录</p>
            ) : (
              data.decisions.map((d) => (
                <Link
                  key={d.id}
                  href={`/decisions/${d.id}`}
                  className="flex items-center justify-between px-5 py-3 hover:bg-gray-50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-700">{d.decisionType}</p>
                    <p className="text-xs text-gray-400">
                      {d.hash.slice(0, 16)}... · {new Date(d.timestamp).toLocaleString("zh-CN")}
                    </p>
                  </div>
                  {resultBadge(d.verifications[0]?.result ?? "")}
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
