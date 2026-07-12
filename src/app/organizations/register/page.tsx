"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Copy, Check, ArrowLeft, Building2, Eye, EyeOff } from "lucide-react";
import { setOrgId, setApiKey } from "@/lib/store";

interface RegisterResponse {
  id: string;
  apiKey: string;
  name: string;
}

export default function RegisterOrgPage() {
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RegisterResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, industry, contactEmail }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `注册失败 (${res.status})`);
      }
      const data = await res.json();
      setResult(data);
      setOrgId(data.id);
      setApiKey(data.apiKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : "未知错误");
    } finally {
      setLoading(false);
    }
  }

  function copyApiKey() {
    if (result) {
      navigator.clipboard.writeText(result.apiKey).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (result) {
    return (
      <div className="p-6 lg:p-8">
        <div className="mx-auto max-w-2xl">
          <div className="rounded-lg border border-green-200 bg-white p-8 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100">
                <Check size={20} className="text-green-600" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-800">组织注册成功</h1>
                <p className="text-sm text-gray-500">组织「{result.name}」已创建</p>
              </div>
            </div>

            <div className="mt-6 rounded-md border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-amber-600" />
                <p className="text-sm font-medium text-amber-800">API Key 只显示一次，请立即保存</p>
              </div>
            </div>

            <div className="mt-4">
              <label className="text-xs font-medium text-gray-500">组织 ID</label>
              <div className="mt-1 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-sm text-slate-700">
                {result.id}
              </div>
            </div>

            <div className="mt-4">
              <label className="text-xs font-medium text-gray-500">API Key</label>
              <div className="mt-1 flex items-center gap-2">
                <div className="flex-1 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-sm text-slate-700 break-all">
                  {showApiKey ? result.apiKey : "••••••••••••••••••••••••••••••••"}
                </div>
                <button
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="flex-shrink-0 rounded-md border border-gray-300 px-3 py-2 text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
                <button
                  onClick={copyApiKey}
                  className="flex-shrink-0 rounded-md border border-gray-300 px-3 py-2 text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
                </button>
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <Link
                href="/"
                className="flex-1 rounded-md bg-blue-600 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-blue-700 transition-colors"
              >
                进入仪表盘
              </Link>
              <Link
                href="/assistants"
                className="flex-1 rounded-md border border-gray-300 px-4 py-2.5 text-center text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                注册 AI 助手
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
          <ArrowLeft size={14} />
          返回仪表盘
        </Link>

        <div className="rounded-lg border border-gray-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
              <Building2 size={20} className="text-blue-600" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-800">注册组织</h1>
              <p className="text-sm text-gray-500">创建组织以获取 API Key 并开始使用信石</p>
            </div>
          </div>

          {error && (
            <div className="mt-5 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertTriangle size={16} />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700">组织名称</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="如：智算科技"
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">行业</label>
              <select
                required
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">请选择行业</option>
                <option value="金融">金融</option>
                <option value="电商">电商</option>
                <option value="医疗">医疗</option>
                <option value="教育">教育</option>
                <option value="制造">制造</option>
                <option value="物流">物流</option>
                <option value="科技">科技</option>
                <option value="其他">其他</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">联系人邮箱</label>
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="contact@example.com"
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
            >
              {loading ? "注册中..." : "注册组织"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
