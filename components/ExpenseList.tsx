"use client";

import React, { useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Trash2, Calendar, Pencil, Search, X } from 'lucide-react';
import { FaRupeeSign } from 'react-icons/fa';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { format } from 'date-fns';
import type { Expense } from '@/lib/types';
import {
  resolveExpenseCategoryDisplay,
  groupExpensesByCycle,
  getCyclePeriod,
  cyclePeriodToYmd,
  normalizeCycleStartDay,
} from '@/utils/financeUtils';
import { formatINRPrivacy, privacyLabel } from '@/utils/privacyDisplay';
import { usePrivacyMode } from '@/hooks/usePrivacyMode';
import { cn } from '@/lib/utils';
import { EditExpenseDialog } from '@/components/EditExpenseDialog';

interface ExpenseListProps {
  expenses: Expense[];
  cycleStartDay?: number;
  onDeleteExpense: (id: string) => void;
  onUpdateExpense: (id: string, data: Omit<Expense, 'id' | 'user_id'>) => Promise<void>;
}

const ACCORDION_MONTHS_STORAGE_KEY = 'finance_expenseList_accordionOpenMonths';
const EXPENSE_DATE_SORT_STORAGE_KEY = 'finance_expenseList_expenseDateSort';

/** Sort within each month accordion (date string is yyyy-mm-dd — lexical compare matches chronological). */
type ExpenseWithinMonthSort = 'date-desc' | 'date-asc';

function readStoredDateSort(): ExpenseWithinMonthSort {
  if (typeof window === 'undefined') return 'date-desc';
  try {
    const raw = localStorage.getItem(EXPENSE_DATE_SORT_STORAGE_KEY)?.trim();
    if (raw === 'date-desc' || raw === 'date-asc') return raw;
  } catch {
    /* ignore */
  }
  return 'date-desc';
}

function compareExpensesWithinMonth(
  a: Expense,
  b: Expense,
  order: 'desc' | 'asc',
): number {
  const da = String(a.date ?? '').slice(0, 10);
  const db = String(b.date ?? '').slice(0, 10);
  const cmp = da.localeCompare(db);
  if (cmp !== 0) return order === 'desc' ? -cmp : cmp;
  return order === 'desc' ? b.id.localeCompare(a.id) : a.id.localeCompare(b.id);
}

