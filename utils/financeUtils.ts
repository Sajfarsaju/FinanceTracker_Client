import { format } from "date-fns";
import type { Expense, ExpenseTxnType } from "@/lib/types";

// Currency formatting for Indian Rupees
export const formatINR = (amount: number): string => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amount);
};

/** Default categories (value is stored lowercase in forms / API). */
export type ExpenseCategoryOption = {
  value: string;
  label: string;
  color: string;
};

export const getExpenseCategories = (): ExpenseCategoryOption[] => [
  { value: "food", label: "Food", color: "expense-food" },
  { value: "transport", label: "Transport", color: "expense-transport" },
  { value: "entertainment", label: "Entertainment", color: "expense-entertainment" },
  { value: "shopping", label: "Shopping", color: "expense-shopping" },
  { value: "bills", label: "Bills", color: "expense-bills" },
  { value: "health", label: "Health", color: "expense-health" },
];

/**
 * Lowercase union of built-in `value` and `label` for dedup against profile custom list.
 */
export function getBuiltInExpenseCategoryKeysLower(): Set<string> {
  const s = new Set<string>();
  for (const c of getExpenseCategories()) {
    s.add(c.value.toLowerCase());
    s.add(c.label.toLowerCase());
  }
  return s;
}

export function isBuiltInExpenseCategoryName(trimmedLower: string): boolean {
  return getBuiltInExpenseCategoryKeysLower().has(trimmedLower.toLowerCase());
}

/** Drops custom categories that duplicate built-ins (legacy "Food" in profile vs new default Food). */
export function filterDedupCustomExpenseCategories(
  custom: Array<
    | string
    | { name?: string; group?: string; category?: string; categoryGroup?: string }
    | null
    | undefined
  >,
): string[] {
  const built = getBuiltInExpenseCategoryKeysLower();
  const names: string[] = [];
  for (const item of custom) {
    if (typeof item === "string") {
      const t = item.trim();
      if (t) names.push(t);
      continue;
    }
    if (item && typeof item === "object") {
      const raw = String((item as any).name ?? (item as any).category ?? "").trim();
      if (raw) names.push(raw);
    }
  }
  return names.filter((c) => !built.has(c.trim().toLowerCase()));
}

/** Saved rows: handles legacy/arbitrary strings, invisible chars; never throws. */
export function resolveExpenseCategoryDisplay(
  category: string | null | undefined,
): { label: string; color: string } {
  if (category === null || category === undefined)
    return { label: "Uncategorized", color: "expense-custom" };
  try {
    const raw = String(category)
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();
    if (!raw) return { label: "Uncategorized", color: "expense-custom" };
    const key = raw.toLowerCase();
    const found = getExpenseCategories().find(
      (c) => c.value === key || c.label.toLowerCase() === key,
    );
    if (found) return { label: found.label, color: found.color };
    return { label: raw, color: "expense-custom" };
  } catch {
    return { label: "Uncategorized", color: "expense-custom" };
  }
}

/**
 * Maps a stored expense category string to the Select `value` used in forms
 * (built-in slug or lowercased custom / legacy label).
 */
export function expenseCategoryToSelectValue(category: string | null | undefined): string {
  if (category === null || category === undefined) return "";
  try {
    const raw = String(category)
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();
    if (!raw) return "";
    const key = raw.toLowerCase();
    const found = getExpenseCategories().find(
      (c) => c.value === key || c.label.toLowerCase() === key,
    );
    if (found) return found.value;
    return key;
  } catch {
    return String(category).trim().toLowerCase();
  }
}

// Get income sources
export const getIncomeSources = () => [
  "Salary",
  "Freelance",
  "Business",
  "Investment",
  "Rental",
  "Gift",
  "Other",
];

/**
 * Calendar week Sun–Sat, local time. Bounds as yyyy-MM-dd for TZ-safe comparisons
 * against stored expense dates.
 */
