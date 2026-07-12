"use client";

import { useEffect, useState } from "react";
import { ScrollText, AlertTriangle, CheckCircle2, XCircle, Download, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { getOrgId, apiFetch } from "@/lib/store";

interface AuditReport {
  organization: { id: string; name: string };
  generatedAt: string;
  chainIntegrity: { valid: boolean; totalDecisions: number; brokenAt: number | null };
  summary: {
    totalDecisions: number;
    confirmedDecisions: number;
    successCount: number;
    failureCount: number;
    pendingOutcomeCount: number;
    totalLossAmount: number;
  };
  assistants: Array<{
    id: string; name: string; modelVersion: string;
    creditScore: number; status: string;
    totalDecisions: number; successCount: number; failureCount: number;
    totalOutcomeAmount: number;
  }>;
  timeline: Array<{
    id: string; timestamp: string; assistantName: string;
    decisionType: string; reasoningSummary: string;
    status: string; outcome: string | null; outcomeNote: string | null;
    outcomeAmount: number | null; outcomeAt: string | null;
    verifications: Array<{ ruleName: string; result: string; detail: string }>;
    creditEvents: Array<{ delta: number; reason: string; source: string }>;
    hash: string;
  }>;
}

function outcomeBadge(outcome: string | null) {
  if (!outcome) return <span className="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">待反馈</span>;
  if (outcome === "success") return <span className="inline-flex items-center rounded-md bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">成功</span>;
  if (outcome === "failure") return <span className="inline-flex items-center rounded-md bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">失败</span>;
  return <span className="inline-flex items-center rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">部分</span>;
}

function verifBadge(result: string) {
  if (result === "pass") return <span className="text-xs text-green-600">通过</span>;
  if (result === "violation") return <span className="text-xs text-red-600">违规</span>;
  return <span className="text-xs text-amber-600">警告</span>;
}

export default function AuditPage() {
  const [orgId, setOrgIdState] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittingOutcome, setSubmittingOutcome] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    const id = getOrgId();
    setOrgIdState(id);
    if (id) fetchReport(id);
  }, []);

  async function fetchReport(id: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/audit/report`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `请求失败 (${res.status})`);
      }
      setReport(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "未知错误");
    } finally {
      setLoading(false);
    }
  }

  async function submitOutcome(decisionId: string, outcome: string) {
    setSubmittingOutcome(decisionId);
    try {
      const note = outcome === "success" ? "决策成功，达到预期效果" : outcome === "failure" ? "决策失败，造成损失" : "结果混合";
      const res = await apiFetch(`/api/decisions/${decisionId}/outcome`, {
        method: "POST",
        body: JSON.stringify({ outcome, note }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "提交失败");
      }
      // Refresh report
      if (orgId) fetchReport(orgId);
    } catch (err) {
      alert(err instanceof Error ? err.message : "未知错误");
    } finally {
      setSubmittingOutcome(null);
    }
  }

  function exportReport() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `xinshi-audit-${Date.now()}.json`;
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
          <h1 className="text-xl font-bold text-slate-800">审计报告</h1>
          <p className="mt-1 text-sm text-gray-500">决策时间线、结果反馈与信用分追溯</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => orgId && fetchReport(orgId)}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            刷新
          </button>
          <button
            onClick={exportReport}
            disabled={!report || loading}
            className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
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

      {loading && <div className="py-20 text-center text-gray-400">生成审计报告中...</div>}

      {!loading && !error && report && (
        <div className="space-y-6">
          {/* Chain integrity */}
          <div className={`flex items-center gap-3 rounded-lg border p-4 ${
            report.chainIntegrity.valid ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"
          }`}>
            <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${
              report.chainIntegrity.valid ? "bg-green-100" : "bg-red-100"
            }`}>
              {report.chainIntegrity.valid
                ? <CheckCircle2 size={20} className="text-green-600" />
                : <XCircle size={20} className="text-red-600" />}
            </div>
            <div>
              <h2 className={`text-sm font-bold ${report.chainIntegrity.valid ? "text-green-800" : "text-red-800"}`}>
                哈希链完整性: {report.chainIntegrity.valid ? "通过" : "断裂"}
              </h2>
              <p className={`text-xs ${report.chainIntegrity.valid ? "text-green-600" : "text-red-600"}`}>
                {report.chainIntegrity.valid
                  ? `${report.chainIntegrity.totalDecisions} 条决策记录全部验证通过`
                  : `断裂于第 ${report.chainIntegrity.brokenAt} 条记录`}
              </p>
            </div>
          </div>

          {/* Summary stats */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <div className="rounded-lg border border-gray-200 bg-white p-4">
              <p className="text-xs text-gray-400">决策总数</p>
              <p className="mt-1 text-2xl font-bold text-slate-800">{report.summary.totalDecisions}</p>
            </div>
            <div className="rounded-lg border border-gray-200 bg-white p-4">
              <p className="text-xs text-gray-400">成功</p>
              <p className="mt-1 text-2xl font-bold text-green-600">{report.summary.successCount}</p>
            </div>
            <div className="rounded-lg border border-gray-200 bg-white p-4">
              <p className="text-xs text-gray-400">失败</p>
              <p className="mt-1 text-2xl font-bold text-red-600">{report.summary.failureCount}</p>
            </div>
            <div className="rounded-lg border border-gray-200 bg-white p-4">
              <p className="text-xs text-gray-400">待反馈</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">{report.summary.pendingOutcomeCount}</p>
            </div>
            <div className="rounded-lg border border-gray-200 bg-white p-4">
              <p className="text-xs text-gray-400">总损失</p>
              <p className="mt-1 text-2xl font-bold text-red-600">¥{report.summary.totalLossAmount.toLocaleString()}</p>
            </div>
          </div>

          {/* Assistant summary */}
          {report.assistants.length > 0 && (
            <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
              <div className="border-b border-gray-100 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-700">AI 助手表现总结</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-gray-100 bg-gray-50/50">
                    <tr>
                      <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">助手</th>
                      <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">信用分</th>
                      <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">决策数</th>
                      <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">成功/失败</th>
                      <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">净损益</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {report.assistants.map(a => (
                      <tr key={a.id} className="hover:bg-gray-50/50">
                        <td className="px-5 py-3">
                          <p className="font-medium text-slate-700">{a.name}</p>
                          <p className="text-xs text-gray-400">{a.modelVersion}</p>
                        </td>
                        <td className="px-5 py-3">
                          <span className={`font-bold ${a.creditScore >= 70 ? "text-green-600" : a.creditScore >= 50 ? "text-amber-600" : "text-red-600"}`}>
                            {a.creditScore}
                          </span>
                          {a.status === "suspended" && <span className="ml-1 text-xs text-red-500">已暂停</span>}
                        </td>
                        <td className="px-5 py-3 text-slate-600">{a.totalDecisions}</td>
                        <td className="px-5 py-3">
                          <span className="text-green-600">{a.successCount}</span>
                          <span className="text-gray-300"> / </span>
                          <span className="text-red-600">{a.failureCount}</span>
                        </td>
                        <td className="px-5 py-3">
                          <span className={a.totalOutcomeAmount >= 0 ? "text-green-600 font-medium" : "text-red-600 font-medium"}>
                            {a.totalOutcomeAmount >= 0 ? "+" : ""}¥{a.totalOutcomeAmount.toLocaleString()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Decision timeline */}
          <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-700">决策时间线</h2>
              <p className="mt-0.5 text-xs text-gray-400">每条决策的完整追溯：输入 → 推理 → 验证 → 结果 → 信用分变动</p>
            </div>
            <div className="divide-y divide-gray-50">
              {report.timeline.map((d, i) => (
                <div key={d.id} className="px-5 py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      {/* Header line */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono text-gray-400">#{i + 1}</span>
                        <span className="text-sm font-medium text-slate-700">{d.decisionType}</span>
                        <span className="text-xs text-gray-400">{d.assistantName}</span>
                        <span className="text-xs text-gray-400">{new Date(d.timestamp).toLocaleString("zh-CN")}</span>
                        {outcomeBadge(d.outcome)}
                      </div>

                      {/* Reasoning */}
                      <p className="mt-2 text-sm text-gray-600">{d.reasoningSummary}</p>

                      {/* Verifications */}
                      {d.verifications.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-3">
                          {d.verifications.map((v, vi) => (
                            <div key={vi} className="flex items-center gap-1 text-xs">
                              <span className="text-gray-400">{v.ruleName}:</span>
                              {verifBadge(v.result)}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Outcome note */}
                      {d.outcomeNote && (
                        <div className="mt-2 rounded-md bg-gray-50 px-3 py-1.5 text-xs text-gray-600">
                          <span className="font-medium">结果反馈: </span>
                          {d.outcomeNote}
                          {d.outcomeAmount !== null && (
                            <span className={`ml-2 font-medium ${d.outcomeAmount >= 0 ? "text-green-600" : "text-red-600"}`}>
                              ({d.outcomeAmount >= 0 ? "+" : ""}¥{d.outcomeAmount.toLocaleString()})
                            </span>
                          )}
                        </div>
                      )}

                      {/* Credit events */}
                      {d.creditEvents.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {d.creditEvents.map((ce, ci) => (
                            <span key={ci} className={`text-xs ${ce.delta > 0 ? "text-green-600" : ce.delta < 0 ? "text-red-600" : "text-gray-400"}`}>
                              [{ce.source}] {ce.delta > 0 ? "+" : ""}{ce.delta}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Outcome feedback buttons */}
                    {!d.outcome && (
                      <div className="flex flex-shrink-0 flex-col gap-1">
                        <button
                          onClick={() => submitOutcome(d.id, "success")}
                          disabled={submittingOutcome === d.id}
                          className="rounded bg-green-100 px-2 py-1 text-xs font-medium text-green-700 hover:bg-green-200 disabled:opacity-50 transition-colors"
                        >
                          <TrendingUp size={12} className="mr-1 inline" />成功
                        </button>
                        <button
                          onClick={() => submitOutcome(d.id, "failure")}
                          disabled={submittingOutcome === d.id}
                          className="rounded bg-red-100 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-200 disabled:opacity-50 transition-colors"
                        >
                          <TrendingDown size={12} className="mr-1 inline" />失败
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {!loading && !error && !report && (
        <div className="rounded-lg border border-gray-200 bg-white py-16 text-center shadow-sm">
          <ScrollText size={40} className="mx-auto text-gray-300" />
          <p className="mt-3 text-sm text-gray-500">点击「刷新」生成审计报告</p>
        </div>
      )}
    </div>
  );
}