function readStoredOpenMonths(validKeys: string[]): string[] | null {
  if (typeof window === 'undefined' || validKeys.length === 0) return null;
  try {
    const raw = localStorage.getItem(ACCORDION_MONTHS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as string[];
    const v = parsed.filter((k) => validKeys.includes(k));
    return v.length > 0 ? v : null;
  } catch {
    return null;
  }
}

function defaultOpenMonthsForKeys(keys: string[], cycleStartDay: number): string[] {
  if (keys.length === 0) return [];
  const currentKey = cyclePeriodToYmd(
    getCyclePeriod(new Date(), normalizeCycleStartDay(cycleStartDay)).start,
  );
  const stored = readStoredOpenMonths(keys);
  if (stored) return stored;
  return keys.includes(currentKey) ? [currentKey] : [keys[0]];
}

function normalizeSearchQuery(q: string): string {
  try {
    return String(q)
      .normalize('NFKC')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .trim()
      .toLowerCase();
  } catch {
    return String(q).trim().toLowerCase();
  }
}

/** Multi-word queries: each token must appear somewhere in searchable text. */
function expenseMatchesSearch(expense: Expense, rawQuery: string): boolean {
  const q = normalizeSearchQuery(rawQuery);
  if (!q) return true;
  const parts = q.split(/\s+/).filter(Boolean);
  const rawCat = String(expense.category ?? '').toLowerCase();
  const disp = resolveExpenseCategoryDisplay(expense.category).label.toLowerCase();
  const desc = String(expense.description ?? '').toLowerCase();
  const amt = String(expense.amount);
  const amtFixed = expense.amount.toFixed(2);
  const amtInt =
    expense.amount % 1 === 0 ? String(Math.round(expense.amount)) : '';
  const iso = String(expense.date).toLowerCase();
  let short = '';
  let longMonth = '';
  let dayMonth = '';
  try {
    const d = new Date(`${expense.date}T12:00:00`);
    short = format(d, 'MMM d yyyy').toLowerCase();
    longMonth = format(d, 'MMMM yyyy').toLowerCase();
    dayMonth = format(d, 'MMM d').toLowerCase();
  } catch {
    /* ignore invalid dates */
  }
  const hay = [
    rawCat,
    disp,
    desc,
    amt,
    amtFixed,
    amtInt,
    iso,
    short,
    longMonth,
    dayMonth,
  ].join(' ');
  return parts.every((p) => hay.includes(p));
}

function expenseRowPropsEqual(
  a: {
    expense: Expense;
    onDeleteExpense: (id: string) => void;
    onEditExpense: (expense: Expense) => void;
    privacyMode: boolean;
  },
  b: typeof a,
) {
  return (
    a.expense.id === b.expense.id &&
    a.expense.amount === b.expense.amount &&
    a.expense.category === b.expense.category &&
    a.expense.description === b.expense.description &&
    a.expense.date === b.expense.date &&
    a.expense.type === b.expense.type &&
    a.expense.person === b.expense.person &&
    a.expense.status === b.expense.status &&
    a.privacyMode === b.privacyMode
  );
}

const ExpenseRow = React.memo(function ExpenseRow({
  expense,
  onDeleteExpense,
  onEditExpense,
  privacyMode,
}: {
  expense: Expense;
  onDeleteExpense: (id: string) => void;
  onEditExpense: (expense: Expense) => void;
  privacyMode: boolean;
}) {
  const categoryInfo = resolveExpenseCategoryDisplay(expense.category);
  const groupLabel = String(expense.categoryGroup ?? "").trim() || "Unassigned";

  return (
    <div className="group rounded-lg border border-primary/15 bg-muted/35 p-4 shadow-none hover:border-primary/35 hover:bg-muted/45 transition-colors duration-150 dark:bg-muted/20 dark:hover:bg-muted/30">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2 sm:items-center sm:gap-x-3 sm:gap-y-0">
            <div className="flex min-w-0 items-center justify-start sm:min-h-9">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Badge
                  variant="secondary"
                  className="max-w-full truncate bg-muted/60 text-foreground/85"
                  title={privacyMode ? undefined : groupLabel}
                >
                  <span className="truncate">
                    {privacyLabel(privacyMode, groupLabel)}
                  </span>
                </Badge>
                <Badge
                  variant="outline"
                  className={`${categoryInfo.color} max-w-full truncate border-current bg-current/10 hover:bg-current/20 transition-colors`}
                  title={privacyMode ? undefined : expense.category}
                >
                  <span className="truncate">
                    {privacyLabel(privacyMode, categoryInfo.label)}
                  </span>
                </Badge>
              </div>
            </div>
            <div className="flex w-full min-w-0 items-center gap-1.5 text-sm leading-snug text-muted-foreground justify-start sm:justify-end sm:text-right">
              <Calendar className="h-3 w-3 shrink-0 text-muted-foreground/90" aria-hidden />
              <span className="min-w-0 whitespace-nowrap tabular-nums sm:truncate">
                {format(new Date(expense.date + 'T12:00:00'), 'MMM dd, yyyy')}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-primary">
                {formatINRPrivacy(expense.amount, privacyMode)}
              </p>
              {expense.description && (
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                  {privacyMode ? "••••" : expense.description}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-0.5 sm:flex-row sm:items-start">
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              onEditExpense(expense);
            }}
            className="opacity-0 group-hover:opacity-100 transition-opacity hover:bg-primary/15 hover:text-primary"
            aria-label="Edit expense"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteExpense(expense.id);
            }}
            className="opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive/20 hover:text-destructive hover:scale-100"
            aria-label="Delete expense"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}, expenseRowPropsEqual);

