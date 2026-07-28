import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { getDashboardStats } from "@/lib/crm.functions";
import { useCrmRealtime } from "@/hooks/use-crm-realtime";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics — Transform with Aditya" },
      { name: "description", content: "How your coaching practice is trending — leads, conversion, sources, and activity." },
      { property: "og:title", content: "Analytics — Transform with Aditya" },
      { property: "og:description", content: "Data with warmth." },
    ],
  }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  useCrmRealtime("analytics-realtime");
  const { data: stats } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: () => getDashboardStats(),
  });

  const totals = [
    { label: "Total leads", value: stats?.totalLeads ?? 0 },
    { label: "New (7d)", value: stats?.newLeads7d ?? 0 },
    { label: "Active clients", value: stats?.activeClients ?? 0 },
    { label: "Conversion", value: `${stats?.conversionRate ?? 0}%` },
  ];

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader eyebrow="Insights" title="Analytics" description="How the practice is trending." />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {totals.map((t) => (
          <Card key={t.label} className="rounded-2xl border-border/60 p-4">
            <div className="text-[12px] text-muted-foreground">{t.label}</div>
            <div className="mt-1 font-display text-[28px] font-semibold text-forest">{t.value}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card className="rounded-2xl border-border/60 p-5">
          <div className="mb-3 font-display text-lg font-semibold">Leads per day (14d)</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats?.leadsPerDay ?? []}>
                <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(v: string) => v.slice(5)} fontSize={11} stroke="hsl(var(--muted-foreground))" />
                <YAxis fontSize={11} stroke="hsl(var(--muted-foreground))" allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))" }} />
                <Line type="monotone" dataKey="count" stroke="oklch(0.42 0.07 150)" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="rounded-2xl border-border/60 p-5">
          <div className="mb-3 font-display text-lg font-semibold">Leads by source</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats?.leadsBySource ?? []}>
                <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="source" fontSize={11} stroke="hsl(var(--muted-foreground))" />
                <YAxis fontSize={11} stroke="hsl(var(--muted-foreground))" allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))" }} />
                <Bar dataKey="count" fill="oklch(0.72 0.08 145)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="rounded-2xl border-border/60 p-5 xl:col-span-2">
          <div className="mb-3 font-display text-lg font-semibold">Funnel</div>
          <div className="space-y-3">
            {(stats?.funnel ?? []).map((s) => {
              const max = Math.max(1, ...(stats?.funnel.map((x) => x.count) ?? [1]));
              return (
                <div key={s.stage}>
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="capitalize text-muted-foreground">{s.stage.replace(/_/g, " ")}</span>
                    <span className="font-medium">{s.count}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-forest" style={{ width: `${(s.count / max) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
