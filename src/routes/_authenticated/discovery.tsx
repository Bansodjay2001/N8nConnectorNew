import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Video } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
import { listDiscoveryCalls, updateDiscoveryCall, type DiscoveryCall } from "@/lib/crm.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/discovery")({
  head: () => ({
    meta: [
      { title: "Discovery calls — Transform with Aditya" },
      { name: "description", content: "Every scheduled, completed and rescheduled discovery call." },
      { property: "og:title", content: "Discovery calls — Transform with Aditya" },
      { property: "og:description", content: "Warm calls, one clear view." },
    ],
  }),
  component: DiscoveryPage,
});

const COLUMNS = ["scheduled", "completed", "cancelled", "no_show", "rescheduled"] as const;

function prettyStatus(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function DiscoveryPage() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<DiscoveryCall | null>(null);

  const { data: calls = [], isLoading } = useQuery({
    queryKey: ["discovery-calls"],
    queryFn: () => listDiscoveryCalls(),
  });

  useEffect(() => {
    const channel = supabase
      .channel("discovery-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "discovery_calls" }, () => {
        queryClient.invalidateQueries({ queryKey: ["discovery-calls"] });
        queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader eyebrow="Calls" title="Discovery calls" description="The moment strangers become clients. Handle each with presence." />

      {isLoading ? (
        <Card className="rounded-2xl border-border/60 p-10 text-center text-sm text-muted-foreground">Loading…</Card>
      ) : calls.length === 0 ? (
        <Card className="rounded-2xl border-border/60 p-10 text-center">
          <div className="text-base font-medium">No discovery calls yet</div>
          <div className="mt-1 text-sm text-muted-foreground">n8n will create these when a lead books a call.</div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {COLUMNS.map((col) => {
            const items = calls.filter((d) => d.status === col);
            return (
              <div key={col} className="rounded-2xl border border-border/60 bg-card/40 p-3">
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">{prettyStatus(col)}</div>
                  <div className="rounded-full bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{items.length}</div>
                </div>
                <div className="space-y-2.5">
                  {items.map((d) => (
                    <Card key={d.id} onClick={() => setSelected(d)} className="cursor-pointer rounded-xl border-border/60 bg-card p-3.5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                      <div className="font-medium text-[14px]">{d.name ?? d.phone ?? "Unknown"}</div>
                      {d.scheduled_at && (
                        <div className="mt-1 flex items-center gap-1.5 text-[12px] text-muted-foreground">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {new Date(d.scheduled_at).toLocaleString("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                        </div>
                      )}
                      {d.notes && <div className="mt-2 text-[12px] text-muted-foreground line-clamp-2">{d.notes}</div>}
                      {d.status === "scheduled" && d.meeting_url && (
                        <a href={d.meeting_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                          <Button size="sm" variant="outline" className="mt-3 h-7 w-full rounded-full text-[12px]">
                            <Video className="mr-1 h-3 w-3" /> Join
                          </Button>
                        </a>
                      )}
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CallDialog call={selected} onOpenChange={(o) => !o && setSelected(null)} />
    </div>
  );
}

function CallDialog({ call, onOpenChange }: { call: DiscoveryCall | null; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("scheduled");
  const [notes, setNotes] = useState("");
  const [outcome, setOutcome] = useState("");

  useEffect(() => {
    if (call) {
      setStatus(call.status);
      setNotes(call.notes ?? "");
      setOutcome(call.outcome ?? "");
    }
  }, [call]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!call) return;
      await updateDiscoveryCall({ data: { id: call.id, patch: { status, notes: notes || null, outcome: outcome || null } } });
    },
    onSuccess: () => {
      toast.success("Call updated");
      queryClient.invalidateQueries({ queryKey: ["discovery-calls"] });
      onOpenChange(false);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <Dialog open={!!call} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>{call?.name ?? "Discovery call"}</DialogTitle></DialogHeader>
        {call && (
          <div className="space-y-4">
            {call.scheduled_at && (
              <div className="text-sm text-muted-foreground">
                {new Date(call.scheduled_at).toLocaleString()} · {call.duration_min ?? 30} min
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-[12px]">Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {COLUMNS.map((s) => <SelectItem key={s} value={s}>{prettyStatus(s)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px]">Notes</Label>
              <Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px]">Outcome</Label>
              <Textarea rows={2} value={outcome} onChange={(e) => setOutcome(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 border-t border-border/60 pt-4">
              <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button onClick={() => mutation.mutate()} disabled={mutation.isPending} className="bg-forest text-primary-foreground hover:bg-forest/90">
                {mutation.isPending ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
