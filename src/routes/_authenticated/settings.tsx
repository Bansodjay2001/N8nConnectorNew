import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Copy, Check } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Transform with Aditya" },
      { name: "description", content: "Account, integrations and n8n intake endpoints." },
      { property: "og:title", content: "Settings — Transform with Aditya" },
      { property: "og:description", content: "Workspace configuration." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    if (typeof window !== "undefined") setOrigin(window.location.origin);
  }, []);

  const endpoints = [
    { name: "Leads intake", path: "/api/public/leads/intake", desc: "n8n posts WhatsApp leads here (upserts by whatsapp_phone)." },
    { name: "Discovery call intake", path: "/api/public/discovery-calls/upsert", desc: "n8n posts booked calls here." },
    { name: "Client intake", path: "/api/public/clients/upsert", desc: "n8n posts new clients here." },
    { name: "Check-in intake", path: "/api/public/checkins/upsert", desc: "n8n posts weekly check-ins here." },
  ];

  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader eyebrow="Workspace" title="Settings" description="Account, integrations and n8n intake endpoints." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="rounded-2xl border-border/60 p-5">
          <div className="font-display text-lg font-semibold">Account</div>
          <div className="mt-3 space-y-2 text-sm">
            <Row label="Email" value={email ?? "—"} />
            <Row label="Role" value="Admin" />
          </div>
        </Card>

        <Card className="rounded-2xl border-border/60 p-5">
          <div className="font-display text-lg font-semibold">Authentication</div>
          <div className="mt-3 space-y-2 text-sm text-muted-foreground">
            <div>Email + password and Google sign-in are enabled.</div>
            <div>Password resets go to <code className="rounded bg-muted px-1.5 py-0.5 text-[12px]">{origin}/reset-password</code>.</div>
          </div>
        </Card>

        <Card className="rounded-2xl border-border/60 p-5 lg:col-span-2">
          <div className="font-display text-lg font-semibold">n8n intake endpoints</div>
          <p className="mt-1 text-sm text-muted-foreground">
            All endpoints accept <code className="rounded bg-muted px-1.5 py-0.5 text-[12px]">POST</code> JSON and require
            header <code className="rounded bg-muted px-1.5 py-0.5 text-[12px]">x-api-key: N8N_INTAKE_SECRET</code>.
          </p>
          <div className="mt-4 space-y-3">
            {endpoints.map((e) => (
              <EndpointRow key={e.path} name={e.name} url={`${origin}${e.path}`} desc={e.desc} />
            ))}
          </div>
        </Card>

        <Card className="rounded-2xl border-border/60 p-5 lg:col-span-2">
          <div className="font-display text-lg font-semibold">Integrations</div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {["WhatsApp Cloud", "n8n", "OpenAI", "Google Calendar", "Gmail", "Stripe", "Razorpay"].map((n) => (
              <div key={n} className="rounded-xl border border-border/60 bg-card/60 p-3 text-sm">
                <div className="font-medium">{n}</div>
                <div className="text-[11.5px] text-muted-foreground">via n8n workflows</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border/40 py-2 last:border-none">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function EndpointRow({ name, url, desc }: { name: string; url: string; desc: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success("Copied");
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium">{name}</div>
          <div className="mt-0.5 truncate font-mono text-[12px] text-muted-foreground">{url}</div>
        </div>
        <Button size="sm" variant="outline" className="shrink-0 rounded-full" onClick={copy}>
          {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <div className="mt-1 text-[12px] text-muted-foreground">{desc}</div>
    </div>
  );
}
