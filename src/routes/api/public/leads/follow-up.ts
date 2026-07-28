import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { hasConfiguredIntakeSecret, isValidIntakeRequest } from "@/lib/intake-auth";

const QuerySchema = z.object({
  status: z.string().optional().nullable(),
  source: z.string().optional().nullable(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
  offset: z.coerce.number().int().min(0).default(0),
  // Only include leads that haven't been updated since this many hours ago (ghosted detection)
  older_than_hours: z.coerce.number().int().min(0).optional().nullable(),
  // Include leads with one of these statuses (comma-separated, e.g. "new,contacted,no_response")
  statuses: z.string().optional().nullable(),
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

export const Route = createFileRoute("/api/public/leads/follow-up")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!hasConfiguredIntakeSecret()) return json({ error: "Server not configured" }, 500);
        if (!isValidIntakeRequest(request)) return json({ error: "Unauthorized" }, 401);

        const url = new URL(request.url);
        const parsed = QuerySchema.safeParse({
          status: url.searchParams.get("status"),
          source: url.searchParams.get("source"),
          limit: url.searchParams.get("limit") ?? "200",
          offset: url.searchParams.get("offset") ?? "0",
          older_than_hours: url.searchParams.get("older_than_hours"),
          statuses: url.searchParams.get("statuses"),
        });
        if (!parsed.success) return json({ error: "Invalid query", details: parsed.error.flatten() }, 400);

        const q = parsed.data;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        let dbQuery = supabaseAdmin
          .from("leads")
          .select(
            "id, name, phone, email, whatsapp_phone, source, status, intent, challenge, goal, notes, last_message, last_message_at, age, gender, profession, city, current_weight, target_weight, lifestyle, created_at, updated_at"
          )
          .order("updated_at", { ascending: true, nullsFirst: false })
          .range(q.offset, q.offset + q.limit - 1);

        if (q.status) dbQuery = dbQuery.eq("status", q.status);
        if (q.source) dbQuery = dbQuery.eq("source", q.source);
        if (q.statuses) {
          const list = q.statuses.split(",").map((s) => s.trim()).filter(Boolean);
          if (list.length) dbQuery = dbQuery.in("status", list);
        }
        if (q.older_than_hours) {
          const cutoff = new Date(Date.now() - q.older_than_hours * 60 * 60 * 1000).toISOString();
          dbQuery = dbQuery.lt("updated_at", cutoff);
        }

        const { data, error, count } = await dbQuery;
        if (error) {
          console.error("[leads/follow-up] query failed", error);
          return json({ error: "Database error", details: error.message }, 500);
        }

        return json({
          leads: data ?? [],
          pagination: {
            limit: q.limit,
            offset: q.offset,
            returned: (data ?? []).length,
            total: count ?? null,
          },
        });
      },
    },
  },
});
