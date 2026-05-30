import React, { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { TrendingUp, TrendingDown, Target, AlertTriangle, FolderKanban, Tags } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FaRupeeSign } from 'react-icons/fa';
import { Badge } from '@/components/ui/badge';
import type { Expense } from '@/lib/types';
import {
  getCalendarWeekYmdBounds,
  formatCalendarWeekRangeLabel,
  resolveExpenseCategoryDisplay,
  filterSpendingExpenses,
  getCyclePeriod,
  getPreviousCyclePeriod,
  isYmdInCyclePeriod,
  normalizeCycleStartDay,
} from '@/utils/financeUtils';
import { formatINRPrivacy, privacyLabel, formatPercentPrivacy } from '@/utils/privacyDisplay';
import { usePrivacyMode } from '@/hooks/usePrivacyMode';

interface ExpenseStatsProps {
  expenses: Expense[];
  weeklyBudget: number;
  cycleStartDay?: number;
  onManageGroups?: () => void;
  onCategorizePastExpenses?: () => void;
  /** When true, show the bulk “Categorize past expenses” action. */
  showCategorizePast?: boolean;
}

export function ExpenseStats({
  expenses,
  weeklyBudget,
  cycleStartDay = 1,
  onManageGroups,
  onCategorizePastExpenses,
  showCategorizePast,
}: ExpenseStatsProps) {
  const { privacyMode } = usePrivacyMode();
  const stats = useMemo(() => {
    const spending = filterSpendingExpenses(expenses);
    const now = new Date();
    const { startOfWeek, endOfWeek, weekStartKey, weekEndKey } =
      getCalendarWeekYmdBounds(now);

    const weekRangeLabel = formatCalendarWeekRangeLabel(startOfWeek, endOfWeek);

    const cs = normalizeCycleStartDay(cycleStartDay);
    const thisCycle = getCyclePeriod(now, cs);
    const lastCycle = getPreviousCyclePeriod(cs, now);

    const weeklyExpenses = spending.filter(
      (expense) => expense.date >= weekStartKey && expense.date <= weekEndKey,
    );
    const monthlyExpenses = spending.filter((expense) =>
      isYmdInCyclePeriod(expense.date, thisCycle),
    );
    const lastMonthExpenses = spending.filter((expense) =>
      isYmdInCyclePeriod(expense.date, lastCycle),
    );

    // Calculate totals
    const weeklyTotal = weeklyExpenses.reduce((sum, expense) => sum + expense.amount, 0);
    const monthlyTotal = monthlyExpenses.reduce((sum, expense) => sum + expense.amount, 0);
    const lastMonthTotal = lastMonthExpenses.reduce((sum, expense) => sum + expense.amount, 0);

    // Category breakdown
    const categoryTotals = spending.reduce((acc, expense) => {
      acc[expense.category] = (acc[expense.category] || 0) + expense.amount;
      return acc;
    }, {} as Record<string, number>);

    const topCategory = Object.entries(categoryTotals).sort(([,a], [,b]) => b - a)[0];

    // Budget progress
    const budgetProgress = weeklyBudget > 0 ? (weeklyTotal / weeklyBudget) * 100 : 0;
    const budgetStatus = budgetProgress > 100 ? 'over' : budgetProgress > 80 ? 'warning' : 'good';

    return {
      weeklyTotal,
      monthlyTotal,
      lastMonthTotal,
      topCategory,
      budgetProgress,
      budgetStatus,
      weeklyExpenses: weeklyExpenses.length,
      monthlyExpenses: monthlyExpenses.length,
      lastMonthExpenses: lastMonthExpenses.length,
      weekRangeLabel,
      thisCycleLabel: thisCycle.label,
      lastCycleLabel: lastCycle.label,
      weekStartsOn: 'Sunday' as const,
    };
  }, [expenses, weeklyBudget, cycleStartDay]);

  const topResolved = stats.topCategory
    ? resolveExpenseCategoryDisplay(stats.topCategory[0])
    : null;
  const topSharePct =
    stats.topCategory && stats.monthlyTotal > 0
      ? (stats.topCategory[1] / stats.monthlyTotal) * 100
      : 0;

  const showToolbar =
    (onManageGroups || (showCategorizePast && onCategorizePastExpenses));

  return (
    <div className="space-y-4">
      {showToolbar && (
        <div className="flex flex-wrap gap-2">
          {onManageGroups && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={onManageGroups}
            >
              <FolderKanban className="h-4 w-4" aria-hidden />
              Manage groups
            </Button>
          )}
          {showCategorizePast && onCategorizePastExpenses && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="gap-2"
              onClick={onCategorizePastExpenses}
            >
              <Tags className="h-4 w-4" aria-hidden />
              Categorize past expenses
            </Button>
          )}
        </div>
      )}
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {/* Weekly Total */}
      <Card className="glass border-primary/20 animate-slide-up">
        <CardHeader className="pb-2 space-y-1.5">
          <div className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              This Week
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </div>
          <CardDescription className="text-xs leading-snug">
            {stats.weekRangeLabel}. Week starts {stats.weekStartsOn}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-primary">
            {formatINRPrivacy(stats.weeklyTotal, privacyMode)}
          </div>
          <p className="text-xs text-muted-foreground">
            {stats.weeklyExpenses} transactions
          </p>
        </CardContent>
      </Card>

      {/* Current billing period */}
      <Card className="glass border-primary/20 animate-slide-up" style={{ animationDelay: '0.1s' }}>
        <CardHeader className="pb-2 space-y-1.5">
          <div className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              This Month
            </CardTitle>
            <FaRupeeSign className="h-4 w-4 text-accent" />
          </div>
          <CardDescription className="text-xs leading-snug">
            {stats.thisCycleLabel}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-accent">
            {formatINRPrivacy(stats.monthlyTotal, privacyMode)}
          </div>
          <p className="text-xs text-muted-foreground">
            {stats.monthlyExpenses} transactions
          </p>
        </CardContent>
      </Card>

      {/* Previous billing period */}
      <Card className="glass border-primary/20 animate-slide-up" style={{ animationDelay: '0.15s' }}>
        <CardHeader className="pb-2 space-y-1.5">
          <div className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Last Month
            </CardTitle>
            <TrendingDown className="h-4 w-4 text-muted-foreground" />
          </div>
          <CardDescription className="text-xs leading-snug">
            {stats.lastCycleLabel}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-foreground">
            {formatINRPrivacy(stats.lastMonthTotal, privacyMode)}
          </div>
          <p className="text-xs text-muted-foreground">
            {stats.lastMonthExpenses} transactions
          </p>
        </CardContent>
      </Card>

      {/* Budget Progress */}
      <Card className="glass border-primary/20 animate-slide-up" style={{ animationDelay: '0.2s' }}>
        <CardHeader className="pb-2 space-y-1.5">
          <div className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Weekly Budget
            </CardTitle>
            {stats.budgetStatus === 'over' ? (
              <AlertTriangle className="h-4 w-4 text-destructive" />
            ) : (
              <Target className="h-4 w-4 text-success" />
            )}
          </div>
          <CardDescription className="text-xs leading-snug">
            Compared against spending from{' '}
            <span className="font-medium text-foreground">{stats.weekRangeLabel}</span> (Sunday–Saturday).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                {formatINRPrivacy(stats.weeklyTotal, privacyMode)} /{" "}
                {formatINRPrivacy(weeklyBudget, privacyMode)}
              </span>
              <Badge 
                variant={stats.budgetStatus === 'over' ? 'destructive' : stats.budgetStatus === 'warning' ? 'default' : 'outline'}
                className={stats.budgetStatus === 'good' ? 'bg-success text-success-foreground' : ''}
              >
                {formatPercentPrivacy(stats.budgetProgress, privacyMode)}
              </Badge>
            </div>
            <Progress 
              value={Math.min(stats.budgetProgress, 100)} 
              className="h-2"
            />
            {stats.budgetStatus === 'over' && (
              <p className="text-xs text-destructive">
                Over budget by{" "}
                {formatINRPrivacy(stats.weeklyTotal - weeklyBudget, privacyMode)}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Top Category */}
      {stats.topCategory && (
        <Card className="glass border-primary/20 animate-slide-up md:col-span-2 lg:col-span-4" style={{ animationDelay: '0.3s' }}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Top Spending Category
            </CardTitle>
            <TrendingDown className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xl font-bold text-foreground">
                  {topResolved
                    ? privacyLabel(privacyMode, topResolved.label)
                    : null}
                </div>
                <p className="text-sm text-muted-foreground">
                  {formatINRPrivacy(stats.topCategory[1], privacyMode)} total spent
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-warning">
                  {formatPercentPrivacy(topSharePct, privacyMode)}
                </div>
                <p className="text-xs text-muted-foreground">of monthly spending</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
    </div>
  );
}