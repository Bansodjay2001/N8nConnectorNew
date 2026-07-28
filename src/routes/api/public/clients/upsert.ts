import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { hasConfiguredIntakeSecret, isValidIntakeRequest } from "@/lib/intake-auth";

const Schema = z.object({
  id: z.string().uuid().optional(),
  lead_id: z.string().uuid().optional().nullable(),
  name: z.string().min(1).max(200),
  email: z.string().email().max(200).optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  program: z.string().max(200).optional().nullable(),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
  goal: z.string().max(2000).optional().nullable(),
  current_weight: z.coerce.number().optional().nullable(),
  target_weight: z.coerce.number().optional().nullable(),
  status: z.string().max(50).optional(),
  notes: z.string().max(4000).optional().nullable(),
});

function json(b: unknown, s = 200) {
  return new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
}

export const Route = createFileRoute("/api/public/clients/upsert")({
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
          name: d.name,
          email: d.email ?? null,
          phone: d.phone ?? null,
          program: d.program ?? null,
          start_date: d.start_date ?? null,
          end_date: d.end_date ?? null,
          goal: d.goal ?? null,
          current_weight: d.current_weight ?? null,
          target_weight: d.target_weight ?? null,
          status: d.status ?? "active",
          notes: d.notes ?? null,
        };

        const q = d.id
          ? supabaseAdmin.from("clients").upsert({ id: d.id, ...row }).select("*").single()
          : supabaseAdmin.from("clients").insert(row).select("*").single();

        const { data, error } = await q;
        if (error) {
          console.error("[clients/upsert] failed", error);
          return json({ error: "Database error", details: error.message }, 500);
        }
        return json({ ok: true, client: data });
      },
    },
  },
});
