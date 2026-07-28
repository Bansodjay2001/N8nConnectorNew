import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { listClients, updateClient, type Client } from "@/lib/crm.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const clientsSearchSchema = z.object({
  status: fallback(z.string(), "all").default("all"),
});

export const Route = createFileRoute("/_authenticated/clients")({
  validateSearch: zodValidator(clientsSearchSchema),
  head: () => ({
    meta: [
      { title: "Clients — Transform with Aditya" },
      { name: "description", content: "Your active clients, their progress and their programs." },
      { property: "og:title", content: "Clients — Transform with Aditya" },
      { property: "og:description", content: "Every client, gently held." },
    ],
  }),
  component: ClientsPage,
});

const STATUS = ["active", "paused", "completed", "churned"];

const FILTER_OPTIONS: { value: string; label: string; match: (s: string) => boolean }[] = [
  { value: "all", label: "All Clients", match: () => true },
  { value: "active", label: "Active", match: (s) => s === "active" },
  { value: "pending", label: "Pending Onboarding", match: (s) => s === "pending" || s === "onboarding" },
  { value: "paused", label: "Paused", match: (s) => s === "paused" },
  { value: "completed", label: "Expired", match: (s) => s === "completed" || s === "expired" },
  { value: "churned", label: "Ghosted", match: (s) => s === "churned" || s === "ghosted" },
];

function ClientsPage() {
  const { status } = Route.useSearch();
  const navigate = useNavigate({ from: "/clients" });
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Client | null>(null);
  const queryClient = useQueryClient();

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["clients"],
    queryFn: () => listClients(),
  });

  useEffect(() => {
    const channel = supabase
      .channel("clients-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "clients" }, () => {
        queryClient.invalidateQueries({ queryKey: ["clients"] });
        queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  const activeFilter = FILTER_OPTIONS.find((o) => o.value === status) ?? FILTER_OPTIONS[0];
  const filtered = clients
    .filter((c) => activeFilter.match(c.status ?? ""))
    .filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()) || (c.program ?? "").toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader eyebrow="Community" title="Clients" description="The people you're guiding through their transformation." />

      <Card className="mb-4 rounded-2xl border-border/60 p-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients by name or program…" className="h-9 rounded-full border-transparent bg-muted/40 pl-9" />
          </div>
          <Select value={status} onValueChange={(v) => navigate({ search: () => ({ status: v }) })}>
            <SelectTrigger className="h-9 w-full rounded-full border-transparent bg-muted/40 sm:w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FILTER_OPTIONS.map((o) => {
                const count = clients.filter((c) => o.match(c.status ?? "")).length;
                return (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label} <span className="ml-1 text-muted-foreground">({count})</span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
      </Card>


      {isLoading ? (
        <Card className="rounded-2xl border-border/60 p-10 text-center text-sm text-muted-foreground">Loading…</Card>
      ) : clients.length === 0 ? (
        <Card className="rounded-2xl border-border/60 p-10 text-center">
          <div className="text-base font-medium">No clients yet</div>
          <div className="mt-1 text-sm text-muted-foreground">Clients appear here once a lead converts.</div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const start = Number(c.current_weight ?? 0);
            const target = Number(c.target_weight ?? 0);
            const pct = start && target ? Math.max(0, Math.min(100, Math.round(((start - target) / (start - target || 1)) * 100))) : 0;
            return (
              <Card key={c.id} onClick={() => setSelected(c)} className="group cursor-pointer rounded-2xl border-border/60 p-5 transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-16px_rgba(20,40,25,0.18)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent font-display text-lg font-semibold text-forest">
                    {c.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                  </div>
                  <div>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-[12.5px] text-muted-foreground">{c.program ?? "—"} · <span className="capitalize">{c.status}</span></div>
                  </div>
                </div>
                {c.goal && <div className="mt-4 text-[13px] text-muted-foreground">{c.goal}</div>}
                {c.current_weight != null && c.target_weight != null && (
                  <div className="mt-4">
                    <div className="mb-1.5 flex items-baseline justify-between">
                      <div className="text-[12px] text-muted-foreground">Progress toward goal</div>
                      <div className="font-display text-[15px] font-semibold text-forest">{pct}%</div>
                    </div>
                    <Progress value={pct} className="h-2 bg-muted" />
                    <div className="mt-2 flex items-center justify-between text-[11.5px] text-muted-foreground">
                      <span>{c.current_weight} kg now</span>
                      <span>{c.target_weight} kg goal</span>
                    </div>
                  </div>
                )}
                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-[12px] text-muted-foreground">
                  <span>{c.start_date ? `Since ${new Date(c.start_date).toLocaleDateString()}` : "—"}</span>
                  <span className="text-forest">Open →</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ClientDialog client={selected} onOpenChange={(o) => !o && setSelected(null)} />
    </div>
  );
}

function ClientDialog({ client, onOpenChange }: { client: Client | null; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Partial<Client>>({});

  useEffect(() => {
    if (client) setForm({ ...client });
  }, [client]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!client) return;
      const patch: Record<string, unknown> = {};
      const keys: (keyof Client)[] = ["name", "email", "phone", "program", "start_date", "end_date", "goal", "current_weight", "target_weight", "status", "notes"];
      for (const k of keys) if (form[k] !== client[k]) patch[k] = form[k];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await updateClient({ data: { id: client.id, patch: patch as any } });
    },
    onSuccess: () => {
      toast.success("Client updated");
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      onOpenChange(false);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const set = <K extends keyof Client>(k: K, v: Client[K] | null) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Dialog open={!!client} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>{client?.name ?? "Client"}</DialogTitle></DialogHeader>
        {client && (
          <div className="grid grid-cols-2 gap-4">
            <F label="Name"><Input value={form.name ?? ""} onChange={(e) => set("name", e.target.value)} /></F>
            <F label="Status">
              <Select value={form.status ?? "active"} onValueChange={(v) => set("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STATUS.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
              </Select>
            </F>
            <F label="Email"><Input value={form.email ?? ""} onChange={(e) => set("email", e.target.value || null)} /></F>
            <F label="Phone"><Input value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value || null)} /></F>
            <F label="Program"><Input value={form.program ?? ""} onChange={(e) => set("program", e.target.value || null)} /></F>
            <F label="Start date"><Input type="date" value={form.start_date ?? ""} onChange={(e) => set("start_date", e.target.value || null)} /></F>
            <F label="Current weight (kg)"><Input type="number" step="0.1" value={form.current_weight ?? ""} onChange={(e) => set("current_weight", e.target.value ? Number(e.target.value) : null)} /></F>
            <F label="Target weight (kg)"><Input type="number" step="0.1" value={form.target_weight ?? ""} onChange={(e) => set("target_weight", e.target.value ? Number(e.target.value) : null)} /></F>
            <div className="col-span-2"><F label="Goal"><Textarea rows={2} value={form.goal ?? ""} onChange={(e) => set("goal", e.target.value || null)} /></F></div>
            <div className="col-span-2"><F label="Notes"><Textarea rows={3} value={form.notes ?? ""} onChange={(e) => set("notes", e.target.value || null)} /></F></div>
            <div className="col-span-2 flex justify-end gap-2 border-t border-border/60 pt-4">
              <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button onClick={() => mutation.mutate()} disabled={mutation.isPending} className="bg-forest text-primary-foreground hover:bg-forest/90">
                {mutation.isPending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-[12px]">{label}</Label>{children}</div>;
}
