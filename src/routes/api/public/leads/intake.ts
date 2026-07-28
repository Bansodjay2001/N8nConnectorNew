import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { hasConfiguredIntakeSecret, isValidIntakeRequest } from "@/lib/intake-auth";

const IntakeSchema = z.object({
  name: z.string().min(1).max(200).optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  email: z.string().email().max(200).optional().nullable(),
  whatsapp_phone: z.string().min(5).max(50),
  whatsapp_message_id: z.string().max(200).optional().nullable(),
  source: z.string().max(50).optional().nullable(),
  status: z.string().max(50).optional().nullable(),
  intent: z.string().max(500).optional().nullable(),
  challenge: z.string().max(2000).optional().nullable(),
  goal: z.string().max(2000).optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
  last_message: z.string().max(4000).optional().nullable(),
  age: z.coerce.number().int().min(0).max(120).optional().nullable(),
  gender: z.string().max(50).optional().nullable(),
  profession: z.string().max(200).optional().nullable(),
  city: z.string().max(200).optional().nullable(),
  current_weight: z.coerce.number().optional().nullable(),
  target_weight: z.coerce.number().optional().nullable(),
  lifestyle: z.string().max(1000).optional().nullable(),
  raw_payload: z.record(z.unknown()).optional().nullable(),
  // Optional: create/update a linked discovery call in the same request
  scheduled_at: z.string().optional().nullable(),
  meeting_url: z.string().max(500).optional().nullable(),
  duration_min: z.coerce.number().int().min(1).max(600).optional().nullable(),
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

export const Route = createFileRoute("/api/public/leads/intake")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!hasConfiguredIntakeSecret()) return json({ error: "Server not configured" }, 500);
        if (!isValidIntakeRequest(request)) return json({ error: "Unauthorized" }, 401);

        let payload: unknown;
        try { payload = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

        const parsed = IntakeSchema.safeParse(payload);
        if (!parsed.success) return json({ error: "Invalid input", details: parsed.error.flatten() }, 400);

        const d = parsed.data;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const row = {
          name: d.name ?? null,
          phone: d.phone ?? null,
          email: d.email ?? null,
          whatsapp_phone: d.whatsapp_phone,
          whatsapp_message_id: d.whatsapp_message_id ?? null,
          source: d.source ?? "whatsapp",
          status: d.status ?? "new",
          intent: d.intent ?? null,
          challenge: d.challenge ?? null,
          goal: d.goal ?? null,
          notes: d.notes ?? null,
          last_message: d.last_message ?? null,
          last_message_at: d.last_message ? new Date().toISOString() : null,
          age: d.age ?? null,
          gender: d.gender ?? null,
          profession: d.profession ?? null,
          city: d.city ?? null,
          current_weight: d.current_weight ?? null,
          target_weight: d.target_weight ?? null,
          lifestyle: d.lifestyle ?? null,
          raw_payload: (d.raw_payload ?? null) as never,
        };

        const { data: upserted, error } = await supabaseAdmin
          .from("leads")
          .upsert(row, { onConflict: "whatsapp_phone" })
          .select("id, name, whatsapp_phone, status, created_at, updated_at")
          .single();

        if (error) {
          console.error("[leads/intake] upsert failed", error);
          return json({ error: "Database error", details: error.message }, 500);
        }

        // If workflow provided scheduling info, ensure a linked discovery_calls row
        if (upserted?.id && (d.scheduled_at || d.meeting_url || d.status === "discovery_scheduled")) {
          const { data: existing } = await supabaseAdmin
            .from("discovery_calls")
            .select("id")
            .eq("lead_id", upserted.id)
            .maybeSingle();

          const callRow = {
            lead_id: upserted.id,
            name: d.name ?? null,
            phone: d.phone ?? d.whatsapp_phone,
            email: d.email ?? null,
            scheduled_at: d.scheduled_at ?? null,
            duration_min: d.duration_min ?? 30,
            meeting_url: d.meeting_url ?? null,
            status: "scheduled",
            source: d.source ?? "whatsapp",
          };

          if (existing?.id) {
            await supabaseAdmin.from("discovery_calls").update(callRow).eq("id", existing.id);
          } else {
            await supabaseAdmin.from("discovery_calls").insert(callRow);
          }
        }

        return json({ ok: true, lead: upserted });
      },
    },
  },
});
