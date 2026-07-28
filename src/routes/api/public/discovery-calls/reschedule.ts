import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { hasConfiguredIntakeSecret, isValidIntakeRequest } from "@/lib/intake-auth";

const Schema = z.object({
  whatsapp_phone: z.string().min(5).max(50),
  scheduled_at: z.string().min(1),
  meeting_url: z.string().max(500).optional().nullable(),
  duration_min: z.coerce.number().int().min(1).max(600).optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
});

function json(b: unknown, s = 200) {
  return new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
}

export const Route = createFileRoute("/api/public/discovery-calls/reschedule")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!hasConfiguredIntakeSecret()) return json({ error: "Server not configured" }, 500);
        if (!isValidIntakeRequest(request)) return json({ error: "Unauthorized" }, 401);

        let payload: unknown;
        try { payload = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

        const parsed = Schema.safeParse(payload);
        if (!parsed.success) return json({ error: "Invalid input", details: parsed.error.flatten() }, 400);

        const d = parsed.data;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: lead, error: leadErr } = await supabaseAdmin
          .from("leads")
          .select("id, name, whatsapp_phone, phone, email, source")
          .eq("whatsapp_phone", d.whatsapp_phone)
          .maybeSingle();

        if (leadErr) return json({ error: "Database error", details: leadErr.message }, 500);
        if (!lead) return json({ error: "Lead not found" }, 404);

        const { data: existing } = await supabaseAdmin
          .from("discovery_calls")
          .select("id, notes")
          .eq("lead_id", lead.id)
          .maybeSingle();

        const callPatch = {
          scheduled_at: d.scheduled_at,
          meeting_url: d.meeting_url ?? null,
          duration_min: d.duration_min ?? 30,
          status: "scheduled",
          notes: d.notes ?? existing?.notes ?? null,
        };

        let discovery_call;
        if (existing?.id) {
          const { data, error } = await supabaseAdmin
            .from("discovery_calls")
            .update(callPatch)
            .eq("id", existing.id)
            .select("*")
            .single();
          if (error) return json({ error: "Database error", details: error.message }, 500);
          discovery_call = data;
        } else {
          const { data, error } = await supabaseAdmin
            .from("discovery_calls")
            .insert({
              lead_id: lead.id,
              name: lead.name,
              phone: lead.phone ?? lead.whatsapp_phone,
              email: lead.email,
              source: lead.source ?? "whatsapp",
              ...callPatch,
            })
            .select("*")
            .single();
          if (error) return json({ error: "Database error", details: error.message }, 500);
          discovery_call = data;
        }

        const { data: updatedLead, error: updErr } = await supabaseAdmin
          .from("leads")
          .update({ status: "discovery_scheduled", scheduled_at: d.scheduled_at })
          .eq("id", lead.id)
          .select("id, status, scheduled_at")
          .single();
        if (updErr) return json({ error: "Database error", details: updErr.message }, 500);

        return json({ ok: true, discovery_call, lead: updatedLead });
      },
    },
  },
});
