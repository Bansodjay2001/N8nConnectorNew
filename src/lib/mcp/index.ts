import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listLeadsTool from "./tools/list-leads";
import getLeadTool from "./tools/get-lead";
import updateLeadStatusTool from "./tools/update-lead-status";
import listDiscoveryCallsTool from "./tools/list-discovery-calls";
import listClientsTool from "./tools/list-clients";
import listCheckinsTool from "./tools/list-checkins";
import replyCheckinTool from "./tools/reply-checkin";
import dashboardStatsTool from "./tools/dashboard-stats";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "transform-with-aditya-crm",
  title: "Transform with Aditya — Coach OS",
  version: "0.1.0",
  instructions:
    "Tools for the Transform with Aditya coaching CRM. Read leads, discovery calls, clients, and weekly check-ins; update lead status; reply to check-ins; and pull dashboard KPIs. All tools run as the signed-in coach and respect row-level security.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [
    listLeadsTool,
    getLeadTool,
    updateLeadStatusTool,
    listDiscoveryCallsTool,
    listClientsTool,
    listCheckinsTool,
    replyCheckinTool,
    dashboardStatsTool,
  ],
});
