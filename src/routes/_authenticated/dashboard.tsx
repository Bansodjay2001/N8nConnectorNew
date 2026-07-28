import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  HeartHandshake,
  MessageCircle,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getDashboardStats } from "@/lib/crm.functions";
import { listLeads } from "@/lib/leads.functions";
import { useCrmRealtime } from "@/hooks/use-crm-realtime";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Transform with Aditya" },
      { name: "description", content: "Your morning coaching dashboard: leads, discovery calls, active clients and pending weekly check-ins." },
      { property: "og:title", content: "Dashboard — Transform with Aditya" },
      { property: "og:description", content: "The calm, premium coach operating system." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  useCrmRealtime("dashboard-realtime");
  const { data: stats } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: () => getDashboardStats(),
  });
  const { data: leads = [] } = useQuery({
    queryKey: ["leads"],
    queryFn: () => listLeads(),
  });

  const recentLeads = leads.slice(0, 5);

  const kpis: Array<{
    label: string;
    value: string | number;
    icon: typeof UserPlus;
    to: string;
    search?: Record<string, string>;
  }> = [
    { label: "New Leads (7d)", value: stats?.newLeads7d ?? 0, icon: UserPlus, to: "/leads" },
    { label: "Discovery Today", value: stats?.discoveryToday ?? 0, icon: CalendarClock, to: "/discovery" },
    { label: "Active Clients", value: stats?.activeClients ?? 0, icon: HeartHandshake, to: "/clients", search: { status: "active" } },
    { label: "Pending Check-ins", value: stats?.pendingCheckins ?? 0, icon: ClipboardCheck, to: "/check-ins" },
    { label: "Total Leads", value: stats?.totalLeads ?? 0, icon: MessageCircle, to: "/leads" },
    { label: "Conversion", value: `${stats?.conversionRate ?? 0}%`, icon: TrendingUp, to: "/analytics" },
  ];

  const maxFunnel = Math.max(1, ...(stats?.funnel.map((s) => s.count) ?? [1]));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Good morning"
        title="Here's how Transform is flowing today."
        description="A calm read on your leads, calls, clients and check-ins — all in one place."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((k) => (
          <Link
            key={k.label}
            to={k.to}
            search={k.search as never}
            className="group rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
          >
            <Card className="rounded-2xl border-border/60 bg-card p-4 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-forest/30 group-hover:shadow-sm">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/60 transition-colors group-hover:bg-accent">
                <k.icon className="h-[18px] w-[18px] text-forest" strokeWidth={1.8} />
              </div>
              <div className="mt-4 font-display text-[28px] font-semibold leading-none">{k.value}</div>
              <div className="mt-1.5 text-[12.5px] font-medium text-muted-foreground">{k.label}</div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="rounded-2xl border-border/60 xl:col-span-2">
          <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
            <div>
              <div className="font-display text-lg font-semibold">Recent leads</div>
              <div className="text-xs text-muted-foreground">Latest people who reached out</div>
            </div>
            <Button asChild variant="ghost" size="sm" className="rounded-full text-forest hover:text-forest">
              <Link to="/leads">View all <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
            </Button>
          </div>
          <div className="divide-y divide-border/60">
            {recentLeads.length === 0 && (
              <div className="p-8 text-center text-sm text-muted-foreground">No leads yet — waiting on WhatsApp intake.</div>
            )}
            {recentLeads.map((l) => (
              <div key={l.id} className="flex items-center gap-4 px-5 py-4 hover:bg-muted/40">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-forest font-medium">
                  {(l.name ?? "??").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{l.name ?? "Unknown"}</div>
                  <div className="truncate text-[12px] text-muted-foreground">
                    {l.goal || l.intent || l.whatsapp_phone || "—"}
                  </div>
                </div>
                <div className="text-[12px] text-muted-foreground">
                  {(() => {
                    try { return formatDistanceToNow(new Date(l.created_at), { addSuffix: true }); }
                    catch { return "—"; }
                  })()}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="rounded-2xl border-border/60 p-5">
          <div className="font-display text-lg font-semibold">Lead funnel</div>
          <div className="mt-4 space-y-3">
            {(stats?.funnel ?? []).map((s) => (
              <div key={s.stage}>
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="text-muted-foreground capitalize">{s.stage.replace(/_/g, " ")}</span>
                  <span className="font-medium">{s.count}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-forest"
                    style={{ width: `${(s.count / maxFunnel) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
