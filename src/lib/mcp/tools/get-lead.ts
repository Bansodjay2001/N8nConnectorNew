import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForCaller, unauthenticated } from "../supabase";

export default defineTool({
  name: "get_lead",
  title: "Get lead",
  description: "Fetch a single lead by ID with all fields.",
  inputSchema: { id: z.string().uuid().describe("Lead UUID.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const { data, error } = await supabaseForCaller(ctx)
      .from("leads")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    if (!data) return { content: [{ type: "text", text: "Lead not found." }], isError: true };
    return {
      content: [{ type: "text", text: `Lead ${data.name ?? id} (${data.status}).` }],
      structuredContent: { lead: data },
    };
  },
});
