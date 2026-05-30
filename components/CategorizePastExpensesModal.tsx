"use client";

import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Expense } from "@/lib/types";
import { filterSpendingExpenses, resolveExpenseCategoryDisplay } from "@/utils/financeUtils";
import { bulkAssignExpenseGroups, ApiError } from "@/lib/api";
import { toast } from "react-toastify";
import { Tags } from "lucide-react";

function needsPastCategorization(e: Pick<Expense, "categoryGroup">): boolean {
  const cg = e.categoryGroup;
  if (cg == null || String(cg).trim() === "") return true;
  if (String(cg).trim().toLowerCase() === "other") return true;
  return false;
}

interface Row {
  /** Exact category string on documents (preserve for API) */
  categoryRaw: string;
  displayLabel: string;
}

export function buildCategorizeRows(expenses: Expense[]): Row[] {
  const spending = filterSpendingExpenses(expenses).filter((e) =>
    needsPastCategorization(e),
  );
  const map = new Map<string, string>();
  for (const e of spending) {
    const raw = String(e.category ?? "").normalize("NFKC").trim();
    if (!raw) continue;
    if (!map.has(raw)) {
      map.set(raw, resolveExpenseCategoryDisplay(raw).label);
    }
  }
  return [...map.entries()]
    .map(([categoryRaw, displayLabel]) => ({ categoryRaw, displayLabel }))
    .sort((a, b) => a.displayLabel.localeCompare(b.displayLabel));
}

interface CategorizePastExpensesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expenses: Expense[];
  parentGroups: string[];
  onSuccess: () => void | Promise<void>;
}

export function CategorizePastExpensesModal({
  open,
  onOpenChange,
  expenses,
  parentGroups,
  onSuccess,
}: CategorizePastExpensesModalProps) {
  const rows = useMemo(() => buildCategorizeRows(expenses), [expenses]);
  const parents = parentGroups?.length ? parentGroups : ["Other"];

  const [assignByRaw, setAssignByRaw] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const incomplete = rows.some((r) => !assignByRaw[r.categoryRaw]?.trim());

  const handleConfirm = async () => {
    if (rows.length === 0) return;
    if (incomplete) {
      toast.error("Pick a group for each subcategory row.");
      return;
    }

    const assignments = rows.map((r) => ({
      category: r.categoryRaw,
      group: assignByRaw[r.categoryRaw]!.trim(),
    }));

    setSubmitting(true);
    try {
      const out = await bulkAssignExpenseGroups(assignments);
      toast.success(
        `Updated ${out.modifiedCount} expense row${out.modifiedCount === 1 ? "" : "s"}.`,
      );
      await onSuccess();
      onOpenChange(false);
    } catch (e) {
      toast.error(
        e instanceof ApiError ? e.message : "Bulk update failed.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass max-h-[min(92vh,800px)] max-w-2xl overflow-y-auto border-primary/30">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            <Tags className="h-5 w-5 text-primary" aria-hidden />
            Categorize past expenses
          </DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          These subcategories come from expenses with no group yet or grouped as
          &quot;Other&quot;. Choose the correct parent group for each; matching
          rows will be updated together.
        </p>

        {rows.length === 0 ? (
          <p className="rounded-lg border border-dashed border-muted-foreground/40 py-10 text-center text-sm text-muted-foreground">
            Nothing to categorize.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border/60">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/30">
                  <th className="px-3 py-2 text-left font-semibold">
                    Subcategory
                  </th>
                  <th className="px-3 py-2 text-left font-semibold">Group</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.categoryRaw} className="border-b border-border/40">
                    <td className="px-3 py-2 align-middle">
                      {r.displayLabel}
                    </td>
                    <td className="px-3 py-2 align-middle">
                      <Select
                        value={assignByRaw[r.categoryRaw] ?? ""}
                        onValueChange={(v) =>
                          setAssignByRaw((prev) => ({
                            ...prev,
                            [r.categoryRaw]: v,
                          }))
                        }
                      >
                        <SelectTrigger
                          id={`group-${encodeURIComponent(r.categoryRaw)}`}
                          className="max-w-[220px]"
                        >
                          <SelectValue placeholder="Select group" />
                        </SelectTrigger>
                        <SelectContent>
                          {parents.map((g) => (
                            <SelectItem key={g} value={g}>
                              {g}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="electric"
            disabled={rows.length === 0 || incomplete || submitting}
            onClick={() => void handleConfirm()}
          >
            {submitting ? "Applying…" : "Apply to expenses"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
