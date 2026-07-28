import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LayoutGrid, List, Search, MessageSquare, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { listLeads, updateLead, deleteLead, deleteAllLeads, type LeadRow } from "@/lib/leads.functions";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/leads")({
  head: () => ({
    meta: [
      { title: "Leads — Transform with Aditya" },
      { name: "description", content: "The heart of the CRM — every lead, warm or cold, in one clear view." },
      { property: "og:title", content: "Leads — Transform with Aditya" },
      { property: "og:description", content: "Every lead, one calm workspace." },
    ],
  }),
  component: LeadsPage,
});

const STATUS_OPTIONS = ["new", "contacted", "qualified", "discovery_scheduled", "discovery_completed", "converted", "lost"];

function prettyStatus(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function LeadsPage() {
  const [view, setView] = useState<"table" | "cards">("table");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<string>("All");
  const [editing, setEditing] = useState<LeadRow | null>(null);
  const queryClient = useQueryClient();

  const { data: leads = [], isLoading, error } = useQuery({
    queryKey: ["leads"],
    queryFn: () => listLeads(),
  });

  useEffect(() => {
    const channel = supabase
      .channel("leads-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, () => {
        queryClient.invalidateQueries({ queryKey: ["leads"] });
        queryClient.invalidateQueries({ queryKey: ["discovery-calls"] });
        queryClient.invalidateQueries({ queryKey: ["clients"] });
        queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      const hay = `${l.name ?? ""} ${l.email ?? ""} ${l.whatsapp_phone ?? ""} ${l.goal ?? ""} ${l.intent ?? ""} ${l.city ?? ""}`.toLowerCase();
      const matchesQ = !q || hay.includes(q.toLowerCase());
      const matchesF = filter === "All" || l.status === filter;
      return matchesQ && matchesF;
    });
  }, [leads, q, filter]);

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="CRM"
        title="Leads"
        description="Every person who reached out to Transform, warmed with care."
        actions={
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-full bg-muted/60 p-0.5">
              <Button size="sm" variant={view === "table" ? "default" : "ghost"} onClick={() => setView("table")} className={`rounded-full ${view === "table" ? "bg-card text-foreground shadow-sm hover:bg-card" : ""}`}>
                <List className="mr-1.5 h-4 w-4" /> Table
              </Button>
              <Button size="sm" variant={view === "cards" ? "default" : "ghost"} onClick={() => setView("cards")} className={`rounded-full ${view === "cards" ? "bg-card text-foreground shadow-sm hover:bg-card" : ""}`}>
                <LayoutGrid className="mr-1.5 h-4 w-4" /> Cards
              </Button>
            </div>
            <DeleteAllButton />
          </div>
        }
      />

      <Card className="mb-4 rounded-2xl border-border/60 p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, phone, city, goal…" className="h-9 rounded-full border-transparent bg-muted/40 pl-9" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["All", ...STATUS_OPTIONS] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${filter === s ? "bg-forest text-primary-foreground" : "bg-muted/50 text-muted-foreground hover:bg-muted"}`}
              >
                {s === "All" ? "All" : prettyStatus(s)}
              </button>
            ))}
          </div>
          <div className="text-[12px] text-muted-foreground">
            {isLoading ? "Loading…" : `${filtered.length} of ${leads.length}`}
          </div>
        </div>
      </Card>

      {error ? (
        <Card className="rounded-2xl border-destructive/40 bg-destructive/5 p-6 text-sm text-destructive">
          Failed to load leads: {(error as Error).message}
        </Card>
      ) : leads.length === 0 && !isLoading ? (
        <Card className="rounded-2xl border-border/60 p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-forest">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div className="text-base font-medium">No leads yet</div>
          <div className="mt-1 text-sm text-muted-foreground">Waiting for n8n to send a WhatsApp lead. New leads appear here instantly.</div>
        </Card>
      ) : view === "table" ? (
        <Card className="overflow-hidden rounded-2xl border-border/60">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Name</TableHead>
                <TableHead>Goal / Intent</TableHead>
                <TableHead>City · Age</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Received</TableHead>
                <TableHead className="w-[60px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((l) => (
                <TableRow key={l.id} onClick={() => setEditing(l)} className="cursor-pointer hover:bg-muted/40">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-forest text-xs font-medium">
                        {initials(l.name)}
                      </div>
                      <div>
                        <div className="font-medium">{l.name ?? "Unknown"}</div>
                        <div className="text-[12px] text-muted-foreground">{l.email ?? l.whatsapp_phone ?? "—"}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[260px] truncate text-muted-foreground">{l.goal || l.intent || "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {[l.city, l.age].filter(Boolean).join(" · ") || "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{l.whatsapp_phone ?? l.phone ?? "—"}</TableCell>
                  <TableCell><StatusPill status={l.status} /></TableCell>
                  <TableCell className="text-muted-foreground">{relTime(l.created_at)}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <DeleteLeadButton lead={l} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((l) => (
            <Card key={l.id} onClick={() => setEditing(l)} className="cursor-pointer rounded-2xl border-border/60 p-5 transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-16px_rgba(20,40,25,0.18)]">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-forest font-medium">{initials(l.name)}</div>
                  <div>
                    <div className="font-medium">{l.name ?? "Unknown"}</div>
                    <div className="text-[12px] text-muted-foreground">{l.whatsapp_phone ?? "—"}</div>
                  </div>
                </div>
                <StatusPill status={l.status} />
              </div>
              <div className="mt-4 space-y-1.5 text-[13px]">
                {l.goal && <div><span className="text-muted-foreground">Goal — </span>{l.goal}</div>}
                {l.challenge && <div><span className="text-muted-foreground">Challenge — </span>{l.challenge}</div>}
                {(l.age || l.city) && <div><span className="text-muted-foreground">Profile — </span>{[l.age && `${l.age}y`, l.gender, l.city].filter(Boolean).join(" · ")}</div>}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-[12px] text-muted-foreground">
                <span>Received {relTime(l.created_at)}</span>
                <span className="text-forest">Open →</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <LeadEditDialog lead={editing} onOpenChange={(o) => !o && setEditing(null)} />
    </div>
  );
}

function LeadEditDialog({ lead, onOpenChange }: { lead: LeadRow | null; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Partial<LeadRow>>({});

  useEffect(() => {
    if (lead) setForm({ ...lead });
  }, [lead]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!lead) return;
      const patch: Record<string, unknown> = {};
      const keys: (keyof LeadRow)[] = ["name", "email", "phone", "status", "intent", "goal", "challenge", "notes", "age", "gender", "profession", "city", "current_weight", "target_weight", "lifestyle"];
      for (const k of keys) {
        if (form[k] !== lead[k]) patch[k] = form[k];
      }
      if (Object.keys(patch).length === 0) return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await updateLead({ data: { id: lead.id, patch: patch as any } });
    },
    onSuccess: () => {
      toast.success("Lead updated");
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      onOpenChange(false);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const set = <K extends keyof LeadRow>(k: K, v: LeadRow[K] | null) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Dialog open={!!lead} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{lead?.name ?? "Lead"}</DialogTitle>
        </DialogHeader>
        {lead && (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Name"><Input value={form.name ?? ""} onChange={(e) => set("name", e.target.value || null)} /></Field>
            <Field label="Status">
              <Select value={form.status ?? "new"} onValueChange={(v) => set("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((s) => <SelectItem key={s} value={s}>{prettyStatus(s)}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Email"><Input value={form.email ?? ""} onChange={(e) => set("email", e.target.value || null)} /></Field>
            <Field label="Phone"><Input value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value || null)} /></Field>
            <Field label="Age"><Input type="number" value={form.age ?? ""} onChange={(e) => set("age", e.target.value ? Number(e.target.value) : null)} /></Field>
            <Field label="Gender"><Input value={form.gender ?? ""} onChange={(e) => set("gender", e.target.value || null)} /></Field>
            <Field label="Profession"><Input value={form.profession ?? ""} onChange={(e) => set("profession", e.target.value || null)} /></Field>
            <Field label="City"><Input value={form.city ?? ""} onChange={(e) => set("city", e.target.value || null)} /></Field>
            <Field label="Current weight (kg)"><Input type="number" step="0.1" value={form.current_weight ?? ""} onChange={(e) => set("current_weight", e.target.value ? Number(e.target.value) : null)} /></Field>
            <Field label="Target weight (kg)"><Input type="number" step="0.1" value={form.target_weight ?? ""} onChange={(e) => set("target_weight", e.target.value ? Number(e.target.value) : null)} /></Field>
            <div className="col-span-2"><Field label="Goal"><Textarea rows={2} value={form.goal ?? ""} onChange={(e) => set("goal", e.target.value || null)} /></Field></div>
            <div className="col-span-2"><Field label="Challenge"><Textarea rows={2} value={form.challenge ?? ""} onChange={(e) => set("challenge", e.target.value || null)} /></Field></div>
            <div className="col-span-2"><Field label="Lifestyle"><Textarea rows={2} value={form.lifestyle ?? ""} onChange={(e) => set("lifestyle", e.target.value || null)} /></Field></div>
            <div className="col-span-2"><Field label="Notes"><Textarea rows={3} value={form.notes ?? ""} onChange={(e) => set("notes", e.target.value || null)} /></Field></div>
            {lead.last_message && (
              <div className="col-span-2">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Last message</div>
                <div className="mt-1 rounded-lg bg-muted/50 p-3 text-[13px]">{lead.last_message}</div>
              </div>
            )}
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[12px]">{label}</Label>
      {children}
    </div>
  );
}

function initials(name: LeadRow["name"]) {
  if (!name) return "??";
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();
}

function relTime(iso: string) {
  try { return formatDistanceToNow(new Date(iso), { addSuffix: true }); } catch { return "—"; }
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    new: "bg-accent text-forest",
    contacted: "bg-beige/60 text-secondary-foreground",
    qualified: "bg-primary/25 text-forest",
    discovery_scheduled: "bg-chart-3/30 text-secondary-foreground",
    discovery_completed: "bg-success/25 text-success-foreground",
    converted: "bg-forest text-primary-foreground",
    lost: "bg-destructive/15 text-destructive",
  };
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${map[status] ?? "bg-muted text-muted-foreground"}`}>
      {prettyStatus(status)}
    </span>
  );
}

