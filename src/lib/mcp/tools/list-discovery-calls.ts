import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForCaller, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_discovery_calls",
  title: "List discovery calls",
  description: "List discovery calls, ordered by scheduled time.",
  inputSchema: {
    status: z.string().optional().describe("Filter by call status, e.g. scheduled, completed, cancelled, rescheduled."),
    limit: z.number().int().min(1).max(200).default(50),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ status, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    let q = supabaseForCaller(ctx)
      .from("discovery_calls")
      .select("id, lead_id, name, phone, email, scheduled_at, duration_min, status, meeting_url, outcome, source")
      .order("scheduled_at", { ascending: true, nullsFirst: false })
      .limit(limit);
    if (status) q = q.eq("status", status);
    const { data, error } = await q;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: `Found ${data?.length ?? 0} discovery calls.` }],
      structuredContent: { calls: data ?? [] },
    };
  },
});
