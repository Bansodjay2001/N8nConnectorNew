import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Transform with Aditya — Coach OS" },
      { name: "description", content: "The premium coaching operating system for Transform with Aditya." },
      { property: "og:title", content: "Transform with Aditya — Coach OS" },
      { property: "og:description", content: "The premium coaching operating system for Transform with Aditya." },
    ],
  }),
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      throw redirect({ to: "/dashboard" });
    }
    throw redirect({ to: "/auth" });
  },
  component: () => null,
});