export function getCalendarWeekYmdBounds(now: Date = new Date()) {
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  return {
    startOfWeek,
    endOfWeek,
    weekStartKey: format(startOfWeek, "yyyy-MM-dd"),
    weekEndKey: format(endOfWeek, "yyyy-MM-dd"),
  };
}

export function formatCalendarWeekRangeLabel(startOfWeek: Date, endOfWeek: Date): string {
  const yStart = startOfWeek.getFullYear();
  const yEnd = endOfWeek.getFullYear();
  if (yStart === yEnd) {
    return `${format(startOfWeek, "d MMM")} – ${format(endOfWeek, "d MMM yyyy")}`;
  }
  return `${format(startOfWeek, "d MMM yyyy")} – ${format(endOfWeek, "d MMM yyyy")}`;
}

/** Clamp billing-cycle start day to 1–28 (default 1 = calendar month). */
export function normalizeCycleStartDay(day: number | undefined | null): number {
  const n = Number(day);
  if (!Number.isFinite(n)) return 1;
  return Math.min(28, Math.max(1, Math.floor(n)));
}

function ymdToLocalDate(ymd: string): Date {
  return new Date(`${String(ymd).slice(0, 10)}T12:00:00`);
}

export function cyclePeriodToYmd(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

export function getCycleEndFromStart(start: Date, cycleStartDay: number): Date {
  const cs = normalizeCycleStartDay(cycleStartDay);
  const s = new Date(start);
  s.setHours(12, 0, 0, 0);
  if (cs === 1) {
    return new Date(s.getFullYear(), s.getMonth() + 1, 0, 12, 0, 0, 0);
  }
  return new Date(s.getFullYear(), s.getMonth() + 1, cs - 1, 12, 0, 0, 0);
}

/** Human-readable cycle range, e.g. "10 Apr – 9 May 2026". */
export function getCycleLabel(start: Date, cycleStartDay: number): string {
  const s = new Date(start);
  s.setHours(12, 0, 0, 0);
  const end = getCycleEndFromStart(s, cycleStartDay);
  return formatCalendarWeekRangeLabel(s, end);
}

/** Billing cycle containing `date` (cycleStartDay 1 = calendar month). */
export function getCyclePeriod(
  date: Date,
  cycleStartDay: number,
): { start: Date; end: Date; label: string } {
  const cs = normalizeCycleStartDay(cycleStartDay);
  const d = new Date(date);
  d.setHours(12, 0, 0, 0);

  let start: Date;
  if (cs === 1) {
    start = new Date(d.getFullYear(), d.getMonth(), 1, 12, 0, 0, 0);
  } else if (d.getDate() >= cs) {
    start = new Date(d.getFullYear(), d.getMonth(), cs, 12, 0, 0, 0);
  } else {
    start = new Date(d.getFullYear(), d.getMonth() - 1, cs, 12, 0, 0, 0);
  }

  const end = getCycleEndFromStart(start, cs);
  return { start, end, label: getCycleLabel(start, cs) };
}

export function isYmdInCyclePeriod(
  ymd: string,
  period: { start: Date; end: Date },
): boolean {
  const key = String(ymd).slice(0, 10);
  const startKey = cyclePeriodToYmd(period.start);
  const endKey = cyclePeriodToYmd(period.end);
  return key >= startKey && key <= endKey;
}

export type CycleExpenseGroup<T extends { date: string; amount: number }> = {
  key: string;
  label: string;
  start: Date;
  end: Date;
  total: number;
  expenses: T[];
};

/** Group expenses by billing cycle; newest cycles first. */
export function groupExpensesByCycle<T extends { date: string; amount: number }>(
  expenses: T[],
  cycleStartDay: number,
): CycleExpenseGroup<T>[] {
  const cs = normalizeCycleStartDay(cycleStartDay);
  const map = new Map<string, CycleExpenseGroup<T>>();

  for (const expense of expenses) {
    const period = getCyclePeriod(ymdToLocalDate(expense.date), cs);
    const key = cyclePeriodToYmd(period.start);
    let group = map.get(key);
    if (!group) {
      group = {
        key,
        label: period.label,
        start: period.start,
        end: period.end,
        total: 0,
        expenses: [],
      };
      map.set(key, group);
    }
    group.expenses.push(expense);
    group.total += Number(expense.amount);
  }

  return [...map.values()]
    .map((g) => ({
      ...g,
      expenses: [...g.expenses].sort((a, b) => {
        const cmp = String(b.date).slice(0, 10).localeCompare(String(a.date).slice(0, 10));
        return cmp !== 0 ? cmp : 0;
      }),
    }))
    .sort((a, b) => b.key.localeCompare(a.key));
}

/** Previous billing cycle relative to `refDate` (default: today). */
export function getPreviousCyclePeriod(
  cycleStartDay: number,
  refDate: Date = new Date(),
): { start: Date; end: Date; label: string } {
  const current = getCyclePeriod(refDate, cycleStartDay);
  const before = new Date(current.start);
  before.setDate(before.getDate() - 1);
  before.setHours(12, 0, 0, 0);
  return getCyclePeriod(before, cycleStartDay);
}

/** Last `count` billing cycles ending at or before `refDate`, oldest → newest. */
export function getLastCyclePeriods(
  count: number,
  cycleStartDay: number,
  refDate: Date = new Date(),
): { start: Date; end: Date; label: string; shortLabel: string }[] {
  const cs = normalizeCycleStartDay(cycleStartDay);
  const periods: { start: Date; end: Date; label: string; shortLabel: string }[] =
    [];
  let cursor = new Date(refDate);
  cursor.setHours(12, 0, 0, 0);

  for (let i = 0; i < count; i++) {
    const period = getCyclePeriod(cursor, cs);
    const shortLabel =
      cs === 1
        ? format(period.start, "MMM yyyy")
        : `${format(period.start, "d MMM")} – ${format(period.end, "d MMM")}`;
    periods.unshift({ ...period, shortLabel });
    const prev = new Date(period.start);
    prev.setDate(prev.getDate() - 1);
    prev.setHours(12, 0, 0, 0);
    cursor = prev;
  }

  return periods;
}

/** Note shown in settings when cycle does not start on the 1st. */
export function describeBillingCycle(cycleStartDay: number): string {
  const cs = normalizeCycleStartDay(cycleStartDay);
  if (cs === 1) {
    return "Your month follows the calendar (1st through last day of each month).";
  }
  const endDay = cs - 1;
  const ord = (n: number) => {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };
  return `Your month runs from the ${ord(cs)} to the ${ord(endDay)} of the following month.`;
}

/** Resolved transaction type; legacy documents without `type` count as spending. */
export function getExpenseTxnType(
  row: Pick<Expense, "type"> | { type?: ExpenseTxnType | null },
): ExpenseTxnType {
  const t = row.type;
  if (t === "receivable" || t === "transfer") return t;
  return "expense";
}

/** Rows that count toward spending analytics (pie, budget, insights); excludes receivable & transfer. */
export function filterSpendingExpenses<T extends Pick<Expense, "type">>(
  expenses: T[],
): T[] {
  return expenses.filter((e) => getExpenseTxnType(e) === "expense");
}

export function filterReceivableExpenses<T extends Pick<Expense, "type">>(
  expenses: T[],
): T[] {
  return expenses.filter((e) => getExpenseTxnType(e) === "receivable");
}

// Calculate spending insights (expects only spending rows, or pass full list — filters internally)
export const calculateSpendingInsights = (
  expenses: Expense[],
  cycleStartDay = 1,
) => {
  expenses = filterSpendingExpenses(expenses);
  const today = new Date();
  const cs = normalizeCycleStartDay(cycleStartDay);
  const { weekStartKey, weekEndKey } = getCalendarWeekYmdBounds(today);
  const thisCycle = getCyclePeriod(today, cs);
  const lastCycle = getPreviousCyclePeriod(cs, today);

  const weeklyExpenses = expenses.filter(
    (expense) => expense.date >= weekStartKey && expense.date <= weekEndKey,
  );

  const monthlyExpenses = expenses.filter((expense) =>
    isYmdInCyclePeriod(expense.date, thisCycle),
  );
  const lastCycleExpenses = expenses.filter((expense) =>
    isYmdInCyclePeriod(expense.date, lastCycle),
  );

  const weeklyTotal = weeklyExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0,
  );
  const monthlyTotal = monthlyExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0,
  );
  const lastCycleTotal = lastCycleExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0,
  );

  // Category breakdown (all-time)
  const categoryBreakdown = expenses.reduce((acc, expense) => {
    const c = expense.category;
    acc[c] = (acc[c] || 0) + Number(expense.amount);
    return acc;
  }, {} as Record<string, number>);

  const topCategory = Object.entries(categoryBreakdown).sort(
    ([, a], [, b]) => Number(b) - Number(a),
  )[0];

  return {
    weeklyTotal,
    monthlyTotal,
    lastCycleTotal,
    thisCycleLabel: thisCycle.label,
    lastCycleLabel: lastCycle.label,
    categoryBreakdown,
    topCategory: topCategory ? { name: topCategory[0], amount: topCategory[1] } : null,
    totalExpenses: expenses.reduce(
      (sum, expense) => sum + Number(expense.amount),
      0,
    ),
  };
};

