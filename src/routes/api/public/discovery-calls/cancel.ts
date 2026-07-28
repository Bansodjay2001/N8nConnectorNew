import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { hasConfiguredIntakeSecret, isValidIntakeRequest } from "@/lib/intake-auth";

const Schema = z.object({
  whatsapp_phone: z.string().min(5).max(50),
  reason: z.string().max(2000).optional().nullable(),
});

function json(b: unknown, s = 200) {
  return new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
}

export const Route = createFileRoute("/api/public/discovery-calls/cancel")({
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
          .select("id")
          .eq("whatsapp_phone", d.whatsapp_phone)
          .maybeSingle();
        if (leadErr) return json({ error: "Database error", details: leadErr.message }, 500);
        if (!lead) return json({ error: "Lead not found" }, 404);

        const { data: existing } = await supabaseAdmin
          .from("discovery_calls")
          .select("id, notes")
          .eq("lead_id", lead.id)
          .maybeSingle();

        let discovery_call = null;
        if (existing?.id) {
          const mergedNotes = d.reason
            ? [existing.notes, `Cancelled: ${d.reason}`].filter(Boolean).join("\n")
            : existing.notes;
          const { data, error } = await supabaseAdmin
            .from("discovery_calls")
            .update({ status: "cancelled", notes: mergedNotes })
            .eq("id", existing.id)
            .select("*")
            .single();
          if (error) return json({ error: "Database error", details: error.message }, 500);
          discovery_call = data;
        }

        const { error: updErr } = await supabaseAdmin
          .from("leads")
          .update({ status: "cancelled" })
          .eq("id", lead.id);
        if (updErr) return json({ error: "Database error", details: updErr.message }, 500);

        return json({ ok: true, discovery_call });
      },
    },
  },
});
