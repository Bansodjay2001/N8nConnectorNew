import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForCaller, unauthenticated } from "../supabase";

export default defineTool({
  name: "reply_checkin",
  title: "Reply to check-in",
  description: "Post a coach reply to a weekly check-in and mark it reviewed.",
  inputSchema: {
    id: z.string().uuid().describe("Check-in UUID."),
    coach_reply: z.string().min(1).max(4000).describe("Reply text sent back to the client."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async ({ id, coach_reply }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const { data, error } = await supabaseForCaller(ctx)
      .from("weekly_checkins")
      .update({ coach_reply, status: "reviewed" })
      .eq("id", id)
      .select("id, status")
      .single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: `Reply saved on check-in ${data.id}.` }],
      structuredContent: { checkin: data },
    };
  },
});
