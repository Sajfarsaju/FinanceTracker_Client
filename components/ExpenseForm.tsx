import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Plus, DollarSign } from "lucide-react";
import {
  DatePickerField,
  parseYmdToLocalDate,
} from "@/components/DatePickerField";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useCustomCategories } from "@/hooks/useCustomCategories";
import { CustomCategoryModal } from "@/components/CustomCategoryModal";
import { ExpenseCategoryCombobox } from "@/components/ExpenseCategoryCombobox";
import {
  filterDedupCustomExpenseCategories,
  getExpenseCategories,
  type ExpenseCategoryOption,
} from "@/utils/financeUtils";
import type { CustomCategoryDef, Expense } from "@/lib/types";
import { ApiError } from "@/lib/api";
import { defaultGroupForBuiltinSubValue } from "@/lib/categoryGroups";

export type { Expense } from "@/lib/types";

type TxKind = "expense" | "receivable";

const LS_GROUP = "expenseForm_exp_group";

interface ExpenseFormProps {
  onAddExpense: (expense: Omit<Expense, "id">) => Promise<void>;
  parentGroups: string[];
  customCategoryDefs: CustomCategoryDef[];
  /** Refetch dashboard / profile after custom subcategory mutation */
  onCategoriesMutated?: () => void | Promise<void>;
  /** Open Manage Groups modal */
  onManageGroups?: () => void;
}

const LS_KIND = "expenseForm_txnKind";
const LS_EXP = {
  amount: "expenseForm_exp_amount",
  category: "expenseForm_exp_category",
  description: "expenseForm_exp_description",
  date: "expenseForm_exp_date",
} as const;
const LS_LENT = {
  amount: "expenseForm_lent_amount",
  person: "expenseForm_lent_person",
  description: "expenseForm_lent_description",
  date: "expenseForm_lent_date",
} as const;

const LEGACY_KEYS = [
  "expenseForm_amount",
  "expenseForm_category",
  "expenseForm_description",
  "expenseForm_date",
  "expenseForm_person",
] as const;

function loadLs(key: string, fallback = ""): string {
  if (typeof window === "undefined") return fallback;
  return localStorage.getItem(key) ?? fallback;
}

function loadLsDate(storageKey: string): Date {
  if (typeof window === "undefined") return new Date();
  const saved = localStorage.getItem(storageKey);
  return saved ? parseYmdToLocalDate(saved.slice(0, 10)) : new Date();
}

/** One-time migration from unified draft keys → split expense / lent storage. */
function migrateLegacyFormStorage() {
  if (typeof window === "undefined") return;
  if (localStorage.getItem("expenseForm_drafts_migrated") === "1") return;

  try {
    /**
     * Avoid any runtime issues with module hot-reload by using raw keys here
     * (these keys are stable, and the migration should never crash the page).
     */
    const EXP_AMOUNT_KEY = "expenseForm_exp_amount";
    const EXP_CATEGORY_KEY = "expenseForm_exp_category";
    const EXP_DESC_KEY = "expenseForm_exp_description";
    const EXP_DATE_KEY = "expenseForm_exp_date";
    const LENT_AMOUNT_KEY = "expenseForm_lent_amount";
    const LENT_PERSON_KEY = "expenseForm_lent_person";
    const LENT_DESC_KEY = "expenseForm_lent_description";
    const LENT_DATE_KEY = "expenseForm_lent_date";

    const hasSplit =
      localStorage.getItem(EXP_AMOUNT_KEY) || localStorage.getItem(LENT_AMOUNT_KEY);

    const legacyAmt = localStorage.getItem("expenseForm_amount");
    if (!hasSplit && legacyAmt != null && legacyAmt !== "") {
      localStorage.setItem(EXP_AMOUNT_KEY, legacyAmt);
      localStorage.setItem(LENT_AMOUNT_KEY, legacyAmt);
    }
    const ld = localStorage.getItem("expenseForm_description");
    if (!hasSplit && ld != null) {
      localStorage.setItem(EXP_DESC_KEY, ld);
      localStorage.setItem(LENT_DESC_KEY, ld);
    }
    const ltd = localStorage.getItem("expenseForm_date");
    if (!hasSplit && ltd) {
      localStorage.setItem(EXP_DATE_KEY, ltd);
      localStorage.setItem(LENT_DATE_KEY, ltd);
    }
    const lc = localStorage.getItem("expenseForm_category");
    if (!hasSplit && lc != null) {
      localStorage.setItem(EXP_CATEGORY_KEY, lc);
    }
    const lp = localStorage.getItem("expenseForm_person");
    if (!hasSplit && lp != null) {
      localStorage.setItem(LENT_PERSON_KEY, lp);
    }

    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem("expenseForm_drafts_migrated", "1");
  } catch (e) {
    console.warn("Failed to migrate legacy expense form drafts", e);
  }
}