function DeleteLeadButton({ lead }: { lead: LeadRow }) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => deleteLead({ data: { id: lead.id } }),
    onSuccess: () => {
      toast.success("Lead deleted");
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.invalidateQueries({ queryKey: ["discovery-calls"] });
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      queryClient.invalidateQueries({ queryKey: ["checkins"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
    onError: (e) => toast.error((e as Error).message),
  });
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive">
          <Trash2 className="h-4 w-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this lead?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes {lead.name ?? "this lead"} along with any linked discovery calls, client record, and check-ins. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => { e.preventDefault(); mutation.mutate(); }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {mutation.isPending ? "Deleting…" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteAllButton() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => deleteAllLeads(),
    onSuccess: () => {
      toast.success("All test data cleared");
      queryClient.invalidateQueries();
    },
    onError: (e) => toast.error((e as Error).message),
  });
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="outline" className="rounded-full text-destructive border-destructive/40 hover:bg-destructive/10 hover:text-destructive">
          <Trash2 className="mr-1.5 h-4 w-4" /> Delete all
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete all leads and pipeline data?</AlertDialogTitle>
          <AlertDialogDescription>
            This wipes every lead, discovery call, client, and weekly check-in. Use only for testing. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => { e.preventDefault(); mutation.mutate(); }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {mutation.isPending ? "Deleting…" : "Delete everything"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

