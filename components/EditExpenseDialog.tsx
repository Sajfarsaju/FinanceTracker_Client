"use client";

import React, { useEffect, useMemo, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DollarSign, Pencil } from "lucide-react";
import {
  DatePickerField,
  parseYmdToLocalDate,
} from "@/components/DatePickerField";
import { useToast } from "@/hooks/use-toast";
import { useCustomCategories } from "@/hooks/useCustomCategories";
import { CustomCategoryModal } from "@/components/CustomCategoryModal";
import { ExpenseCategoryCombobox } from "@/components/ExpenseCategoryCombobox";
import {
  expenseCategoryToSelectValue,
  filterDedupCustomExpenseCategories,
  getExpenseCategories,
  getExpenseTxnType,
  resolveExpenseCategoryDisplay,
  type ExpenseCategoryOption,
} from "@/utils/financeUtils";
import type { Expense, ExpenseTxnType } from "@/lib/types";
import {
  defaultGroupForBuiltinSubValue,
  inferGroupForExpense,
} from "@/lib/categoryGroups";

type EditKind = "expense" | "receivable";

interface EditExpenseDialogProps {
  expense: Expense | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (id: string, data: Omit<Expense, "id" | "user_id">) => Promise<void>;
}

export function EditExpenseDialog({
  expense,
  open,
  onOpenChange,
  onSave,
}: EditExpenseDialogProps) {
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [categoryGroup, setCategoryGroup] = useState("");
  const [person, setPerson] = useState("");
  const [editKind, setEditKind] = useState<EditKind>("expense");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState<Date>(() => new Date());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const { toast } = useToast();
  const {
    customCategories,
    customCategoryDefs,
    parentGroups,
    addCustomCategory,
    deleteCustomCategory,
  } = useCustomCategories();

  const effectiveParents =
    parentGroups?.length > 0 ? parentGroups : ["Other"];

  const baseType: ExpenseTxnType = expense
    ? getExpenseTxnType(expense)
    : "expense";
  const isTransfer = baseType === "transfer";

  const customsWithoutBuiltInDupes = filterDedupCustomExpenseCategories(
    customCategories,
  );

  const selectValueForExpense = expense
    ? expenseCategoryToSelectValue(expense.category)
    : "";

  const baseCategoryOptions: ExpenseCategoryOption[] = useMemo(() => {
    const gSel = categoryGroup.trim().toLowerCase();
    const builtins = getExpenseCategories().filter(
      (c) =>
        defaultGroupForBuiltinSubValue(c.value).toLowerCase() === gSel,
    );
    const customsFiltered = customsWithoutBuiltInDupes.filter((label) =>
      customCategoryDefs.some(
        (d) =>
          d.category === label &&
          String(d.categoryGroup ?? "")
            .trim()
            .toLowerCase() === gSel,
      ),
    );
    const customsOpts = customsFiltered.map((cat) => ({
      value: cat.toLowerCase(),
      label: cat,
      color: "expense-custom" as const,
    }));
    const filtered = [...builtins, ...customsOpts];
    if (filtered.length > 0) return filtered;

    /** Fallback: unknown/missing mapping — show all so user isn't blocked. */
    return [
      ...getExpenseCategories(),
      ...customsWithoutBuiltInDupes.map((cat) => ({
        value: cat.toLowerCase(),
        label: cat,
        color: "expense-custom" as const,
      })),
    ];
  }, [
    customsWithoutBuiltInDupes,
    categoryGroup,
    customCategoryDefs,
  ]);

  const allCategories = useMemo(() => {
    if (!expense || isTransfer || editKind !== "expense")
      return baseCategoryOptions;
    const has = baseCategoryOptions.some((o) => o.value === selectValueForExpense);
    if (has) return baseCategoryOptions;
    const { label } = resolveExpenseCategoryDisplay(expense.category);
    return [
      {
        value: selectValueForExpense,
        label,
        color: "expense-custom",
      },
      ...baseCategoryOptions,
    ];
  }, [
    baseCategoryOptions,
    expense,
    editKind,
    isTransfer,
    selectValueForExpense,
  ]);

  useEffect(() => {
    if (!open || !expense) return;
    setAmount(String(expense.amount));
    const t = getExpenseTxnType(expense);
    if (t === "transfer") {
      setCategory((expense.category ?? "").trim());
    } else {
      setCategory(expenseCategoryToSelectValue(expense.category));
    }
    const inferred =
      inferGroupForExpense(expense, customCategoryDefs) ??
      effectiveParents[0] ??
      "Other";
    const cg = String(expense.categoryGroup ?? "").trim();
    setCategoryGroup(cg || inferred);
    setPerson(expense.person?.trim() ?? "");
    setEditKind(t === "receivable" ? "receivable" : "expense");
    setDescription(expense.description ?? "");
    setDate(parseYmdToLocalDate(expense.date.slice(0, 10)));
  }, [open, expense, customCategoryDefs, effectiveParents]);

  /** After user picks a group, drop subcategory if it only belongs elsewhere. */
  const onExpenseGroupPick = (g: string) => {
    setCategoryGroup(g);
    if (!category.trim()) return;
    const customHit = customCategoryDefs.find(
      (d) => d.category.toLowerCase() === category.trim().toLowerCase(),
    );
    const fromCustom =
      customHit?.categoryGroup != null
        ? String(customHit.categoryGroup).trim().toLowerCase()
        : null;
    const fromBuilt =
      defaultGroupForBuiltinSubValue(category).trim().toLowerCase();
    const inferred = fromCustom ?? fromBuilt;
    if (
      inferred &&
      inferred !== g.trim().toLowerCase()
    )
      setCategory("");
  };

  useEffect(() => {
    const ok = effectiveParents.some(
      (p) => p.toLowerCase() === categoryGroup.trim().toLowerCase(),
    );
    if (!ok && open && !isTransfer && editKind === "expense") {
      setCategoryGroup(effectiveParents[0] ?? "Other");
    }
  }, [effectiveParents, categoryGroup, open, isTransfer, editKind]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expense) return;

    const amountNum = parseFloat(amount);
    if (!amount || Number.isNaN(amountNum) || amountNum < 0) {
      toast({
        title: "Invalid amount",
        description: "Enter a valid non-negative number.",
        variant: "destructive",
      });
      return;
    }

    if (!isTransfer && editKind === "expense" && !category) {
      toast({
        title: "Missing Information",
        description: "Please select a subcategory.",
        variant: "destructive",
      });
      return;
    }

    if (!isTransfer && editKind === "expense" && !categoryGroup.trim()) {
      toast({
        title: "Missing Information",
        description: "Please choose a group.",
        variant: "destructive",
      });
      return;
    }

    if (!isTransfer && editKind === "receivable" && !person.trim()) {
      toast({
        title: "Missing Information",
        description: "Please enter who borrowed the money.",
        variant: "destructive",
      });
      return;
    }

    if (isTransfer && !category.trim()) {
      toast({
        title: "Missing Information",
        description: "Please enter a category or label for this transfer.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const ymd =
        date.getFullYear() +
        "-" +
        String(date.getMonth() + 1).padStart(2, "0") +
        "-" +
        String(date.getDate()).padStart(2, "0");

      const desc = description.trim() === "" ? "" : description;

      if (isTransfer) {
        await onSave(expense.id, {
          amount: amountNum,
          category: category.trim(),
          categoryGroup: "Transfer",
          description: desc,
          date: ymd,
          type: "transfer",
          txnKind: "transfer",
          person: null,
          status: null,
        });
      } else if (editKind === "expense") {
        await onSave(expense.id, {
          amount: amountNum,
          category,
          categoryGroup: categoryGroup.trim(),
          description: desc,
          date: ymd,
          type: "expense",
          txnKind: "expense",
          person: null,
          status: null,
        });
      } else {
        const st =
          expense.status === "repaid" ? "repaid" : "pending";
        await onSave(expense.id, {
          amount: amountNum,
          category: "",
          description: desc,
          date: ymd,
          type: "receivable",
          txnKind: "receivable",
          person: person.trim(),
          status: st,
        });
      }
      onOpenChange(false);
    } catch {
      /* parent toasts errors; keep dialog open */
    } finally {
      setIsSubmitting(false);
    }
  };

  const title = !expense
    ? "Edit"
    : isTransfer
      ? "Edit transfer"
      : editKind === "receivable"
        ? "Edit lent money"
        : "Edit expense";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass border-primary/30 max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            <Pencil className="h-5 w-5 text-primary" aria-hidden />
            {title}
          </DialogTitle>
        </DialogHeader>

        {expense && (
          <form onSubmit={handleSubmit} className="space-y-5">
            {!isTransfer && (
              <div className="space-y-2">
                <Label className="font-medium text-foreground">Transaction type</Label>
                <ToggleGroup
                  type="single"
                  value={editKind}
                  onValueChange={(v) => {
                    if (v === "expense" || v === "receivable") setEditKind(v);
                  }}
                  className="grid w-full grid-cols-2 gap-2 rounded-lg border border-primary/25 bg-muted/20 p-1"
                  variant="outline"
                >
                  <ToggleGroupItem
                    value="expense"
                    className="flex-1 data-[state=on]:border-primary data-[state=on]:bg-primary/10"
                  >
                    Expense
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="receivable"
                    className="flex-1 data-[state=on]:border-accent data-[state=on]:bg-accent/10"
                  >
                    Lent money
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
            )}

            {!isTransfer && editKind === "expense" && (
              <div className="space-y-2">
                <Label htmlFor="edit-group" className="font-medium text-foreground">
                  Group <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={categoryGroup}
                  onValueChange={onExpenseGroupPick}
                >
                  <SelectTrigger
                    id="edit-group"
                    className="glass border-primary/30"
                  >
                    <SelectValue placeholder="Select group" />
                  </SelectTrigger>
                  <SelectContent className="glass border-primary/30">
                    {effectiveParents.map((g) => (
                      <SelectItem key={g} value={g}>
                        {g}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit-amount" className="font-medium text-foreground">
                  Amount
                </Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transform text-muted-foreground" />
                  <Input
                    id="edit-amount"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="glass border-primary/30 pl-10 focus-visible:ring-primary/50"
                  />
                </div>
              </div>

              {isTransfer ? (
                <div className="space-y-2">
                  <Label htmlFor="edit-transfer-label" className="font-medium text-foreground">
                    Label
                  </Label>
                  <Input
                    id="edit-transfer-label"
                    placeholder="Transfer description"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="glass border-primary/30 focus-visible:ring-primary/50"
                  />
                </div>
              ) : editKind === "expense" ? (
                <div className="space-y-2">
                  <Label htmlFor="edit-category" className="font-medium text-foreground">
                    Subcategory
                  </Label>
                  <ExpenseCategoryCombobox
                    id="edit-category"
                    value={category}
                    onChange={setCategory}
                    options={allCategories}
                    customCategoryLabels={customCategories}
                    onAddCustomClick={() => setShowCategoryModal(true)}
                    onDeleteCustomCategory={(label) => {
                      deleteCustomCategory(label);
                      setCategory("");
                    }}
                    triggerClassName="glass border-primary/30 focus-visible:ring-ring/50"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="edit-person" className="font-medium text-foreground">
                    Who borrowed it?
                  </Label>
                  <Input
                    id="edit-person"
                    value={person}
                    onChange={(e) => setPerson(e.target.value)}
                    className="glass border-primary/30 focus-visible:ring-primary/50"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-date" className="font-medium text-foreground">
                Date
              </Label>
              <DatePickerField
                id="edit-date"
                value={date}
                onChange={setDate}
                className="glass border-primary/30 focus-visible:ring-primary/50"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-description" className="font-medium text-foreground">
                Notes (optional)
              </Label>
              <Textarea
                id="edit-description"
                placeholder="Notes"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="glass resize-none border-primary/30 focus:border-primary focus:ring-primary/50"
                rows={3}
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" variant="electric" disabled={isSubmitting}>
                {isSubmitting ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        )}

        <CustomCategoryModal
          isOpen={showCategoryModal}
          parentGroups={effectiveParents}
          requireGroup={true}
          onClose={() => setShowCategoryModal(false)}
          onAdd={async (newCategory, group) => {
            const t = newCategory.trim();
            const gg = group?.trim();
            if (!t || !gg) return;
            await addCustomCategory(t, gg);
            setCategory(t.toLowerCase());
            setCategoryGroup(gg);
          }}
          type="category"
        />
      </DialogContent>
    </Dialog>
  );
}