function groupForStoredSubcategory(
  cat: string,
  defs: CustomCategoryDef[],
): string | null {
  const c = cat.trim().toLowerCase();
  if (!c) return null;
  const hit = defs.find(
    (d) => String((d as any).category ?? "").trim().toLowerCase() === c,
  );
  if (hit?.categoryGroup) return hit.categoryGroup;
  return defaultGroupForBuiltinSubValue(cat);
}

export function ExpenseForm({
  onAddExpense,
  parentGroups,
  customCategoryDefs,
  onCategoriesMutated,
  onManageGroups,
}: ExpenseFormProps) {
  const migrationDone = useRef(false);
  useEffect(() => {
    if (migrationDone.current) return;
    migrationDone.current = true;
    migrateLegacyFormStorage();
  }, []);

  const effectiveParents =
    parentGroups?.length > 0 ? parentGroups : ["Other"];

  const [txnKind, setTxnKind] = useState<TxKind>(() => {
    if (typeof window === "undefined") return "expense";
    return loadLs(LS_KIND) === "receivable" ? "receivable" : "expense";
  });

  const [expGroup, setExpGroup] = useState(() =>
    loadLs(
      LS_GROUP,
      effectiveParents[0] ?? "Food",
    ),
  );

  useEffect(() => {
    const ok = effectiveParents.some(
      (p) => p.toLowerCase() === expGroup.trim().toLowerCase(),
    );
    if (!ok) setExpGroup(effectiveParents[0] ?? "Food");
  }, [effectiveParents]);

  const [expAmount, setExpAmount] = useState(() => loadLs(LS_EXP.amount));
  const [expCategory, setExpCategory] = useState(() =>
    loadLs(LS_EXP.category),
  );
  const [expDescription, setExpDescription] = useState(() =>
    loadLs(LS_EXP.description),
  );
  const [expDate, setExpDate] = useState<Date>(() =>
    loadLsDate(LS_EXP.date),
  );

  const [lentAmount, setLentAmount] = useState(() =>
    loadLs(LS_LENT.amount),
  );
  const [lentPerson, setLentPerson] = useState(() =>
    loadLs(LS_LENT.person),
  );
  const [lentDescription, setLentDescription] = useState(() =>
    loadLs(LS_LENT.description),
  );
  const [lentDate, setLentDate] = useState<Date>(() =>
    loadLsDate(LS_LENT.date),
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const { toast } = useToast();
  const { customCategories, addCustomCategory, deleteCustomCategory } =
    useCustomCategories();

  useEffect(() => {
    if (!expCategory.trim()) return;
    const g = groupForStoredSubcategory(expCategory, customCategoryDefs);
    if (!g) return;
    if (g.toLowerCase() !== expGroup.trim().toLowerCase()) setExpCategory("");
  }, [expGroup, customCategoryDefs, expCategory]);

  const filteredExpenseOptions = useMemo((): ExpenseCategoryOption[] => {
    const gSel = expGroup.trim().toLowerCase();
    const builtins = getExpenseCategories().filter(
      (c) => defaultGroupForBuiltinSubValue(c.value).toLowerCase() === gSel,
    );
    const customsFiltered = filterDedupCustomExpenseCategories(
      customCategories,
    ).filter((label) =>
      customCategoryDefs.some(
        (d) =>
          String((d as any).category ?? "").trim() === label &&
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

    /** Fallback: if group mapping is missing/unknown, don't block submission UX. */
    const allBuiltins = getExpenseCategories();
    const allCustoms = filterDedupCustomExpenseCategories(customCategories).map(
      (cat) => ({
        value: cat.toLowerCase(),
        label: cat,
        color: "expense-custom" as const,
      }),
    );
    return [...allBuiltins, ...allCustoms];
  }, [expGroup, customCategories, customCategoryDefs]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(LS_KIND, txnKind);
    localStorage.setItem(LS_GROUP, expGroup);
    localStorage.setItem(LS_EXP.amount, expAmount);
    localStorage.setItem(LS_EXP.category, expCategory);
    localStorage.setItem(LS_EXP.description, expDescription);
    localStorage.setItem(LS_EXP.date, format(expDate, "yyyy-MM-dd"));
    localStorage.setItem(LS_LENT.amount, lentAmount);
    localStorage.setItem(LS_LENT.person, lentPerson);
    localStorage.setItem(LS_LENT.description, lentDescription);
    localStorage.setItem(LS_LENT.date, format(lentDate, "yyyy-MM-dd"));
  }, [
    txnKind,
    expGroup,
    expAmount,
    expCategory,
    expDescription,
    expDate,
    lentAmount,
    lentPerson,
    lentDescription,
    lentDate,
  ]);

  const clearExpenseDraft = () => {
    setExpAmount("");
    setExpCategory("");
    setExpDescription("");
    setExpDate(new Date());
    setExpGroup(effectiveParents[0] ?? "Food");
    if (typeof window !== "undefined") {
      Object.values(LS_EXP).forEach((k) => localStorage.removeItem(k));
      localStorage.removeItem(LS_GROUP);
    }
  };

  const clearLentDraft = () => {
    setLentAmount("");
    setLentPerson("");
    setLentDescription("");
    setLentDate(new Date());
    if (typeof window !== "undefined") {
      Object.values(LS_LENT).forEach((k) => localStorage.removeItem(k));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const amountRaw = txnKind === "expense" ? expAmount : lentAmount;
    if (!amountRaw) {
      toast({
        title: "Missing Information",
        description: "Please enter an amount.",
        variant: "destructive",
      });
      return;
    }

    if (txnKind === "expense" && !expCategory) {
      toast({
        title: "Missing Information",
        description: "Please select a subcategory.",
        variant: "destructive",
      });
      return;
    }

    if (txnKind === "expense" && !expGroup.trim()) {
      toast({
        title: "Missing Information",
        description: "Please choose a category group.",
        variant: "destructive",
      });
      return;
    }

    if (txnKind === "receivable" && !lentPerson.trim()) {
      toast({
        title: "Missing Information",
        description: "Please enter who borrowed the money.",
        variant: "destructive",
      });
      return;
    }

    const amtNum = Number.parseFloat(amountRaw);
    if (!Number.isFinite(amtNum) || amtNum < 0) {
      toast({
        title: "Invalid amount",
        description: "Enter a valid amount.",
        variant: "destructive",
      });
      return;
    }

    const activeDate = txnKind === "expense" ? expDate : lentDate;
    const ymd =
      activeDate.getFullYear() +
      "-" +
      String(activeDate.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(activeDate.getDate()).padStart(2, "0");

    setIsSubmitting(true);

    try {
      if (txnKind === "expense") {
        await onAddExpense({
          amount: amtNum,
          categoryGroup: expGroup.trim(),
          category: expCategory,
          description: expDescription,
          date: ymd,
          type: "expense",
          txnKind: "expense",
          person: null,
          status: null,
        });
        clearExpenseDraft();
        toast({
          title: "Expense Added! 💰",
          description: `₹${amountRaw} expense recorded successfully.`,
          className: "bg-success text-success-foreground glow-success",
        });
      } else {
        const personName = lentPerson.trim();
        await onAddExpense({
          amount: amtNum,
          category: "",
          description: lentDescription,
          date: ymd,
          type: "receivable",
          txnKind: "receivable",
          person: personName,
          borrower: personName,
          status: "pending",
        });
        clearLentDraft();
        toast({
          title: "Recorded!",
          description: `You'll get back ₹${amountRaw} from ${personName}.`,
          className: "bg-success text-success-foreground glow-success",
        });
      }
    } catch (err) {
      toast({
        title: "Error",
        description:
          err instanceof ApiError
            ? err.message
            : "Failed to save. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const amountDisplay = txnKind === "expense" ? expAmount : lentAmount;
  const setAmountDisplay = txnKind === "expense" ? setExpAmount : setLentAmount;

  const descriptionDisplay =
    txnKind === "expense" ? expDescription : lentDescription;
  const setDescriptionDisplay =
    txnKind === "expense" ? setExpDescription : setLentDescription;

  const dateDisplay = txnKind === "expense" ? expDate : lentDate;
  const setDateDisplay = txnKind === "expense" ? setExpDate : setLentDate;

  return (
    <Card className="glass border-primary/20 animate-slide-up">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
          Add New Expense
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label className="text-foreground font-medium">
              Transaction type
            </Label>
            <ToggleGroup
              type="single"
              value={txnKind}
              onValueChange={(v) => {
                if (v === "expense" || v === "receivable") setTxnKind(v);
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
            <p className="text-xs text-muted-foreground">
              Expense and lent money drafts are saved separately — switching
              tabs won&apos;t mix fields.
            </p>
          </div>

          {txnKind === "expense" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="exp-group" className="text-foreground font-medium">
                  Group <span className="text-destructive">*</span>
                </Label>
                {onManageGroups && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                    onClick={onManageGroups}
                  >
                    Manage groups
                  </Button>
                )}
              </div>
              <Select value={expGroup} onValueChange={setExpGroup}>
                <SelectTrigger
                  id="exp-group"
                  className="glass border-primary/30 focus:ring-primary/50"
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label
                htmlFor={
                  txnKind === "expense" ? "exp-amount" : "lent-amount"
                }
                className="text-foreground font-medium"
              >
                Amount
              </Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id={txnKind === "expense" ? "exp-amount" : "lent-amount"}
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={amountDisplay}
                  onChange={(e) => setAmountDisplay(e.target.value)}
                  className="pl-10 glass border-primary/30 focus:border-primary focus:ring-primary/50 transition-smooth"
                />
              </div>
            </div>

            {txnKind === "expense" ? (
              <div className="space-y-2">
                <Label
                  htmlFor="category"
                  className="text-foreground font-medium"
                >
                  Subcategory
                </Label>
                <ExpenseCategoryCombobox
                  id="category"
                  value={expCategory}
                  onChange={setExpCategory}
                  options={filteredExpenseOptions}
                  customCategoryLabels={customCategories}
                  onAddCustomClick={() => setShowCategoryModal(true)}
                  onDeleteCustomCategory={(label) => {
                    deleteCustomCategory(label);
                    setExpCategory("");
                  }}
                  triggerClassName="border-primary/30 focus:border-primary focus-visible:ring-2 focus-visible:ring-ring/50 transition-smooth"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="person" className="text-foreground font-medium">
                  Who borrowed it?
                </Label>
                <Input
                  id="person"
                  placeholder="Borrower name"
                  value={lentPerson}
                  onChange={(e) => setLentPerson(e.target.value)}
                  className="glass border-primary/30 focus:border-primary focus:ring-primary/50 transition-smooth"
                />
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label
              htmlFor={txnKind === "expense" ? "exp-date" : "lent-date"}
              className="text-foreground font-medium"
            >
              Date
            </Label>
            <DatePickerField
              id={txnKind === "expense" ? "exp-date" : "lent-date"}
              value={dateDisplay}
              onChange={setDateDisplay}
              className="glass border-primary/30 focus-visible:ring-primary/50 transition-smooth"
            />
          </div>

          <div className="space-y-2">
            <Label
              htmlFor={txnKind === "expense" ? "exp-notes" : "lent-notes"}
              className="text-foreground font-medium"
            >
              Notes (Optional)
            </Label>
            <Textarea
              id={txnKind === "expense" ? "exp-notes" : "lent-notes"}
              placeholder={
                txnKind === "expense"
                  ? "What did you spend on?"
                  : "Loan note (optional)"
              }
              value={descriptionDisplay}
              onChange={(e) => setDescriptionDisplay(e.target.value)}
              className="glass border-primary/30 focus:border-primary focus:ring-primary/50 transition-smooth resize-none"
              rows={3}
            />
          </div>

          <Button
            type="submit"
            variant="electric"
            size="lg"
            className="w-full animate-pulse-glow"
            disabled={isSubmitting}
          >
            <Plus className="mr-2 h-5 w-5" />
            {isSubmitting
              ? "Saving..."
              : txnKind === "expense"
                ? "Add Expense"
                : "Record Lent Money"}
          </Button>
        </form>

        <CustomCategoryModal
          isOpen={showCategoryModal}
          parentGroups={effectiveParents}
          requireGroup={true}
          onClose={() => setShowCategoryModal(false)}
          onAdd={async (name, group) => {
            const t = name.trim();
            if (!t || !group?.trim()) return;
            await addCustomCategory(t, group.trim());
            setExpCategory(t.toLowerCase());
            setExpGroup(group.trim());
            await onCategoriesMutated?.();
          }}
          type="category"
        />
      </CardContent>
    </Card>
  );
}
