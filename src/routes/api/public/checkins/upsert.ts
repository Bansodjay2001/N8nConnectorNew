import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { hasConfiguredIntakeSecret, isValidIntakeRequest } from "@/lib/intake-auth";

const Schema = z.object({
  id: z.string().uuid().optional(),
  client_id: z.string().uuid(),
  week_number: z.number().int().min(0).max(200).optional().nullable(),
  submitted_at: z.string().optional().nullable(),
      weight: z.coerce.number().optional().nullable(),
      mood: z.coerce.number().int().min(0).max(10).optional().nullable(),
      energy: z.coerce.number().int().min(0).max(10).optional().nullable(),
      adherence_score: z.coerce.number().int().min(0).max(100).optional().nullable(),
  wins: z.string().max(4000).optional().nullable(),
  challenges: z.string().max(4000).optional().nullable(),
  status: z.string().max(50).optional(),
});

function json(b: unknown, s = 200) {
  return new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
}

export const Route = createFileRoute("/api/public/checkins/upsert")({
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
          client_id: d.client_id,
          week_number: d.week_number ?? null,
          submitted_at: d.submitted_at ?? new Date().toISOString(),
          weight: d.weight ?? null,
          mood: d.mood ?? null,
          energy: d.energy ?? null,
          adherence_score: d.adherence_score ?? null,
          wins: d.wins ?? null,
          challenges: d.challenges ?? null,
          status: d.status ?? "submitted",
        };

        const q = d.id
          ? supabaseAdmin.from("weekly_checkins").upsert({ id: d.id, ...row }).select("*").single()
          : supabaseAdmin.from("weekly_checkins").insert(row).select("*").single();

        const { data, error } = await q;
        if (error) {
          console.error("[checkins/upsert] failed", error);
          return json({ error: "Database error", details: error.message }, 500);
        }
        return json({ ok: true, checkin: data });
      },
    },
  },
});
