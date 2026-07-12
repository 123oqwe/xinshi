"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, AlertTriangle, Link2, FileText, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { apiFetch } from "@/lib/store";

interface DecisionDetail {
  id: string;
  orgId: string;
  assistant: {
    id: string;
    name: string;
    creditScore: number;
    status: string;
  };
  decisionType: string;
  inputData: Record<string, unknown>;
  reasoningSummary: string;
  outputResult: Record<string, unknown>;
  hash: string;
  prevHash: string;
  timestamp: string;
  createdAt: string;
  status: string;
  outcome: string | null;
  outcomeNote: string | null;
  outcomeAmount: number | null;
  outcomeAt: string | null;
  verifications: Array<{
    id: string;
    decisionId: string;
    ruleId: string;
    result: string;
    detail: string;
    createdAt: string;
    rule: {
      name: string;
      type: string;
    };
  }>;
  creditEvents: Array<{
    id: string;
    delta: number;
    reason: string;
    source: string;
    createdAt: string;
  }>;
}

function resultBadge(result: string) {
  switch (result) {
    case "pass":
      return <span className="inline-flex items-center gap-1 rounded-md bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700"><CheckCircle2 size={12} /> 通过</span>;
    case "warning":
      return <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700"><AlertCircle size={12} /> 警告</span>;
    case "violation":
      return <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700"><XCircle size={12} /> 违规</span>;
    default:
      return <span className="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">未知</span>;
  }
}

function formatJson(val: unknown) {
  if (typeof val === "string") {
    try {
      return JSON.stringify(JSON.parse(val), null, 2);
    } catch {
      return val;
    }
  }
  return JSON.stringify(val, null, 2);
}

export default function DecisionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<DecisionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDetail() {
      try {
        const res = await apiFetch(`/api/decisions/${id}`);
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

  if (loading) return <div className="p-8 text-gray-400">加载中...</div>;

  if (error) {
    return (
      <div className="p-8">
        <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle size={16} />
          {error}
        </div>
        <Link href="/decisions" className="mt-4 inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700">
          <ArrowLeft size={14} />
          返回决策列表
        </Link>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="p-6 lg:p-8">
      <Link href="/decisions" className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft size={14} />
        返回决策列表
      </Link>

      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
          <FileText size={20} className="text-blue-600" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-800">{data.decisionType}</h1>
          <p className="text-sm text-gray-500">
            {data.assistant.name || data.assistant.id.slice(0, 8)} · {new Date(data.timestamp).toLocaleString("zh-CN")}
          </p>
        </div>
      </div>

      {/* Hash chain info */}
      <div className="mb-6 rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Link2 size={16} className="text-blue-500" />
          <h2 className="text-sm font-semibold text-slate-700">哈希链信息</h2>
        </div>
        <div className="mt-4 flex items-center gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-400">前一条哈希 (prevHash)</p>
            <p className="mt-1 truncate font-mono text-xs text-slate-500">{data.prevHash}</p>
          </div>
          <div className="text-gray-300">→</div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-400">当前哈希 (hash)</p>
            <p className="mt-1 truncate font-mono text-xs text-slate-500">{data.hash}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left column: data */}
        <div className="space-y-6">
          {/* Input data */}
          <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-700">输入数据</h2>
            </div>
            <pre className="overflow-x-auto p-4 text-xs font-mono text-slate-600 max-h-64">
{formatJson(data.inputData)}
            </pre>
          </div>

          {/* Reasoning summary */}
          <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-700">推理摘要</h2>
            </div>
            <div className="p-4">
              <p className="text-sm text-slate-600">{data.reasoningSummary || "（无推理摘要）"}</p>
            </div>
          </div>

          {/* Output result */}
          <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-700">输出结果</h2>
            </div>
            <pre className="overflow-x-auto p-4 text-xs font-mono text-slate-600 max-h-64">
{formatJson(data.outputResult)}
            </pre>
          </div>
        </div>

        {/* Right column: verifications + credit */}
        <div className="space-y-6">
          {/* Verifications */}
          <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-700">验证结果 ({data.verifications.length})</h2>
            </div>
            <div className="p-5">
              {data.verifications.length === 0 ? (
                <p className="py-4 text-center text-sm text-gray-400">暂无验证记录</p>
              ) : (
                <div className="space-y-3">
                  {data.verifications.map((v) => (
                    <div key={v.id} className="flex items-start gap-3 border-b border-gray-50 pb-3 last:border-0">
                      <div className="mt-0.5">{resultBadge(v.result)}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-700">{v.rule.name}</p>
                        <p className="text-xs text-gray-400 font-mono">{v.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Credit events */}
          <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-700">信用分变动</h2>
            </div>
            <div className="p-5">
              {data.creditEvents.length === 0 ? (
                <p className="py-4 text-center text-sm text-gray-400">暂无信用分变动</p>
              ) : (
                <div className="space-y-3">
                  {data.creditEvents.map((ev, index) => (
                    <div key={ev.id ?? index} className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-slate-700">{ev.reason}</p>
                      </div>
                      <span className={`text-lg font-bold ${ev.delta > 0 ? "text-green-600" : ev.delta < 0 ? "text-red-600" : "text-gray-400"}`}>
                        {ev.delta > 0 ? "+" : ""}{ev.delta}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
