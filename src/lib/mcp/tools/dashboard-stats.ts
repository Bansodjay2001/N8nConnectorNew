import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForCaller, unauthenticated } from "../supabase";

export default defineTool({
  name: "dashboard_stats",
  title: "Dashboard stats",
  description:
    "Compute headline coaching KPIs: total leads, new leads in the last 7 days, discovery calls scheduled today, active clients, pending check-ins, conversion rate, and pipeline funnel counts.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supa = supabaseForCaller(ctx);
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString();

    const [leadsRes, discRes, cliRes, chkRes] = await Promise.all([
      supa.from("leads").select("id, status, created_at").limit(2000),
      supa.from("discovery_calls").select("id").gte("scheduled_at", startOfDay).lt("scheduled_at", endOfDay),
      supa.from("clients").select("id").eq("status", "active"),
      supa.from("weekly_checkins").select("id").eq("status", "submitted"),
    ]);

    if (leadsRes.error) return { content: [{ type: "text", text: leadsRes.error.message }], isError: true };
    const leads = leadsRes.data ?? [];
    const newLeads7d = leads.filter((l: { created_at: string }) => l.created_at >= sevenDaysAgo).length;
    const converted = leads.filter((l: { status: string }) => l.status === "converted").length;
    const conversionRate = leads.length ? Math.round((converted / leads.length) * 100) : 0;

    const stages = ["new", "contacted", "qualified", "discovery_scheduled", "discovery_completed", "converted"];
    const funnel = stages.map((s) => ({
      stage: s,
      count: leads.filter((l: { status: string }) => l.status === s).length,
    }));

    const stats = {
      totalLeads: leads.length,
      newLeads7d,
      discoveryToday: discRes.data?.length ?? 0,
      activeClients: cliRes.data?.length ?? 0,
      pendingCheckins: chkRes.data?.length ?? 0,
      conversionRate,
      funnel,
    };
    return {
      content: [{ type: "text", text: `Leads ${stats.totalLeads} · new 7d ${stats.newLeads7d} · discovery today ${stats.discoveryToday} · active clients ${stats.activeClients} · pending check-ins ${stats.pendingCheckins} · conversion ${stats.conversionRate}%` }],
      structuredContent: stats,
    };
  },
});
