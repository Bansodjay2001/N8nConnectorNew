import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { listCheckIns, replyCheckIn, type CheckIn } from "@/lib/crm.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/_authenticated/check-ins")({
  head: () => ({
    meta: [
      { title: "Weekly check-ins — Transform with Aditya" },
      { name: "description", content: "Review weekly check-ins from every client, and give thoughtful coach feedback." },
      { property: "og:title", content: "Weekly check-ins — Transform with Aditya" },
      { property: "og:description", content: "Where transformation gets tracked, week by week." },
    ],
  }),
  component: CheckInsPage,
});

function CheckInsPage() {
  const [selected, setSelected] = useState<CheckIn | null>(null);
  const queryClient = useQueryClient();

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["checkins"],
    queryFn: () => listCheckIns(),
  });

  useEffect(() => {
    const channel = supabase
      .channel("checkins-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "weekly_checkins" }, () => {
        queryClient.invalidateQueries({ queryKey: ["checkins"] });
        queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  const buckets = {
    Pending: rows.filter((c) => c.status === "pending").length,
    Submitted: rows.filter((c) => c.status === "submitted").length,
    Reviewed: rows.filter((c) => c.status === "reviewed").length,
    Completed: rows.filter((c) => c.status === "completed").length,
  };

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader eyebrow="Coaching" title="Weekly check-ins" description="The rhythm of transformation — reviewed with presence and care." />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {Object.entries(buckets).map(([label, val]) => (
          <Card key={label} className="rounded-2xl border-border/60 p-4">
            <div className="text-[12px] text-muted-foreground">{label}</div>
            <div className="mt-1 font-display text-[28px] font-semibold text-forest">{val}</div>
          </Card>
        ))}
      </div>

      {isLoading ? (
        <Card className="rounded-2xl border-border/60 p-10 text-center text-sm text-muted-foreground">Loading…</Card>
      ) : rows.length === 0 ? (
        <Card className="rounded-2xl border-border/60 p-10 text-center">
          <div className="text-base font-medium">No check-ins yet</div>
          <div className="mt-1 text-sm text-muted-foreground">Clients' weekly reflections will land here.</div>
        </Card>
      ) : (
        <Card className="overflow-hidden rounded-2xl border-border/60">
          <div className="divide-y divide-border/60">
            {rows.map((c) => (
              <button key={c.id} onClick={() => setSelected(c)} className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-muted/40">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-forest text-xs font-medium">
                  W{c.week_number ?? "?"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <div className="truncate font-medium">Client · Week {c.week_number ?? "?"}</div>
                    <StatusPill status={c.status} />
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                    {c.submitted_at ? `Submitted ${formatDistanceToNow(new Date(c.submitted_at), { addSuffix: true })}` : "Not yet submitted"}
                  </div>
                </div>
                <div className="hidden gap-4 md:flex">
                  <Mini label="Weight" value={c.weight ? `${c.weight} kg` : "—"} />
                  <Mini label="Mood" value={c.mood != null ? `${c.mood}/10` : "—"} />
                  <Mini label="Energy" value={c.energy != null ? `${c.energy}/10` : "—"} />
                  <Mini label="Adherence" value={c.adherence_score != null ? `${c.adherence_score}%` : "—"} />
                </div>
              </button>
            ))}
          </div>
        </Card>
      )}

      <CheckInDialog row={selected} onOpenChange={(o) => !o && setSelected(null)} />
    </div>
  );
}

function CheckInDialog({ row, onOpenChange }: { row: CheckIn | null; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const [reply, setReply] = useState("");

  useEffect(() => {
    if (row) setReply(row.coach_reply ?? "");
  }, [row]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!row) return;
      await replyCheckIn({ data: { id: row.id, coach_reply: reply } });
    },
    onSuccess: () => {
      toast.success("Reply sent");
      queryClient.invalidateQueries({ queryKey: ["checkins"] });
      onOpenChange(false);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <Dialog open={!!row} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>Week {row?.week_number ?? "?"} check-in</DialogTitle></DialogHeader>
        {row && (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-3">
              <Metric label="Weight" value={row.weight ? `${row.weight} kg` : "—"} />
              <Metric label="Mood" value={row.mood != null ? `${row.mood}/10` : "—"} />
              <Metric label="Energy" value={row.energy != null ? `${row.energy}/10` : "—"} />
              <Metric label="Adherence" value={row.adherence_score != null ? `${row.adherence_score}%` : "—"} />
            </div>
            {row.wins && <Block label="Wins">{row.wins}</Block>}
            {row.challenges && <Block label="Challenges">{row.challenges}</Block>}
            <div>
              <div className="mb-1.5 text-[12px] uppercase tracking-wider text-muted-foreground">Coach reply</div>
              <Textarea rows={5} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a thoughtful, warm response…" />
            </div>
            <div className="flex justify-end gap-2 border-t border-border/60 pt-4">
              <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !reply.trim()} className="bg-forest text-primary-foreground hover:bg-forest/90">
                {mutation.isPending ? "Saving…" : "Send reply"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/40 p-3">
      <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-lg font-semibold text-forest">{value}</div>
    </div>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[12px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="rounded-lg bg-muted/40 p-3 text-[13.5px]">{children}</div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center">
      <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground/70">{label}</div>
      <div className="text-[13px] font-medium text-foreground">{value}</div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-warning/25 text-warning-foreground",
    submitted: "bg-primary/25 text-forest",
    reviewed: "bg-forest/15 text-forest",
    completed: "bg-success/25 text-success-foreground",
  };
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium capitalize ${map[status] ?? "bg-muted text-muted-foreground"}`}>
      {status}
    </span>
  );
}
