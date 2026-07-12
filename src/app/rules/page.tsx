"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, AlertTriangle, Plus, Trash2, Power } from "lucide-react";
import { getOrgId, apiFetch } from "@/lib/store";

type RuleType = "threshold" | "whitelist" | "blacklist" | "required_field";

interface Rule {
  id: string;
  orgId: string;
  name: string;
  type: RuleType;
  config: Record<string, any>;
  enabled: boolean;
  createdAt: string;
}

const ruleTypeLabels: Record<RuleType, string> = {
  threshold: "阈值检查",
  whitelist: "白名单",
  blacklist: "黑名单",
  required_field: "必填字段",
};

const operators = [">", "<", ">=", "<=", "==", "!="];

export default function RulesPage() {
  const [orgId, setOrgIdState] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Form state
  const [fName, setFName] = useState("");
  const [fType, setFType] = useState<RuleType>("threshold");
  const [fField, setFField] = useState("");
  const [fOperator, setFOperator] = useState(">");
  const [fValue, setFValue] = useState("");
  const [fList, setFList] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    const id = getOrgId();
    setOrgIdState(id);
    if (id) fetchRules(id);
    else setLoading(false);
  }, []);

  async function fetchRules(id: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/rules?org_id=${id}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `请求失败 (${res.status})`);
      }
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.rules || [];
      setRules(list);
      if (list.length > 0 && !selectedId) setSelectedId(list[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "未知错误");
    } finally {
      setLoading(false);
    }
  }

  function buildConfig(): Record<string, any> {
    switch (fType) {
      case "threshold":
        return { field: fField, operator: fOperator, value: Number(fValue) };
      case "whitelist":
      case "blacklist":
        return { field: fField, list: fList.split(",").map((s) => s.trim()).filter(Boolean) };
      case "required_field":
        return { field: fField };
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await apiFetch("/api/rules", {
        method: "POST",
        body: JSON.stringify({
          org_id: orgId,
          name: fName,
          type: fType,
          config: buildConfig(),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `创建失败 (${res.status})`);
      }
      setFName("");
      setFField("");
      setFValue("");
      setFList("");
      if (orgId) fetchRules(orgId);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "未知错误");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleRule(id: string, enabled: boolean) {
    try {
      const res = await apiFetch(`/api/rules/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: !enabled }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `操作失败 (${res.status})`);
      }
      setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !enabled } : r)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "未知错误");
    }
  }

  async function deleteRule(id: string) {
    if (!confirm("确定删除此规则？")) return;
    try {
      const res = await apiFetch(`/api/rules/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `删除失败 (${res.status})`);
      }
      setRules((prev) => prev.filter((r) => r.id !== id));
      if (selectedId === id) setSelectedId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "未知错误");
    }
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

  const selectedRule = rules.find((r) => r.id === selectedId);

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">规则管理</h1>
        <p className="mt-1 text-sm text-gray-500">配置决策验证规则，自动检测违规行为</p>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle size={16} />
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Rule list */}
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-3.5">
            <ShieldCheck size={16} className="text-gray-400" />
            <h2 className="text-sm font-semibold text-slate-700">规则列表 ({rules.length})</h2>
          </div>
          <div className="max-h-[600px] overflow-y-auto">
            {loading && <div className="py-10 text-center text-sm text-gray-400">加载中...</div>}
            {!loading && rules.length === 0 && (
              <div className="py-12 text-center">
                <ShieldCheck size={32} className="mx-auto text-gray-300" />
                <p className="mt-2 text-sm text-gray-500">暂无规则</p>
                <p className="text-xs text-gray-400">在右侧创建第一条规则</p>
              </div>
            )}
            {!loading && rules.map((rule) => {
              const cfg = rule.config;
              let configPreview = "";
              if (rule.type === "threshold") configPreview = `${cfg.field} ${cfg.operator} ${cfg.value}`;
              else if (rule.type === "whitelist" || rule.type === "blacklist") configPreview = `${cfg.field} in [${(cfg.list || []).join(", ")}]`;
              else configPreview = `${cfg.field} required`;
              return (
                <div
                  key={rule.id}
                  onClick={() => setSelectedId(rule.id)}
                  className={`cursor-pointer border-b border-gray-50 px-5 py-3 transition-colors ${
                    selectedId === rule.id ? "bg-blue-50" : "hover:bg-gray-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-700">{rule.name}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                          {ruleTypeLabels[rule.type]}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-gray-400 font-mono">{configPreview}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleRule(rule.id, rule.enabled); }}
                        className={`rounded p-1 transition-colors ${rule.enabled ? "text-green-500 hover:bg-green-50" : "text-gray-300 hover:bg-gray-100"}`}
                        title={rule.enabled ? "点击禁用" : "点击启用"}
                      >
                        <Power size={15} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteRule(rule.id); }}
                        className="rounded p-1 text-gray-300 hover:bg-red-50 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Create form */}
        <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <Plus size={16} className="text-blue-500" />
            <h2 className="text-sm font-semibold text-slate-700">创建规则</h2>
          </div>

          {formError && (
            <div className="mb-4 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertTriangle size={14} />
              {formError}
            </div>
          )}

          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700">规则名称</label>
              <input
                type="text"
                required
                value={fName}
                onChange={(e) => setFName(e.target.value)}
                placeholder="如：采购金额阈值检查"
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700">规则类型</label>
              <select
                value={fType}
                onChange={(e) => setFType(e.target.value as RuleType)}
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="threshold">阈值检查 — 字段值超过阈值则违规</option>
                <option value="whitelist">白名单 — 字段值不在列表中则违规</option>
                <option value="blacklist">黑名单 — 字段值在列表中则违规</option>
                <option value="required_field">必填字段 — 字段缺失则违规</option>
              </select>
            </div>

            {/* Dynamic config fields */}
            <div className="rounded-md border border-gray-100 bg-gray-50 p-4">
              <p className="mb-3 text-xs font-medium text-gray-500">配置参数</p>

              <div className="space-y-3">
                <div>
                  <label className="text-xs text-gray-500">字段路径 (支持点号嵌套，如 output.amount)</label>
                  <input
                    type="text"
                    required
                    value={fField}
                    onChange={(e) => setFField(e.target.value)}
                    placeholder="如：output.amount"
                    className="mt-1 w-full rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                {fType === "threshold" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-gray-500">比较操作符</label>
                      <select
                        value={fOperator}
                        onChange={(e) => setFOperator(e.target.value)}
                        className="mt-1 w-full rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      >
                        {operators.map((op) => (
                          <option key={op} value={op}>{op}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-gray-500">阈值</label>
                      <input
                        type="number"
                        required
                        value={fValue}
                        onChange={(e) => setFValue(e.target.value)}
                        placeholder="如：10000"
                        className="mt-1 w-full rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                )}

                {(fType === "whitelist" || fType === "blacklist") && (
                  <div>
                    <label className="text-xs text-gray-500">
                      {fType === "whitelist" ? "白名单值列表" : "黑名单值列表"} (逗号分隔)
                    </label>
                    <input
                      type="text"
                      required
                      value={fList}
                      onChange={(e) => setFList(e.target.value)}
                      placeholder="如：供应商A, 供应商B, 供应商C"
                      className="mt-1 w-full rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                )}

                {fType === "required_field" && (
                  <p className="text-xs text-gray-400">仅需指定字段路径，字段缺失即触发违规。</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
            >
              {submitting ? "创建中..." : "创建规则"}
            </button>
          </form>

          {selectedRule && (
            <div className="mt-5 border-t border-gray-100 pt-4">
              <p className="text-xs font-medium text-gray-500">当前规则详情</p>
              <pre className="mt-2 overflow-x-auto rounded-md bg-slate-50 p-3 text-xs font-mono text-slate-600">
{JSON.stringify({ name: selectedRule.name, type: selectedRule.type, config: selectedRule.config, enabled: selectedRule.enabled }, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
