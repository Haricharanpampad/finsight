"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { compactInr, inr } from "@/lib/format";

const VIEWS = [
  { id: "bar", label: "Bar & Profit" },
  { id: "trend", label: "Trends" },
  { id: "performance", label: "Performance" },
];

/**
 * Multi-view monthly financial chart:
 * - Bar & Profit: Revenue vs expenses bars with profit line
 * - Trends: Smooth area trends for revenue, expenses, and profit
 * - Performance: Net profit bars + profit margin % line
 */
export default function RevenueChart({ trend, defaultView = "bar" }) {
  const [view, setView] = useState(defaultView);

  const data = trend.map((t) => {
    const margin = t.revenue > 0 ? Number(((t.profit / t.revenue) * 100).toFixed(1)) : 0;
    return {
      ...t,
      name: t.partial ? `${t.label}*` : t.label,
      margin,
    };
  });

  if (!data.length) return <p className="text-sm text-slate-500">No monthly data recorded yet.</p>;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-end gap-1.5">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => setView(v.id)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              view === v.id
                ? "bg-brand-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {view === "bar" ? (
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <YAxis tickFormatter={compactInr} tick={{ fontSize: 12 }} stroke="#94a3b8" width={56} />
              <Tooltip formatter={(v) => inr(v)} />
              <Legend />
              <Bar dataKey="revenue" name="Revenue" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expenses" name="Expenses" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Line dataKey="profit" name="Profit" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
            </ComposedChart>
          ) : view === "trend" ? (
            <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="expFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="profFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <YAxis tickFormatter={compactInr} tick={{ fontSize: 12 }} stroke="#94a3b8" width={56} />
              <Tooltip formatter={(v) => inr(v)} />
              <Legend />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#4f46e5" strokeWidth={2} fill="url(#revFill)" />
              <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#f59e0b" strokeWidth={2} fill="url(#expFill)" />
              <Area type="monotone" dataKey="profit" name="Profit" stroke="#10b981" strokeWidth={2.5} fill="url(#profFill)" />
            </AreaChart>
          ) : (
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <YAxis yAxisId="left" tickFormatter={compactInr} tick={{ fontSize: 12 }} stroke="#94a3b8" width={56} />
              <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 12 }} stroke="#94a3b8" width={46} />
              <ReferenceLine yAxisId="left" y={0} stroke="#cbd5e1" />
              <Tooltip
                formatter={(val, name) => (name === "Profit Margin" ? [`${val}%`, name] : [inr(val), name])}
              />
              <Legend />
              <Bar yAxisId="left" dataKey="profit" name="Net Profit" radius={[4, 4, 0, 0]}>
                {data.map((d) => (
                  <Cell key={d.name} fill={d.profit >= 0 ? "#10b981" : "#f43f5e"} />
                ))}
              </Bar>
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="margin"
                name="Profit Margin"
                stroke="#6366f1"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: "#6366f1" }}
              />
            </ComposedChart>
          )}
        </ResponsiveContainer>
      </div>
      {data.some((d) => d.partial) && <p className="mt-2 text-xs text-slate-500">* Current month so far (not a full month yet).</p>}
    </div>
  );
}
