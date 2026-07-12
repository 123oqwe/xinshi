"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bot, Plus, AlertTriangle, X } from "lucide-react";
import { getOrgId, apiFetch, setApiKey } from "@/lib/store";

interface Assistant {
  id: string;
  name: string;
  description: string;
  modelVersion: string;
  creditScore: number;
  status: string;
  createdAt: string;
}

function scoreClass(score: number) {
  if (score >= 70) return "bg-green-100 text-green-700";
  if (score >= 50) return "bg-amber-100 text-amber-700";
  return "bg-red-100 text-red-700";
}

function scoreText(score: number) {
  return score >= 70 ? "text-green-600" : score >= 50 ? "text-amber-600" : "text-red-600";
}

export default function AssistantsPage() {
  const [orgId, setOrgIdState] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [assistants, setAssistants] = useState<Assistant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [fName, setFName] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fModel, setFModel] = useState("");
  const [fCaps, setFCaps] = useState("");
  const [fApiKey, setFApiKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    const id = getOrgId();
    setOrgIdState(id);
    if (id) fetchAssistants(id);
    else setLoading(false);
  }, []);

  async function fetchAssistants(id: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/assistants?orgId=${id}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({} as Record<string, unknown>));
        throw new Error(body.error || `请求失败 (${res.status})`);
      }
      const data = await res.json();
      setAssistants(Array.isArray(data) ? data : data.assistants || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "未知错误");
    } finally {
      setLoading(false);
    }
  }

  async function reactivate(id: string) {
    if (!confirm("确定要恢复此助手吗？信用分将重置为 60。")) return;
    try {
      const res = await apiFetch(`/api/assistants/${id}/reactivate`, { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({} as Record<string, unknown>));
        throw new Error(body.error || `请求失败 (${res.status})`);
      }
      const oid = getOrgId(); if (oid) fetchAssistants(oid);
    } catch (err) {
      alert(err instanceof Error ? err.message : "未知错误");
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetch("/api/assistants", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${fApiKey}`,
        },
        body: JSON.stringify({
          name: fName,
          description: fDesc,
          modelVersion: fModel,
          capabilities: fCaps.split(",").map((s) => s.trim()).filter(Boolean),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({} as Record<string, unknown>));
        throw new Error(body.error || `注册失败 (${res.status})`);
      }
      setApiKey(fApiKey);
      setShowForm(false);
      setFName("");
      setFDesc("");
      setFModel("");
      setFCaps("");
      setFApiKey("");
      if (orgId) fetchAssistants(orgId);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "未知错误");
    } finally {
      setSubmitting(false);
    }
  }

  if (!mounted) return <div className="p-8 text-gray-400">加载中...</div>;

  if (!orgId) {
    return (
      <div className="p-8">
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          请先在仪表盘选择或注册组织。
          <Link href="/" className="ml-2 font-medium text-blue-600 hover:text-blue-700">前往仪表盘</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">AI 助手</h1>
          <p className="mt-1 text-sm text-gray-500">管理已注册的 AI 助手及其信用分</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
        >
          <Plus size={16} />
          注册新助手
        </button>
      </div>

      {loading && <div className="py-20 text-center text-gray-400">加载中...</div>}

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle size={16} />
          {error}
        </div>
      )}

      {!loading && !error && assistants.length === 0 && (
        <div className="rounded-lg border border-gray-200 bg-white py-16 text-center shadow-sm">
          <Bot size={40} className="mx-auto text-gray-300" />
          <p className="mt-3 text-sm text-gray-500">暂无注册的 AI 助手</p>
          <button
            onClick={() => setShowForm(true)}
            className="mt-4 text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            注册第一个助手
          </button>
        </div>
      )}

      {!loading && !error && assistants.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="px-5 py-3 text-left font-medium text-gray-500">名称</th>
                <th className="px-5 py-3 text-left font-medium text-gray-500">模型版本</th>
                <th className="px-5 py-3 text-left font-medium text-gray-500">信用分</th>
                <th className="px-5 py-3 text-left font-medium text-gray-500">状态</th>
                <th className="px-5 py-3 text-left font-medium text-gray-500">创建时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {assistants.map((a) => (
                <tr key={a.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-3">
                    <Link href={`/assistants/${a.id}`} className="font-medium text-blue-600 hover:text-blue-700">
                      {a.name}
                    </Link>
                    {a.description && (
                      <p className="text-xs text-gray-400">{a.description}</p>
                    )}
                  </td>
                  <td className="px-5 py-3 text-gray-600">{a.modelVersion}</td>
                  <td className="px-5 py-3">
                    <span className={`inline-flex items-center rounded-md px-2.5 py-1 text-sm font-bold ${scoreClass(a.creditScore)}`}>
                      {a.creditScore}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {a.status === "active" ? (
                      <span className="inline-flex items-center gap-1 text-xs text-green-600">
                        <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                        活跃
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-red-600">
                        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                        已暂停
                        <button
                          onClick={() => reactivate(a.id)}
                          className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 hover:bg-amber-200 transition-colors"
                        >
                          恢复
                        </button>
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-xs text-gray-400">
                    {new Date(a.createdAt).toLocaleString("zh-CN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Register form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-800">注册新助手</h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600">
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div className="mb-4 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                <AlertTriangle size={14} />
                {formError}
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700">API Key</label>
                <input
                  type="text"
                  required
                  value={fApiKey}
                  onChange={(e) => setFApiKey(e.target.value)}
                  placeholder="xs_..."
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <p className="mt-1 text-xs text-gray-400">组织注册时生成的 API Key</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">助手名称</label>
                <input
                  type="text"
                  required
                  value={fName}
                  onChange={(e) => setFName(e.target.value)}
                  placeholder="如：采购审批助手"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">描述</label>
                <input
                  type="text"
                  required
                  value={fDesc}
                  onChange={(e) => setFDesc(e.target.value)}
                  placeholder="简要描述助手用途"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">模型版本</label>
                <input
                  type="text"
                  required
                  value={fModel}
                  onChange={(e) => setFModel(e.target.value)}
                  placeholder="如：gpt-4o / claude-4-sonnet"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">能力范围</label>
                <input
                  type="text"
                  value={fCaps}
                  onChange={(e) => setFCaps(e.target.value)}
                  placeholder="采购审批, 供应商评估, 价格比较"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <p className="mt-1 text-xs text-gray-400">用逗号分隔多个能力</p>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                >
                  {submitting ? "注册中..." : "注册"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
