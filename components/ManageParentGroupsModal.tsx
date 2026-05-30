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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEFAULT_PARENT_GROUPS, MAX_PARENT_GROUPS } from "@/lib/categoryGroups";
import { useCustomCategories } from "@/hooks/useCustomCategories";
import { ApiError } from "@/lib/api";
import { toast } from "react-toastify";
import { Trash2, FolderKanban } from "lucide-react";
import type { Expense } from "@/lib/types";
import { getExpenseTxnType } from "@/utils/financeUtils";

function countExpenseUsesGroup(
  expenses: Expense[],
  groupName: string,
): number {
  const g = groupName.trim().toLowerCase();
  return expenses.filter(
    (e) =>
      String(e.txnKind ?? e.type ?? getExpenseTxnType(e)) === "expense" &&
      String(e.categoryGroup ?? "")
        .trim()
        .toLowerCase() === g,
  ).length;
}

interface ManageParentGroupsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dashboardParentGroups: string[];
  /** Spending rows — used only for delete preview counts */
  expenses: Expense[];
  onProfileChanged?: () => void | Promise<void>;
}

export function ManageParentGroupsModal({
  open,
  onOpenChange,
  dashboardParentGroups,
  expenses,
  onProfileChanged,
}: ManageParentGroupsModalProps) {
  const { setParentGroupsList, MAX_PARENT_GROUPS: maxG } =
    useCustomCategories();
  const [newGroup, setNewGroup] = useState("");
  const [busy, setBusy] = useState(false);

  const ordered = useMemo(() => {
    const list =
      dashboardParentGroups?.length > 0
        ? [...dashboardParentGroups]
        : [...DEFAULT_PARENT_GROUPS];
    return [...new Set(list)];
  }, [dashboardParentGroups]);

  const canAddMore = ordered.length < maxG;

  const handleRemove = async (name: string) => {
    const n = countExpenseUsesGroup(expenses, name);
    if (n > 0) {
      toast.error(
        `Cannot delete — ${n} expense${n === 1 ? "" : "s"} use this group. Reassign them first.`,
      );
      return;
    }
    const next = ordered.filter((g) => g !== name);
    if (next.length === 0) {
      toast.error("Keep at least one group.");
      return;
    }
    setBusy(true);
    try {
      await setParentGroupsList(next);
      await onProfileChanged?.();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Failed to update groups");
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async () => {
    const t = newGroup.trim();
    if (!t) return;
    if (!canAddMore) {
      toast.error(`Maximum ${MAX_PARENT_GROUPS} groups (built-in + custom).`);
      return;
    }
    if (
      ordered.some((g) => g.trim().toLowerCase() === t.toLowerCase())
    ) {
      toast.error("Group already exists.");
      return;
    }
    setBusy(true);
    try {
      await setParentGroupsList([...ordered, t]);
      setNewGroup("");
      await onProfileChanged?.();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Failed to add group");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass max-h-[min(90vh,720px)] max-w-lg overflow-y-auto border-primary/30">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            <FolderKanban className="h-5 w-5 text-primary" aria-hidden />
            Manage groups
          </DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          Up to {maxG} parent groups total ({ordered.length}/{maxG} used).
          Removing a group is blocked while any expense references it as its
          group.
        </p>

        <ul className="max-h-[40vh] space-y-2 overflow-y-auto rounded-lg border border-border/60 bg-muted/20 p-2">
          {ordered.map((g) => {
            const n = countExpenseUsesGroup(expenses, g);
            return (
              <li
                key={g}
                className="flex items-center justify-between gap-2 rounded-md border border-transparent bg-background/70 px-2 py-1.5"
              >
                <span className="min-w-0 truncate font-medium">{g}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                  disabled={busy}
                  aria-label={`Delete group ${g}`}
                  title={
                    n > 0
                      ? `${n} expense(s) — reassign before delete`
                      : "Remove group"
                  }
                  onClick={() => void handleRemove(g)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            );
          })}
        </ul>

        <div className="space-y-2 border-t border-border/50 pt-4">
          <Label htmlFor="new-parent-group-name">Add group</Label>
          <div className="flex gap-2">
            <Input
              id="new-parent-group-name"
              value={newGroup}
              onChange={(e) => setNewGroup(e.target.value)}
              placeholder="New parent group name"
              disabled={!canAddMore || busy}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleAdd();
                }
              }}
            />
            <Button
              type="button"
              variant="secondary"
              disabled={!canAddMore || busy || !newGroup.trim()}
              onClick={() => void handleAdd()}
            >
              Add
            </Button>
          </div>
          {!canAddMore && (
            <p className="text-xs text-destructive">
              Maximum {maxG} groups reached.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
