"use client";

import { useEffect, useState } from "react";
import { ScrollText, AlertTriangle, CheckCircle2, XCircle, Download, RefreshCw } from "lucide-react";
import { getOrgId, apiFetch } from "@/lib/store";

interface VerifyResult {
  valid: boolean;
  totalDecisions: number;
  brokenAt: number | null;
}

export default function AuditPage() {
  const [orgId, setOrgIdState] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    const id = getOrgId();
    setOrgIdState(id);
    if (id) runVerify(id);
  }, []);

  async function runVerify(id: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/audit/verify-chain?orgId=${id}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `请求失败 (${res.status})`);
      }
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "未知错误");
    } finally {
      setLoading(false);
    }
  }

  function exportReport() {
    if (!result || !orgId) return;
    const report = {
      exportedAt: new Date().toISOString(),
      organizationId: orgId,
      hashChainValid: result.valid,
      totalDecisions: result.totalDecisions,
      brokenAt: result.brokenAt,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-report-${orgId.slice(0, 8)}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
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
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">审计</h1>
          <p className="mt-1 text-sm text-gray-500">验证哈希链完整性，导出审计报告</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => orgId && runVerify(orgId)}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            重新验证
          </button>
          <button
            onClick={exportReport}
            disabled={!result || loading}
            className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
          >
            <Download size={14} />
            导出报告
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle size={16} />
          {error}
        </div>
      )}

      {loading && <div className="py-20 text-center text-gray-400">验证中...</div>}

      {!loading && !error && result && (
        <>
          {/* Status banner */}
          <div className={`mb-6 flex items-center gap-3 rounded-lg border p-5 ${
            result.valid
              ? "border-green-200 bg-green-50"
              : "border-red-200 bg-red-50"
          }`}>
            <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${
              result.valid ? "bg-green-100" : "bg-red-100"
            }`}>
              {result.valid
                ? <CheckCircle2 size={24} className="text-green-600" />
                : <XCircle size={24} className="text-red-600" />}
            </div>
            <div>
              <h2 className={`text-base font-bold ${result.valid ? "text-green-800" : "text-red-800"}`}>
                {result.valid ? "哈希链完整性验证通过" : "哈希链已断裂"}
              </h2>
              <p className={`text-sm ${result.valid ? "text-green-600" : "text-red-600"}`}>
                {result.valid ? "全部通过" : `断裂于第 ${result.brokenAt} 条`}
              </p>
            </div>
          </div>

        </>
      )}

      {!loading && !error && !result && (
        <div className="rounded-lg border border-gray-200 bg-white py-16 text-center shadow-sm">
          <ScrollText size={40} className="mx-auto text-gray-300" />
          <p className="mt-3 text-sm text-gray-500">点击「重新验证」开始审计</p>
        </div>
      )}
    </div>
  );
}
