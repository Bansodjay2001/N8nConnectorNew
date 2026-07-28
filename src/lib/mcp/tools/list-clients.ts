import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForCaller, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_clients",
  title: "List clients",
  description: "List active and past coaching clients.",
  inputSchema: {
    status: z.string().optional().describe("Filter by client status, e.g. active, paused, completed."),
    limit: z.number().int().min(1).max(200).default(50),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ status, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    let q = supabaseForCaller(ctx)
      .from("clients")
      .select("id, lead_id, name, email, phone, program, start_date, end_date, goal, current_weight, target_weight, status")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (status) q = q.eq("status", status);
    const { data, error } = await q;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: `Found ${data?.length ?? 0} clients.` }],
      structuredContent: { clients: data ?? [] },
    };
  },
});