export function ExpenseList({
  expenses,
  cycleStartDay = 1,
  onDeleteExpense,
  onUpdateExpense,
}: ExpenseListProps) {
  const { privacyMode } = usePrivacyMode();
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [withinMonthSort, setWithinMonthSort] =
    useState<ExpenseWithinMonthSort>('date-desc');

  useEffect(() => {
    setWithinMonthSort(readStoredDateSort());
  }, []);

  useEffect(() => {
    if (privacyMode) setSearchQuery('');
  }, [privacyMode]);

  const filteredExpenses = useMemo(() => {
    if (privacyMode) return expenses;
    return expenses.filter((e) => expenseMatchesSearch(e, searchQuery));
  }, [expenses, searchQuery, privacyMode]);

  const cs = normalizeCycleStartDay(cycleStartDay);

  const { groupedByMonth, monthKeysDesc, cycleLabels } = useMemo(() => {
    const groups = groupExpensesByCycle(filteredExpenses, cs);
    const grouped: Record<string, Expense[]> = {};
    const labels: Record<string, string> = {};
    const dir = withinMonthSort === 'date-desc' ? 'desc' : 'asc';
    for (const g of groups) {
      grouped[g.key] = [...g.expenses].sort((a, b) =>
        compareExpensesWithinMonth(a, b, dir),
      );
      labels[g.key] = g.label;
    }
    const keys = groups.map((g) => g.key);
    return { groupedByMonth: grouped, monthKeysDesc: keys, cycleLabels: labels };
  }, [filteredExpenses, withinMonthSort, cs]);

  const prevMonthSigRef = useRef<string | null>(null);
  const [openMonths, setOpenMonths] = useState<string[]>([]);

  useLayoutEffect(() => {
    const sig = monthKeysDesc.join('|');
    const prevSig = prevMonthSigRef.current;
    prevMonthSigRef.current = sig;

    setOpenMonths((prev) => {
      const cleaned = prev.filter((k) => monthKeysDesc.includes(k));
      if (cleaned.length > 0) return cleaned;

      if (prevSig === null || sig !== prevSig) {
        return defaultOpenMonthsForKeys(monthKeysDesc, cs);
      }

      return [];
    });
  }, [monthKeysDesc, cs]);

  useEffect(() => {
    try {
      localStorage.setItem(ACCORDION_MONTHS_STORAGE_KEY, JSON.stringify(openMonths));
    } catch {
      /* ignore quota / privacy mode */
    }
  }, [openMonths]);

  if (expenses.length === 0) {
    return (
      <Card className="glass border-primary/20 animate-slide-up">
        <CardContent className="text-center py-12">
          <FaRupeeSign className="mx-auto h-16 w-16 text-muted-foreground mb-4 animate-float" />
          <h3 className="text-xl font-semibold text-foreground mb-2">No spending records yet</h3>
          <p className="text-muted-foreground">
            Add an expense above, or recorded lent money—those appear under &quot;You&apos;re owed&quot; and aren&apos;t shown here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
    <EditExpenseDialog
      expense={editingExpense}
      open={editingExpense !== null}
      onOpenChange={(next) => {
        if (!next) setEditingExpense(null);
      }}
      onSave={onUpdateExpense}
    />
    <Card className="glass border-primary/20 animate-slide-up">
      <CardHeader>
        <CardTitle className="text-xl font-bold text-foreground flex items-center gap-2">
          <FaRupeeSign className="h-5 w-5 text-primary" />
          Spending by period
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Expand a billing period to see transactions. Multiple periods can stay open. Rows in each period are
          sorted by date ({withinMonthSort === 'date-desc' ? 'newest first' : 'oldest first'}).
          {!privacyMode && ' Filter with search below.'}
        </p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="relative min-w-0 flex-1">
            <Label htmlFor="expense-list-search" className="sr-only">
              Search expenses
            </Label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              id="expense-list-search"
              type="search"
              aria-label="Search expenses"
              className={cn(
                'glass border-primary/25 bg-background/80 pl-9 pr-9 text-sm',
                privacyMode && 'cursor-not-allowed opacity-70',
              )}
              placeholder={
                privacyMode
                  ? 'Turn off privacy mode to search expenses'
                  : 'Search category, notes, date, amount…'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              disabled={privacyMode}
              autoComplete="off"
            />
            {searchQuery.length > 0 && !privacyMode && (
              <button
                type="button"
                className="absolute right-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
              >
                <X className="h-4 w-4 shrink-0" />
              </button>
            )}
          </div>
          <div className="flex w-full shrink-0 flex-col gap-1.5 sm:w-[min(100%,220px)]">
            <Label htmlFor="expense-date-sort" className="text-xs font-medium text-muted-foreground">
              Sort by date
            </Label>
            <Select
              value={withinMonthSort}
              onValueChange={(v) => {
                if (v !== 'date-desc' && v !== 'date-asc') return;
                setWithinMonthSort(v);
                try {
                  localStorage.setItem(EXPENSE_DATE_SORT_STORAGE_KEY, v);
                } catch {
                  /* ignore */
                }
              }}
            >
              <SelectTrigger
                id="expense-date-sort"
                aria-label="Sort expenses by date within each month"
                className="glass border-primary/25 bg-background/80 focus:ring-ring/40"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" className="glass border-primary/25">
                <SelectItem value="date-desc">Newest date first</SelectItem>
                <SelectItem value="date-asc">Oldest date first</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0 isolate">
        {filteredExpenses.length === 0 && expenses.length > 0 && (
          <p className="mb-4 rounded-lg border border-dashed border-muted-foreground/40 bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
            No expenses match{' '}
            <span className="break-words font-semibold text-foreground">
              &quot;{searchQuery.trim()}&quot;
            </span>
            . Try different words or{' '}
            <button
              type="button"
              className="underline decoration-primary/70 underline-offset-2 hover:text-foreground"
              onClick={() => setSearchQuery('')}
            >
              clear search
            </button>
            .
          </p>
        )}
        <Accordion
          type="multiple"
          value={openMonths}
          onValueChange={setOpenMonths}
          className={cn(
            'flex flex-col gap-2',
            monthKeysDesc.length === 0 && 'hidden',
          )}
        >
          {monthKeysDesc.map((ym) => {
            const list = groupedByMonth[ym] ?? [];
            const total = list.reduce((s, e) => s + e.amount, 0);
            return (
              <AccordionItem
                key={ym}
                value={ym}
                className={cn(
                  "rounded-xl border border-border/70 bg-muted/25 shadow-none outline-none overflow-hidden border-b-0",
                  /** Static border styling — animated shadow/border swaps repaint badly with height animation */
                  "data-[state=open]:border-border data-[state=open]:shadow-none",
                )}
              >
                <AccordionTrigger
                  className="py-3.5 px-3 hover:no-underline rounded-none [&[data-state=open]>svg]:rotate-180"
                >
                  <div className="flex flex-1 flex-col items-start gap-0.5 text-left mr-3">
                    <span className="text-base font-semibold text-foreground">
                      {cycleLabels[ym] ?? ym}
                    </span>
                    <span className="text-xs font-normal text-muted-foreground sm:text-sm">
                      {list.length} {list.length === 1 ? 'expense' : 'expenses'} · Total{' '}
                      {formatINRPrivacy(total, privacyMode)}
                    </span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-3 pt-0">
                  <div className="space-y-3 px-3">
                    {list.map((expense) => (
                      <ExpenseRow
                        key={expense.id}
                        expense={expense}
                        onDeleteExpense={onDeleteExpense}
                        onEditExpense={setEditingExpense}
                        privacyMode={privacyMode}
                      />
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </CardContent>
    </Card>
    </>
  );
}
