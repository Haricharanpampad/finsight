"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { compactInr, inr } from "@/lib/format";

const VIEWS = [
  { id: "bar", label: "Bar" },
  { id: "donut", label: "Donut" },
  { id: "radar", label: "Radar" },
];

const PALETTE = ["#6366f1", "#10b981", "#f59e0b", "#0ea5e9", "#ec4899", "#8b5cf6", "#14b8a6", "#f97316"];

/**
 * Multi-view category breakdown chart for expenses or revenue:
 * - Bar: Horizontal bars (amber when rising >=10% for expenses)
 * - Donut: Proportional ring chart with share %
 * - Radar: Category balance spider chart (with previous period overlay when available)
 */
export default function ExpenseChart({ categories, growth = [], kind = "expense", defaultView = "bar" }) {
  const [view, setView] = useState(defaultView);
  const isRevenue = kind === "revenue";

  const rising = new Map(
    growth.filter((g) => g.change_pct !== null && g.change_pct >= 10 && g.change > 0).map((g) => [g.category, g.change_pct])
  );
  const prevMap = new Map(growth.map((g) => [g.category, g.previous || 0]));
  const total = categories.reduce((sum, c) => sum + c.amount, 0);

  const data = categories.map((c, idx) => ({
    ...c,
    previous: prevMap.get(c.category) ?? 0,
    share: total > 0 ? Number(((c.amount / total) * 100).toFixed(1)) : 0,
    rising: !isRevenue && rising.has(c.category),
    growthPct: rising.get(c.category),
    color: !isRevenue && rising.has(c.category) ? "#f59e0b" : PALETTE[idx % PALETTE.length],
  }));

  if (!data.length) {
    return <p className="text-sm text-slate-500">No {isRevenue ? "revenue" : "expenses"} recorded yet.</p>;
  }

  const hasPrevious = !isRevenue && data.some((d) => d.previous > 0);
  const metricLabel = isRevenue ? "Earned" : "Spent";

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

      {view === "bar" && (
        <div style={{ height: Math.max(190, data.length * 44) }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
              <XAxis type="number" tickFormatter={compactInr} tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <YAxis type="category" dataKey="category" width={110} tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <Tooltip
                formatter={(v, _n, item) => [
                  inr(v) + (item.payload.rising ? ` (up ${item.payload.growthPct}%)` : ` (${item.payload.share}%)`),
                  metricLabel,
                ]}
                cursor={{ fill: "#f1f5f9" }}
              />
              <Bar dataKey="amount" radius={[0, 4, 4, 0]}>
                {data.map((d) => (
                  <Cell key={d.category} fill={d.rising ? "#f59e0b" : isRevenue ? "#10b981" : "#6366f1"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {view === "donut" && (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="amount"
                nameKey="category"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={90}
                paddingAngle={3}
              >
                {data.map((d) => (
                  <Cell key={d.category} fill={d.color} />
                ))}
              </Pie>
              <Tooltip formatter={(v, _n, item) => [`${inr(v)} (${item.payload.share}%)`, item.payload.category]} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}

      {view === "radar" && (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={data}>
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis dataKey="category" tick={{ fontSize: 11, fill: "#475569" }} />
              <PolarRadiusAxis tickFormatter={compactInr} tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <Tooltip formatter={(v) => inr(v)} />
              {hasPrevious && (
                <Radar
                  name="Previous Period"
                  dataKey="previous"
                  stroke="#94a3b8"
                  fill="#94a3b8"
                  fillOpacity={0.18}
                />
              )}
              <Radar
                name={isRevenue ? "Revenue" : "Current Period"}
                dataKey="amount"
                stroke={isRevenue ? "#10b981" : "#6366f1"}
                fill={isRevenue ? "#10b981" : "#6366f1"}
                fillOpacity={0.35}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      )}

      {view === "bar" && data.some((d) => d.rising) && (
        <p className="mt-2 text-xs text-slate-500">
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" /> Amber = rising 10%+ compared with the same days last month.
        </p>
      )}
    </div>
  );
}
