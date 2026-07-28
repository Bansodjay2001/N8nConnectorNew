import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export type DiscoveryCall = {
  id: string;
  lead_id: string | null;
  name: string | null;
  phone: string | null;
  email: string | null;
  scheduled_at: string | null;
  duration_min: number | null;
  status: string;
  meeting_url: string | null;
  notes: string | null;
  outcome: string | null;
  source: string | null;
  created_at: string;
  updated_at: string;
};

export type Client = {
  id: string;
  lead_id: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  program: string | null;
  start_date: string | null;
  end_date: string | null;
  goal: string | null;
  current_weight: number | null;
  target_weight: number | null;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type CheckIn = {
  id: string;
  client_id: string;
  week_number: number | null;
  submitted_at: string | null;
  weight: number | null;
  mood: number | null;
  energy: number | null;
  adherence_score: number | null;
  wins: string | null;
  challenges: string | null;
  coach_reply: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

export const listDiscoveryCalls = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("discovery_calls")
      .select("*")
      .order("scheduled_at", { ascending: true, nullsFirst: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return (data ?? []) as DiscoveryCall[];
  });

const UpdateCallSchema = z.object({
  id: z.string().uuid(),
  patch: z.object({
    status: z.string().max(50).optional(),
    scheduled_at: z.string().nullable().optional(),
    duration_min: z.number().int().nullable().optional(),
    meeting_url: z.string().max(500).nullable().optional(),
    notes: z.string().max(4000).nullable().optional(),
    outcome: z.string().max(2000).nullable().optional(),
  }),
});

export const updateDiscoveryCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => UpdateCallSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("discovery_calls")
      .update(data.patch)
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as DiscoveryCall;
  });

export const listClients = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("clients")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return (data ?? []) as Client[];
  });

const UpdateClientSchema = z.object({
  id: z.string().uuid(),
  patch: z.object({
    name: z.string().max(200).optional(),
    email: z.string().email().max(200).nullable().optional(),
    phone: z.string().max(50).nullable().optional(),
    program: z.string().max(200).nullable().optional(),
    start_date: z.string().nullable().optional(),
    end_date: z.string().nullable().optional(),
    goal: z.string().max(2000).nullable().optional(),
    current_weight: z.number().nullable().optional(),
    target_weight: z.number().nullable().optional(),
    status: z.string().max(50).optional(),
    notes: z.string().max(4000).nullable().optional(),
  }),
});

export const updateClient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => UpdateClientSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("clients")
      .update(data.patch)
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as Client;
  });

export const listCheckIns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("weekly_checkins")
      .select("*")
      .order("submitted_at", { ascending: false, nullsFirst: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return (data ?? []) as CheckIn[];
  });

const ReplySchema = z.object({
  id: z.string().uuid(),
  coach_reply: z.string().max(4000),
});

export const replyCheckIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ReplySchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("weekly_checkins")
      .update({ coach_reply: data.coach_reply, status: "reviewed" })
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as CheckIn;
  });

export type DashboardStats = {
  newLeads7d: number;
  totalLeads: number;
  discoveryToday: number;
  activeClients: number;
  pendingCheckins: number;
  conversionRate: number;
  funnel: { stage: string; count: number }[];
  leadsBySource: { source: string; count: number }[];
  leadsPerDay: { date: string; count: number }[];
};

export const getDashboardStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supa = context.supabase;
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString();

    const [leadsRes, discRes, cliRes, chkRes] = await Promise.all([
      supa.from("leads").select("id, status, source, created_at").limit(2000),
      supa.from("discovery_calls").select("id, status, scheduled_at").gte("scheduled_at", startOfDay).lt("scheduled_at", endOfDay),
      supa.from("clients").select("id, status").eq("status", "active"),
      supa.from("weekly_checkins").select("id, status").eq("status", "submitted"),
    ]);

    if (leadsRes.error) throw new Error(leadsRes.error.message);

    const leads = leadsRes.data ?? [];
    const newLeads7d = leads.filter((l: { created_at: string }) => l.created_at >= sevenDaysAgo).length;
    const converted = leads.filter((l: { status: string }) => l.status === "converted").length;
    const conversionRate = leads.length ? Math.round((converted / leads.length) * 100) : 0;

    const stages = ["new", "contacted", "qualified", "discovery_scheduled", "discovery_completed", "converted"] as const;
    const funnel = stages.map((s) => ({
      stage: s,
      count: leads.filter((l: { status: string }) => l.status === s).length,
    }));

    const sourceMap: Record<string, number> = {};
    for (const l of leads as { source: string | null }[]) {
      const s = l.source ?? "unknown";
      sourceMap[s] = (sourceMap[s] ?? 0) + 1;
    }
    const leadsBySource = Object.entries(sourceMap).map(([source, count]) => ({ source, count }));

    // Leads per day (last 14 days)
    const days: { date: string; count: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 3600 * 1000);
      const key = d.toISOString().slice(0, 10);
      days.push({ date: key, count: 0 });
    }
    for (const l of leads as { created_at: string }[]) {
      const key = l.created_at.slice(0, 10);
      const bucket = days.find((x) => x.date === key);
      if (bucket) bucket.count += 1;
    }

    return {
      newLeads7d,
      totalLeads: leads.length,
      discoveryToday: discRes.data?.length ?? 0,
      activeClients: cliRes.data?.length ?? 0,
      pendingCheckins: chkRes.data?.length ?? 0,
      conversionRate,
      funnel,
      leadsBySource,
      leadsPerDay: days,
    } satisfies DashboardStats;
  });
