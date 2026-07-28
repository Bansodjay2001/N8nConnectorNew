import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export type LeadRow = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  whatsapp_phone: string | null;
  source: string | null;
  status: string;
  intent: string | null;
  challenge: string | null;
  goal: string | null;
  notes: string | null;
  last_message: string | null;
  last_message_at: string | null;
  age: number | null;
  gender: string | null;
  profession: string | null;
  city: string | null;
  current_weight: number | null;
  target_weight: number | null;
  lifestyle: string | null;
  created_at: string;
  updated_at: string;
};

const SELECT_COLS =
  "id, name, phone, email, whatsapp_phone, source, status, intent, challenge, goal, notes, last_message, last_message_at, age, gender, profession, city, current_weight, target_weight, lifestyle, created_at, updated_at";

export const listLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("leads")
      .select(SELECT_COLS)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return (data ?? []) as LeadRow[];
  });

const UpdateSchema = z.object({
  id: z.string().uuid(),
  patch: z.object({
    name: z.string().max(200).nullable().optional(),
    email: z.string().email().max(200).nullable().optional(),
    phone: z.string().max(50).nullable().optional(),
    status: z.string().max(50).optional(),
    intent: z.string().max(500).nullable().optional(),
    goal: z.string().max(2000).nullable().optional(),
    challenge: z.string().max(2000).nullable().optional(),
    notes: z.string().max(4000).nullable().optional(),
    age: z.number().int().min(0).max(120).nullable().optional(),
    gender: z.string().max(50).nullable().optional(),
    profession: z.string().max(200).nullable().optional(),
    city: z.string().max(200).nullable().optional(),
    current_weight: z.number().nullable().optional(),
    target_weight: z.number().nullable().optional(),
    lifestyle: z.string().max(1000).nullable().optional(),
  }),
});

export const updateLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => UpdateSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase
      .from("leads")
      .update(data.patch)
      .eq("id", data.id)
      .select(SELECT_COLS)
      .single();
    if (error) throw new Error(error.message);
    return updated as LeadRow;
  });

const DeleteSchema = z.object({ id: z.string().uuid() });

export const deleteLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => DeleteSchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: clientRows } = await supabaseAdmin.from("clients").select("id").eq("lead_id", data.id);
    const clientIds = (clientRows ?? []).map((c: { id: string }) => c.id);
    if (clientIds.length) {
      await supabaseAdmin.from("weekly_checkins").delete().in("client_id", clientIds);
    }
    await supabaseAdmin.from("clients").delete().eq("lead_id", data.id);
    await supabaseAdmin.from("discovery_calls").delete().eq("lead_id", data.id);
    const { error } = await supabaseAdmin.from("leads").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteAllLeads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const NIL = "00000000-0000-0000-0000-000000000000";
    await supabaseAdmin.from("weekly_checkins").delete().neq("id", NIL);
    await supabaseAdmin.from("clients").delete().neq("id", NIL);
    await supabaseAdmin.from("discovery_calls").delete().neq("id", NIL);
    const { error } = await supabaseAdmin.from("leads").delete().neq("id", NIL);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
