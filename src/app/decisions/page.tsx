"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, AlertTriangle, Filter } from "lucide-react";
import { getOrgId, apiFetch } from "@/lib/store";

interface Decision {
  id: string;
  assistantId: string;
  assistantName: string;
  decisionType: string;
  hash: string;
  worstResult: string;
  timestamp: string;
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

export default function DecisionsPage() {
  const [orgId, setOrgIdState] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [assistants, setAssistants] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterAssistant, setFilterAssistant] = useState("");

  useEffect(() => {
    setMounted(true);
    const id = getOrgId();
    setOrgIdState(id);
    if (id) {
      fetchDecisions(id);
      fetchAssistants(id);
    } else {
      setLoading(false);
    }
  }, []);

  async function fetchDecisions(id: string, assistantId?: string) {
    setLoading(true);
    setError(null);
    try {
      let url = `/api/decisions?orgId=${id}`;
      if (assistantId) url += `&assistantId=${assistantId}`;
      const res = await apiFetch(url);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `请求失败 (${res.status})`);
      }
      const data = await res.json();
      setDecisions(Array.isArray(data) ? data : data.decisions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "未知错误");
    } finally {
      setLoading(false);
    }
  }

  async function fetchAssistants(id: string) {
    try {
      const res = await apiFetch(`/api/assistants?orgId=${id}`);
      if (res.ok) {
        const data = await res.json();
        setAssistants(Array.isArray(data) ? data : data.assistants || []);
      }
    } catch { /* ignore */ }
  }

  function handleFilter(value: string) {
    setFilterAssistant(value);
    if (orgId) fetchDecisions(orgId, value || undefined);
  }

  if (!mounted) return <div className="p-8 text-gray-400">加载中...</div>;

  if (!orgId) {
    return (
      <div className="p-8">
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          请先在仪表盘选择或注册组织。
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">决策列表</h1>
        <p className="mt-1 text-sm text-gray-500">查看所有 AI 决策存证记录</p>
      </div>

      {/* Filter bar */}
      <div className="mb-4 flex items-center gap-3">
        <div className="flex items-center gap-2">
          <Filter size={15} className="text-gray-400" />
          <select
            value={filterAssistant}
            onChange={(e) => handleFilter(e.target.value)}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">全部助手</option>
            {assistants.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
        <span className="text-sm text-gray-400">共 {decisions.length} 条记录</span>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle size={16} />
          {error}
        </div>
      )}

      {loading && <div className="py-20 text-center text-gray-400">加载中...</div>}

      {!loading && !error && decisions.length === 0 && (
        <div className="rounded-lg border border-gray-200 bg-white py-16 text-center shadow-sm">
          <FileText size={40} className="mx-auto text-gray-300" />
          <p className="mt-3 text-sm text-gray-500">暂无决策记录</p>
        </div>
      )}

      {!loading && !error && decisions.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="px-5 py-3 text-left font-medium text-gray-500">时间</th>
                  <th className="px-5 py-3 text-left font-medium text-gray-500">AI 助手</th>
                  <th className="px-5 py-3 text-left font-medium text-gray-500">决策类型</th>
                  <th className="px-5 py-3 text-left font-medium text-gray-500">哈希</th>
                  <th className="px-5 py-3 text-left font-medium text-gray-500">验证结果</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {decisions.map((d) => (
                  <tr key={d.id} className="hover:bg-gray-50 transition-colors">
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-gray-500">
                      {new Date(d.timestamp).toLocaleString("zh-CN")}
                    </td>
                    <td className="px-5 py-3 text-slate-700">{d.assistantName || d.assistantId.slice(0, 8)}</td>
                    <td className="px-5 py-3 text-slate-700">{d.decisionType}</td>
                    <td className="px-5 py-3 font-mono text-xs text-gray-400">
                      {d.hash.slice(0, 16)}...
                    </td>
                    <td className="px-5 py-3">{resultBadge(d.worstResult)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
