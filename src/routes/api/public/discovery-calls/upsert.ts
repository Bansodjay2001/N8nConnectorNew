import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { hasConfiguredIntakeSecret, isValidIntakeRequest } from "@/lib/intake-auth";

const Schema = z.object({
  id: z.string().uuid().optional(),
  lead_id: z.string().uuid().optional().nullable(),
  name: z.string().max(200).optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  email: z.string().email().max(200).optional().nullable(),
  scheduled_at: z.string().optional().nullable(),
  duration_min: z.number().int().min(1).max(600).optional().nullable(),
  status: z.string().max(50).optional(),
  meeting_url: z.string().max(500).optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
  outcome: z.string().max(2000).optional().nullable(),
  source: z.string().max(50).optional().nullable(),
});

function json(b: unknown, s = 200) {
  return new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
}

export const Route = createFileRoute("/api/public/discovery-calls/upsert")({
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

        const row = {
          lead_id: d.lead_id ?? null,
          name: d.name ?? null,
          phone: d.phone ?? null,
          email: d.email ?? null,
          scheduled_at: d.scheduled_at ?? null,
          duration_min: d.duration_min ?? 30,
          status: d.status ?? "scheduled",
          meeting_url: d.meeting_url ?? null,
          notes: d.notes ?? null,
          outcome: d.outcome ?? null,
          source: d.source ?? "n8n",
        };

        const q = d.id
          ? supabaseAdmin.from("discovery_calls").upsert({ id: d.id, ...row }).select("*").single()
          : supabaseAdmin.from("discovery_calls").insert(row).select("*").single();

        const { data, error } = await q;
        if (error) {
          console.error("[discovery/upsert] failed", error);
          return json({ error: "Database error", details: error.message }, 500);
        }
        return json({ ok: true, discovery_call: data });
      },
    },
  },
});
