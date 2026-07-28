import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForCaller, unauthenticated } from "../supabase";

export default defineTool({
  name: "update_lead_status",
  title: "Update lead status",
  description:
    "Update a lead's pipeline status. Valid values: new, contacted, qualified, discovery_scheduled, discovery_completed, converted, lost, cancelled. Downstream discovery calls and clients rows are created automatically by the CRM.",
  inputSchema: {
    id: z.string().uuid().describe("Lead UUID."),
    status: z.string().describe("New status value."),
    notes: z.string().max(4000).optional().describe("Optional notes to append."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async ({ id, status, notes }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const patch: Record<string, unknown> = { status };
    if (notes) patch.notes = notes;
    const { data, error } = await supabaseForCaller(ctx)
      .from("leads")
      .update(patch)
      .eq("id", id)
      .select("id, name, status")
      .single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: `Updated ${data.name ?? id} to ${data.status}.` }],
      structuredContent: { lead: data },
    };
  },
});
