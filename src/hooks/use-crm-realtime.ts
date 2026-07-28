import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const TABLE_KEYS: Record<string, string> = {
  leads: "leads",
  discovery_calls: "discovery-calls",
  clients: "clients",
  weekly_checkins: "checkins",
};

/**
 * Subscribes once to all CRM tables and invalidates the matching react-query
 * keys plus ["dashboard-stats"] on any change. Use on pages that need to
 * reflect cross-table updates in real time (Dashboard, Analytics), or to
 * broaden a page's own subscription.
 */
export function useCrmRealtime(channelName = "crm-realtime") {
  const queryClient = useQueryClient();
  useEffect(() => {
    const channel = supabase.channel(channelName);
    for (const table of Object.keys(TABLE_KEYS)) {
      channel.on(
        "postgres_changes" as never,
        { event: "*", schema: "public", table },
        () => {
          queryClient.invalidateQueries({ queryKey: [TABLE_KEYS[table]] });
          queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
        },
      );
    }
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, channelName]);
}
