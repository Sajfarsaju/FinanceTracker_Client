"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { Expense } from "@/lib/types";
import { filterReceivableExpenses } from "@/utils/financeUtils";
import { formatINRPrivacy, privacyLabel } from "@/utils/privacyDisplay";
import { usePrivacyMode } from "@/hooks/usePrivacyMode";
import { Calendar, CheckCircle2, HandCoins } from "lucide-react";

function ReceivableStatusBadge({
  status,
  privacy,
}: {
  status: "pending" | "repaid";
  privacy: boolean;
}) {
  if (privacy) {
    return (
      <Badge variant="outline" className="shrink-0 border-border font-medium tabular-nums">
        ••••
      </Badge>
    );
  }
  const isPending = status === "pending";
  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 border font-medium shadow-none",
        isPending
          ? "border-accent/45 bg-accent/10 text-accent-foreground hover:bg-accent/15 dark:border-accent/50"
          : "border-primary/25 bg-muted/50 text-muted-foreground hover:bg-muted/60",
      )}
    >
      {isPending ? (
        <>
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
          Pending
        </>
      ) : (
        <>
          <CheckCircle2 className="h-3 w-3 opacity-90" aria-hidden />
          Repaid
        </>
      )}
    </Badge>
  );
}

interface ReceivablesOwedProps {
  expenses: Expense[];
  /** PATCH expense with `{ status: 'repaid' }`; parent handles toast + invalidate. */
  onMarkRepaid: (id: string) => Promise<void>;
}

export function ReceivablesOwedSection({
  expenses,
  onMarkRepaid,
}: ReceivablesOwedProps) {
  const { privacyMode } = usePrivacyMode();
  const [showAll, setShowAll] = useState(false);
  const [repayingId, setRepayingId] = useState<string | null>(null);

  const receivables = useMemo(
    () =>
      [...filterReceivableExpenses(expenses)].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      ),
    [expenses],
  );

  const visible = useMemo(
    () =>
      showAll
        ? receivables
        : receivables.filter((r) => r.status !== "repaid"),
    [receivables, showAll],
  );

  const metrics = useMemo(() => {
    const pendingRows = receivables.filter((r) => r.status !== "repaid");
    const repaidRows = receivables.filter((r) => r.status === "repaid");
    const outstandingTotal = pendingRows.reduce((s, r) => s + r.amount, 0);
    return {
      pendingCount: pendingRows.length,
      repaidCount: repaidRows.length,
      outstandingTotal,
    };
  }, [receivables]);

  if (receivables.length === 0) return null;

  return (
    <Card className="glass animate-slide-up border-primary/20">
      <CardHeader className="space-y-4 pb-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-xl font-bold text-foreground">
              <HandCoins className="h-5 w-5 text-primary shrink-0" aria-hidden />
              You&apos;re owed
            </CardTitle>
            <CardDescription className="text-sm leading-relaxed">
              Lent money tracked separately—not included in monthly spending totals or budget.
            </CardDescription>
          </div>
        </div>

        {/* Summary strip — matches dashboard stat cards */}
        <div className="grid gap-3 rounded-xl border border-primary/15 bg-muted/30 p-4 sm:grid-cols-2 dark:bg-muted/20">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Outstanding
            </p>
            <p className="text-2xl font-bold tabular-nums tracking-tight text-primary md:text-3xl">
              {formatINRPrivacy(metrics.outstandingTotal, privacyMode)}
            </p>
            <p className="text-xs text-muted-foreground">
              {privacyMode
                ? "Totals hidden in privacy mode"
                : `${metrics.pendingCount} pending loan${metrics.pendingCount === 1 ? "" : "s"}`}
            </p>
          </div>
          <div className="flex flex-col justify-center border-t border-border/60 pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              History
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {privacyMode ? (
                "Hidden in privacy mode"
              ) : (
                <>
                  <span className="font-medium text-foreground">{receivables.length}</span>{" "}
                  loan{receivables.length === 1 ? "" : "s"} recorded
                  {" · "}
                  <span className="text-muted-foreground">
                    {metrics.repaidCount} repaid
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/25 bg-muted/20 px-3 py-2.5 dark:bg-muted/15">
          <div className="flex items-center gap-2">
            <Switch
              id="receivable-show-all"
              checked={showAll}
              onCheckedChange={setShowAll}
            />
            <Label
              htmlFor="receivable-show-all"
              className="cursor-pointer text-sm font-medium leading-none text-foreground"
            >
              Show repaid
            </Label>
          </div>
          <span className="text-xs text-muted-foreground">
            {showAll ? "Pending and repaid" : "Outstanding only"}
          </span>
        </div>

        <Separator className="bg-border/60" />
      </CardHeader>

      <CardContent className="pb-6 pt-0">
        {visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/80 bg-muted/20 px-4 py-10 text-center">
            <p className="text-sm font-medium text-foreground">
              No outstanding loans
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Turn on{" "}
              <span className="font-medium text-foreground">Show repaid</span>
              {" "}
              to see settled loans.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border/70 bg-muted/25 shadow-none outline-none dark:bg-muted/20">
            <ul className="divide-y divide-border/50">
              {visible.map((r) => {
                const desc = (r.description ?? "").trim();
                return (
                  <li key={r.id}>
                    <div className="group flex flex-col gap-4 px-4 py-4 transition-colors hover:bg-muted/35 dark:hover:bg-muted/25 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                          <p className="text-base font-semibold leading-snug text-foreground sm:text-lg truncate max-w-[min(100%,20rem)]">
                            {privacyMode ? "••••••" : r.person || "Someone"}
                          </p>
                          <ReceivableStatusBadge
                            status={
                              r.status === "repaid" ? "repaid" : "pending"
                            }
                            privacy={privacyMode}
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
                          <Calendar
                            className="h-3.5 w-3.5 shrink-0 opacity-80"
                            aria-hidden
                          />
                          <span className="tabular-nums">
                            Lent{" "}
                            {format(
                              new Date(`${r.date}T12:00:00`),
                              "MMM d, yyyy",
                            )}
                          </span>
                        </div>
                        {desc !== "" && (
                          <p className="text-sm leading-snug text-muted-foreground line-clamp-2">
                            {privacyLabel(privacyMode, desc)}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-col gap-3 sm:items-end sm:text-right border-t border-border/40 pt-3 sm:border-0 sm:pt-0">
                        <p className="text-2xl font-bold tabular-nums tracking-tight text-primary sm:text-xl md:text-2xl">
                          {formatINRPrivacy(r.amount, privacyMode)}
                        </p>
                        {r.status !== "repaid" && (
                          <Button
                            type="button"
                            variant="success"
                            size="sm"
                            className="h-10 w-full min-w-[10rem] font-semibold shadow-sm sm:h-9 sm:w-auto"
                            disabled={repayingId === r.id}
                            onClick={() => {
                              void (async () => {
                                setRepayingId(r.id);
                                try {
                                  await onMarkRepaid(r.id);
                                } finally {
                                  setRepayingId(null);
                                }
                              })();
                            }}
                          >
                            {repayingId === r.id ? "Saving…" : "Mark repaid"}
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
