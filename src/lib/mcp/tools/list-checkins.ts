import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForCaller, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_checkins",
  title: "List weekly check-ins",
  description: "List client weekly check-ins, newest first.",
  inputSchema: {
    status: z.string().optional().describe("Filter by check-in status, e.g. submitted, reviewed."),
    client_id: z.string().uuid().optional().describe("Filter by client UUID."),
    limit: z.number().int().min(1).max(200).default(50),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ status, client_id, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    let q = supabaseForCaller(ctx)
      .from("weekly_checkins")
      .select("id, client_id, week_number, submitted_at, weight, mood, energy, adherence_score, wins, challenges, coach_reply, status")
      .order("submitted_at", { ascending: false, nullsFirst: false })
      .limit(limit);
    if (status) q = q.eq("status", status);
    if (client_id) q = q.eq("client_id", client_id);
    const { data, error } = await q;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: `Found ${data?.length ?? 0} check-ins.` }],
      structuredContent: { checkins: data ?? [] },
    };
  },
});
