"use client";

import { useCallback, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";
import {
  TrendingUp,
  PieChart as PieChartIcon,
  Activity,
  ChevronDown,
  ChevronRight,
  LayoutGrid,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  filterSpendingExpenses,
  resolveExpenseCategoryDisplay,
  getLastCyclePeriods,
  isYmdInCyclePeriod,
  normalizeCycleStartDay,
} from "@/utils/financeUtils";
import { formatINRPrivacy, privacyLabel, formatPercentPrivacy } from "@/utils/privacyDisplay";
import { usePrivacyMode } from "@/hooks/usePrivacyMode";
import type { Expense, Income } from "@/lib/types";
import { cn } from "@/lib/utils";

interface FinanceDashboardProps {
  expenses: Expense[];
  income: Income[];
  cycleStartDay?: number;
  onOpenCategorizePastExpenses?: () => void;
}

const PIE_COLORS = [
  "#8884d8",
  "#82ca9d",
  "#ffc658",
  "#ff7300",
  "#0088fe",
  "#00c49f",
  "#ffbb28",
  "#ff8042",
];

const UNASSIGNED = "Unassigned";

export function FinanceDashboard({
  expenses,
  income,
  cycleStartDay = 1,
  onOpenCategorizePastExpenses,
}: FinanceDashboardProps) {
  const { privacyMode } = usePrivacyMode();
  const spendingOnly = useMemo(
    () => filterSpendingExpenses(expenses),
    [expenses],
  );

  const [focusedPieGroup, setFocusedPieGroup] = useState<string | null>(null);
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});

  const {
    groupTotals,
    subUnderGroup,
    grandTotal,
    pieRows,
    sortedGroupNames,
  } = useMemo(() => {
    const groupTotals = new Map<string, number>();
    const subUnderGroup = new Map<string, Map<string, number>>();

    for (const e of spendingOnly) {
      const amt = Number(e.amount);
      const rawG = String(e.categoryGroup ?? "").trim();
      const g = rawG || UNASSIGNED;
      groupTotals.set(g, (groupTotals.get(g) ?? 0) + amt);

      const catKey = String(e.category ?? "").trim() || "(none)";
      if (!subUnderGroup.has(g)) subUnderGroup.set(g, new Map());
      const m = subUnderGroup.get(g)!;
      m.set(catKey, (m.get(catKey) ?? 0) + amt);
    }

    const grandTotal = spendingOnly.reduce((s, e) => s + Number(e.amount), 0);

    const entries = [...groupTotals.entries()].sort((a, b) => b[1] - a[1]);

    /** Max one wedge per canonical group slice; collapse overflow into Mixed. */
    const MAX_SLICES = 8;
    let pieCombined = entries;
    if (entries.length > MAX_SLICES) {
      const head = entries.slice(0, MAX_SLICES - 1);
      const restSum = entries
        .slice(MAX_SLICES - 1)
        .reduce((acc, [, v]) => acc + v, 0);
      pieCombined = [...head, ["Other groups", restSum]];
    }

    const pieRows = pieCombined.map(([name, value]) => ({
      name: String(name),
      value: Number(value),
    }));

    const sortedGroupNames = entries.map(([n]) => n);

    return {
      groupTotals,
      subUnderGroup,
      grandTotal,
      pieRows,
      sortedGroupNames,
    };
  }, [spendingOnly]);

  const toggleRowExpanded = useCallback((g: string) => {
    setExpandedRows((prev) => ({ ...prev, [g]: !prev[g] }));
  }, []);

  const handlePieClick = (_: unknown, index: number) => {
    const row = pieRows[index];
    if (!row?.name) return;
    if (row.name === UNASSIGNED) {
      handleViewAllGroups();
      onOpenCategorizePastExpenses?.();
      return;
    }
    setFocusedPieGroup(row.name);
    setExpandedRows(() => ({ [row.name]: true }));
  };

  const handleViewAllGroups = () => {
    setFocusedPieGroup(null);
    setExpandedRows({});
  };

  const monthlyData = useMemo(() => {
    const cs = normalizeCycleStartDay(cycleStartDay);
    const periods = getLastCyclePeriods(6, cs);

    return periods.map((period) => {
      const monthExpenses = spendingOnly.filter((expense) =>
        isYmdInCyclePeriod(expense.date, period),
      );
      const monthIncome = income.filter((incomeItem) =>
        isYmdInCyclePeriod(incomeItem.date, period),
      );

      const totalExpenses = monthExpenses.reduce(
        (sum, expense) => sum + Number(expense.amount),
        0,
      );
      const totalIncome = monthIncome.reduce(
        (sum, incomeItem) => sum + Number(incomeItem.amount),
        0,
      );

      return {
        month: period.shortLabel,
        expenses: totalExpenses,
        income: totalIncome,
        savings: totalIncome - totalExpenses,
      };
    });
  }, [spendingOnly, income, cycleStartDay]);

  const CustomTooltip = ({ active, payload, label }: {
    active?: boolean;
    payload?: { value?: number; dataKey?: string; color?: string }[];
    label?: string;
  }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-background/95 backdrop-blur-sm border border-border/50 rounded-lg p-3 shadow-lg">
          <p className="font-medium">{label}</p>
          {payload.map((entry, idx) => (
            <p key={idx} style={{ color: entry.color }}>
              {entry.dataKey}:{" "}
              {formatINRPrivacy(Number(entry.value), privacyMode)}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const axisMoneyK = (value: number) =>
    privacyMode ? "••" : `₹${(value / 1000).toFixed(0)}k`;

  /** Recharts passes `percent` as 0–1 — label uses percent×100 like default pie labels. */
  const pieLabel = privacyMode
    ? false
    : ({ name, percent }: { name: string; percent: number }) =>
        `${name} (${((percent ?? 0) * 100).toFixed(1)}%)`;

  const groupListColor = useCallback(
    (g: string) => {
      const ix = Math.max(0, sortedGroupNames.indexOf(g));
      return PIE_COLORS[ix % PIE_COLORS.length];
    },
    [sortedGroupNames],
  );

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Card className="glass-card border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Activity className="h-5 w-5" />
              <span>Monthly Trends</span>
            </CardTitle>
            <CardDescription>
              Income vs expenses over the last 6 billing periods
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                  <XAxis
                    dataKey="month"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                  />
                  <YAxis
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                    tickFormatter={axisMoneyK}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="income" fill="#10b981" name="Income" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" fill="#ef4444" name="Expenses" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <Card className="glass-card border-border/50">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="flex items-center space-x-2">
                  <PieChartIcon className="h-5 w-5" />
                  <span>Spending by group</span>
                </CardTitle>
                <CardDescription>
                  Each slice is total spend for{' '}
                  <code className="text-xs">categoryGroup</code> on expense rows
                  (excluding transfers/receivable).
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2 shrink-0"
                onClick={handleViewAllGroups}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden />
                View all groups
              </Button>
            </CardHeader>
            <CardContent>
              {pieRows.length > 0 ? (
                <>
                  <div className="relative mb-6 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieRows}
                          cx="50%"
                          cy="50%"
                          outerRadius={88}
                          dataKey="value"
                          cursor="pointer"
                          label={pieLabel as (props: {
                            name: string;
                            percent: number;
                          }) => string}
                          labelLine={false}
                          onClick={handlePieClick}
                        >
                          {pieRows.map((entry, index) => (
                            <Cell
                              key={`${entry.name}-${index}`}
                              fill={PIE_COLORS[index % PIE_COLORS.length]}
                              stroke={
                                focusedPieGroup === entry.name
                                  ? "hsl(var(--primary))"
                                  : "transparent"
                              }
                              strokeWidth={focusedPieGroup === entry.name ? 2 : 0}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value: number) =>
                            formatINRPrivacy(Number(value), privacyMode)
                          }
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-1">
                    <p className="mb-2 text-xs text-muted-foreground">
                      Click a slice to expand that group in the list below.
                    </p>
                    {sortedGroupNames.map((g) => {
                      const total = groupTotals.get(g) ?? 0;
                      const pctTotal =
                        grandTotal > 0 ? (total / grandTotal) * 100 : 0;
                      const rowOpen = Boolean(expandedRows[g]);
                      const subs = subUnderGroup.get(g);
                      const subEntries = subs
                        ? [...subs.entries()].sort((a, b) => b[1] - a[1])
                        : [];
                      const dim =
                        focusedPieGroup && focusedPieGroup !== g
                          ? "opacity-40"
                          : "";

                      return (
                        <div
                          key={g}
                          className={cn(
                            "rounded-lg border border-border/50 bg-muted/15",
                            dim,
                          )}
                        >
                          <button
                            type="button"
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm"
                            onClick={() => toggleRowExpanded(g)}
                          >
                            <span className="flex min-w-0 flex-1 items-center gap-2">
                              {rowOpen ? (
                                <ChevronDown className="h-4 w-4 shrink-0" />
                              ) : (
                                <ChevronRight className="h-4 w-4 shrink-0" />
                              )}
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: groupListColor(g) }}
                                aria-hidden
                              />
                              <span className="truncate font-medium">
                                {privacyLabel(privacyMode, g)}
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-3">
                              <span className="text-muted-foreground">
                                {formatPercentPrivacy(pctTotal, privacyMode)}
                              </span>
                              <span className="font-semibold tabular-nums">
                                {formatINRPrivacy(total, privacyMode)}
                              </span>
                            </span>
                          </button>
                          {rowOpen && (
                            <ul className="space-y-1 border-t border-border/40 px-3 py-2 pl-10 text-xs">
                              {subEntries.map(([rawCat, subAmt]) => {
                                const label =
                                  resolveExpenseCategoryDisplay(rawCat).label;
                                const pctG =
                                  total > 0 ? (subAmt / total) * 100 : 0;
                                return (
                                  <li
                                    key={`${g}-${rawCat}`}
                                    className="flex justify-between gap-2"
                                  >
                                    <span className="truncate text-muted-foreground">
                                      {privacyLabel(privacyMode, label)}
                                    </span>
                                    <span className="flex shrink-0 gap-3 tabular-nums">
                                      <span className="text-muted-foreground">
                                        {formatPercentPrivacy(pctG, privacyMode)}
                                      </span>
                                      <span>{formatINRPrivacy(subAmt, privacyMode)}</span>
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="flex h-64 items-center justify-center">
                  <p className="text-muted-foreground">No expense data available</p>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <Card className="glass-card border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <TrendingUp className="h-5 w-5" />
                <span>Savings Trend</span>
              </CardTitle>
              <CardDescription>
                Your savings pattern over time
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                    <XAxis
                      dataKey="month"
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={12}
                    />
                    <YAxis
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={12}
                      tickFormatter={axisMoneyK}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="savings"
                      stroke="#8884d8"
                      strokeWidth={3}
                      dot={{ fill: "#8884d8", strokeWidth: 2, r: 4 }}
                      activeDot={{ r: 6, fill: "#8884d8" }}
                      name="Savings"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