// Generate AI-like spending suggestions (weekly = same calendar week as Analytics / ExpenseStats)
export const generateSpendingSuggestions = (
  expenses: Expense[],
  budget?: number,
  cycleStartDay = 1,
) => {
  const spending = filterSpendingExpenses(expenses);
  const insights = calculateSpendingInsights(spending, cycleStartDay);
  const suggestions: string[] = [];

  if (insights.lastCycleTotal > 0) {
    const change =
      ((insights.monthlyTotal - insights.lastCycleTotal) / insights.lastCycleTotal) *
      100;
    if (change >= 25) {
      suggestions.push(
        `📈 This billing period (${insights.thisCycleLabel}) spending is ${change.toFixed(0)}% higher than the previous (${insights.lastCycleLabel}).`,
      );
    } else if (change <= -25) {
      suggestions.push(
        `📉 Spending is down ${Math.abs(change).toFixed(0)}% versus your previous billing period (${insights.lastCycleLabel}).`,
      );
    }
  }

  if (budget && insights.weeklyTotal > budget) {
    suggestions.push(
      `⚠️ This calendar week (Sun–Sat) you've exceeded your weekly budget by ${formatINR(insights.weeklyTotal - budget)}.`,
    );
  }

  if (insights.topCategory) {
    const percentage =
      (Number(insights.topCategory.amount) / Number(insights.totalExpenses)) * 100;
    if (percentage > 40) {
      suggestions.push(
        `📊 ${insights.topCategory.name} accounts for ${percentage.toFixed(1)}% of your spending. Consider reviewing this category.`,
      );
    }
  }

  const recentExpenses = spending.filter((expense) => {
    const expenseDate = new Date(expense.date);
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    return expenseDate >= threeDaysAgo;
  }).length;

  if (recentExpenses > 10) {
    suggestions.push(
      "💡 You've made many transactions recently. Consider consolidating similar purchases.",
    );
  }

  if (suggestions.length === 0) {
    suggestions.push(
      "✨ Great job! Your spending looks healthy and within reasonable limits.",
    );
  }

  return suggestions;
};

// Date helpers
export const formatDate = (date: Date | string): string => {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

/** Date range helpers (`thisWeek` = Sunday 00:00 of current calendar week). */
export const getDateRanges = (cycleStartDay = 1) => {
  const today = new Date();
  const { startOfWeek: thisWeek } = getCalendarWeekYmdBounds(today);
  const cs = normalizeCycleStartDay(cycleStartDay);
  const thisCycle = getCyclePeriod(today, cs);
  const lastCycle = getPreviousCyclePeriod(cs, today);

  return {
    today,
    thisWeek,
    thisMonth: thisCycle.start,
    lastMonth: lastCycle.start,
    thisCycle,
    lastCycle,
  };
};
