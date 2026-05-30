"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { LogOut, TrendingUp, PiggyBank, BarChart3, Eye, EyeOff } from "lucide-react";
import { FaRupeeSign } from "react-icons/fa";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ExpenseForm } from "@/components/ExpenseForm";
import { ExpenseList } from "@/components/ExpenseList";
import { ReceivablesOwedSection } from "@/components/ReceivablesOwedSection";
import { ExpenseStats } from "@/components/ExpenseStats";
import { BudgetSetup } from "@/components/BudgetSetup";
import { IncomeForm } from "@/components/IncomeForm";
import { IncomeList } from "@/components/IncomeList";
import { FinanceDashboard } from "@/components/FinanceDashboard";
import { ManageParentGroupsModal } from "@/components/ManageParentGroupsModal";
import { CategorizePastExpensesModal } from "@/components/CategorizePastExpensesModal";
import { DisablePrivacyModal } from "@/components/DisablePrivacyModal";
import {
  filterSpendingExpenses,
  generateSpendingSuggestions,
  normalizeCycleStartDay,
} from "@/utils/financeUtils";
import { formatINRPrivacy } from "@/utils/privacyDisplay";
import { usePrivacyMode } from "@/hooks/usePrivacyMode";
import {
  ApiError,
  createExpense,
  createIncome,
  deleteExpense as apiDeleteExpense,
  deleteIncome as apiDeleteIncome,
  fetchDashboard,
  patchBudget,
  patchProfile,
  type ExpenseUpdateBody,
  updateExpense as apiUpdateExpense,
} from "@/lib/api";
import { toast } from "react-toastify";
import type { Expense, Income } from "@/lib/types";
import { DEFAULT_PARENT_GROUPS } from "@/lib/categoryGroups";

function buildExpenseUpdateBody(
  data: Omit<Expense, "id" | "user_id">,
): ExpenseUpdateBody {
  const description =
    data.description === null || data.description === undefined
      ? ""
      : data.description;

  const type = data.type ?? "expense";

  if (type === "expense") {
    return {
      amount: data.amount,
      category: data.category,
      categoryGroup: data.categoryGroup ?? null,
      description,
      date: data.date,
      type: "expense",
      txnKind: "expense",
    };
  }

  if (type === "receivable") {
    return {
      amount: data.amount,
      category: "",
      description,
      date: data.date,
      type: "receivable",
      txnKind: "receivable",
      person: data.person ?? "",
      status: data.status ?? "pending",
    };
  }

  return {
    amount: data.amount,
    category: data.category ?? "",
    categoryGroup: data.categoryGroup ?? "Transfer",
    description,
    date: data.date,
    type: "transfer",
    txnKind: "transfer",
  };
}

export default function HomePage() {
  const { user, loading: authLoading, signOut } = useAuth();
  const { privacyMode, setPrivacyMode } = usePrivacyMode();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [currentTab, setCurrentTab] = useState(() => {
    if (typeof window === "undefined") return "dashboard";
    return localStorage.getItem("currentTab") || "dashboard";
  });

  const dashboardQuery = useQuery({
    queryKey: ["dashboard", user?.id ?? "__none__"],
    queryFn: fetchDashboard,
    enabled: Boolean(user?.id) && !authLoading,
    staleTime: 30_000,
  });

  const expenses = dashboardQuery.data?.expenses ?? [];
  const profileParentGroups =
    dashboardQuery.data?.profile?.parentGroups ?? [...DEFAULT_PARENT_GROUPS];
  const profileCustomCategoryDefs =
    dashboardQuery.data?.profile?.customCategories ?? [];
  const cycleStartDay = normalizeCycleStartDay(
    dashboardQuery.data?.profile?.cycleStartDay,
  );
  const spendingExpenses = useMemo(
    () => filterSpendingExpenses(expenses),
    [expenses],
  );

  const [manageGroupsOpen, setManageGroupsOpen] = useState(false);
  const [categorizeOpen, setCategorizeOpen] = useState(false);
  const [privacyOffModalOpen, setPrivacyOffModalOpen] = useState(false);

  const expenseNeedsGroupAssignment = useCallback((e: Expense) => {
    const cg = e.categoryGroup;
    if (cg == null || String(cg).trim() === "") return true;
    return String(cg).trim().toLowerCase() === "other";
  }, []);

  const showCategorizePastTrigger = useMemo(
    () => spendingExpenses.some(expenseNeedsGroupAssignment),
    [spendingExpenses, expenseNeedsGroupAssignment],
  );

  const income = dashboardQuery.data?.income ?? [];
  const weeklyBudget = dashboardQuery.data?.weekly_budget ?? 5000;

  useEffect(() => {
    localStorage.setItem("currentTab", currentTab);
  }, [currentTab]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth");
    }
  }, [authLoading, user, router]);

  const handlePrivacyToggle = useCallback(() => {
    if (!privacyMode) {
      setPrivacyMode(true);
      return;
    }
    setPrivacyOffModalOpen(true);
  }, [privacyMode, setPrivacyMode]);

  const invalidateDashboard = async () => {
    if (!user?.id) return;
    await queryClient.invalidateQueries({ queryKey: ["dashboard", user.id] });
  };

  const addExpense = async (expenseData: Omit<Expense, "id">) => {
    const description =
      expenseData.description === null || expenseData.description === undefined
        ? ""
        : expenseData.description;
    const personStr = String(
      expenseData.person ?? expenseData.borrower ?? ""
    ).trim();
    const categoryStr = String(expenseData.category ?? "").trim();

    /** Must not rely on `type` alone — defaults/overrides can wrongly say "expense". */
    const isLentMoney =
      expenseData.type === "receivable" ||
      expenseData.txnKind === "receivable" ||
      (personStr !== "" && categoryStr === "");

    const type = expenseData.type ?? expenseData.txnKind ?? "expense";

    if (isLentMoney) {
      await createExpense({
        amount: expenseData.amount,
        category: "",
        description,
        date: expenseData.date,
        type: "receivable",
        txnKind: "receivable",
        person: personStr,
        borrower: personStr,
        status: expenseData.status ?? "pending",
      });
    } else {
      await createExpense({
        amount: expenseData.amount,
        category: expenseData.category,
        categoryGroup:
          type === "transfer"
            ? expenseData.categoryGroup ?? "Transfer"
            : expenseData.categoryGroup ?? undefined,
        description,
        date: expenseData.date,
        type: type === "transfer" ? "transfer" : "expense",
        txnKind: type === "transfer" ? "transfer" : "expense",
      });
    }
    await invalidateDashboard();
  };

  const deleteExpense = async (id: string) => {
    try {
      await apiDeleteExpense(id);
      await invalidateDashboard();
      toast.success("Expense deleted successfully!");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to delete expense",
      );
    }
  };

  const updateExpense = async (
    id: string,
    data: Omit<Expense, "id" | "user_id">,
  ) => {
    try {
      await apiUpdateExpense(id, buildExpenseUpdateBody(data));
      await invalidateDashboard();
      toast.success("Expense updated successfully!");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to update expense",
      );
      throw err;
    }
  };

  const markReceivableRepaid = async (id: string) => {
    try {
      await apiUpdateExpense(id, { status: "repaid" });
      await invalidateDashboard();
      toast.success("Marked as repaid!");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Could not update status",
      );
    }
  };

  const addIncome = async (incomeData: Omit<Income, "id">) => {
    try {
      const dateStr =
        typeof incomeData.date === "string"
          ? incomeData.date
          : new Date(incomeData.date).toISOString().split("T")[0];

      await createIncome({
        amount: incomeData.amount,
        source: incomeData.source,
        description:
          incomeData.description === null ||
          incomeData.description === undefined
            ? ""
            : incomeData.description,
        date: dateStr,
      });
      await invalidateDashboard();
      toast.success("Income added successfully!");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to add income",
      );
    }
  };

  const deleteIncome = async (id: string) => {
    try {
      await apiDeleteIncome(id);
      await invalidateDashboard();
      toast.success("Income deleted successfully!");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to delete income",
      );
    }
  };

  /** Propagates errors to `BudgetSetup` (awaited); no duplicate success toast here. */
  const updateBudget = async (budget: number) => {
    await patchBudget(budget);
    await invalidateDashboard();
  };

  const updateCycleStartDay = async (day: number) => {
    await patchProfile({ cycleStartDay: day });
    await invalidateDashboard();
  };

  const fullScreenLoader = (
    <div className="min-h-screen bg-gradient-to-br from-background via-background/80 to-primary/5 flex items-center justify-center">
      <motion.div
        className="text-center space-y-4"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        <motion.div
          className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full mx-auto"
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
        />
        <p className="text-lg text-muted-foreground">Loading your financial data...</p>
      </motion.div>
    </div>
  );

  const loadError =
    dashboardQuery.error instanceof ApiError
      ? dashboardQuery.error.message
      : dashboardQuery.error instanceof Error
        ? dashboardQuery.error.message
        : "Failed to load financial data";

  if (authLoading) return fullScreenLoader;

  if (!user) return null;

  if (dashboardQuery.isPending && !dashboardQuery.data) {
    return fullScreenLoader;
  }

  if (dashboardQuery.isError && !dashboardQuery.data) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background/80 to-primary/5 flex items-center justify-center px-4">
        <Card className="max-w-md w-full glass border-destructive/30">
          <CardHeader>
            <CardTitle className="text-destructive">Couldn&apos;t load data</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{loadError}</p>
            <Button
              type="button"
              variant="electric"
              className="w-full"
              onClick={() => dashboardQuery.refetch()}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalIncome = income.reduce((sum, item) => sum + Number(item.amount), 0);
  const totalExpenses = expenses.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0,
  );
  const netBalance = totalIncome - totalExpenses;
  const suggestions = privacyMode
    ? []
    : generateSpendingSuggestions(expenses, weeklyBudget, cycleStartDay);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background/80 to-primary/5">
      <motion.header
        className="bg-gradient-to-r from-primary/10 via-accent/10 to-primary/10 border-b border-border/50 backdrop-blur-sm sticky top-0 z-50"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <motion.div
                className="w-10 h-10 bg-gradient-to-br from-primary to-accent rounded-xl flex items-center justify-center"
                whileHover={{ scale: 1.1, rotate: 5 }}
                transition={{ type: "spring", stiffness: 400, damping: 10 }}
              >
                <TrendingUp className="h-5 w-5 text-primary-foreground" />
              </motion.div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                  FinanceFlow
                </h1>
                <p className="text-sm text-muted-foreground">
                  Welcome back, {user.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={privacyMode ? "secondary" : "outline"}
                size="sm"
                onClick={handlePrivacyToggle}
                className="flex items-center gap-2"
                aria-pressed={privacyMode}
                title={
                  privacyMode
                    ? "Turn off privacy mode to show amounts and categories"
                    : "Hide amounts and category labels (shoulder-surfing)"
                }
              >
                {privacyMode ? (
                  <EyeOff className="h-4 w-4 shrink-0" aria-hidden />
                ) : (
                  <Eye className="h-4 w-4 shrink-0" aria-hidden />
                )}
                <span className="hidden sm:inline">
                  {privacyMode ? "Privacy on" : "Privacy"}
                </span>
              </Button>
              <Button
                onClick={signOut}
                variant="ghost"
                className="flex items-center space-x-2 hover:bg-destructive/10 hover:text-destructive transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </Button>
            </div>
          </div>
        </div>
      </motion.header>

      <div className="container mx-auto px-4 py-8 space-y-8">
        <motion.div
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          <Card className="glass-card border-border/50 hover:border-primary/30 transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Income</CardTitle>
              <TrendingUp className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-500">
                {formatINRPrivacy(totalIncome, privacyMode)}
              </div>
              <p className="text-xs text-muted-foreground">All time earnings</p>
            </CardContent>
          </Card>

          <Card className="glass-card border-border/50 hover:border-destructive/30 transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Expenses</CardTitle>
              <FaRupeeSign className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-500">
                {formatINRPrivacy(totalExpenses, privacyMode)}
              </div>
              <p className="text-xs text-muted-foreground">All time spending</p>
            </CardContent>
          </Card>

          <Card className="glass-card border-border/50 hover:border-accent/30 transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Net Balance</CardTitle>
              <PiggyBank className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div
                className={`text-2xl font-bold ${
                  netBalance >= 0 ? "text-green-500" : "text-red-500"
                }`}
              >
                {formatINRPrivacy(netBalance, privacyMode)}
              </div>
              <p className="text-xs text-muted-foreground">
                {netBalance >= 0 ? "Great savings!" : "Review spending"}
              </p>
            </CardContent>
          </Card>
        </motion.div>

        {privacyMode && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <Card className="glass-card border-muted/60 border-dashed">
              <CardContent className="py-4 text-sm text-muted-foreground">
                Privacy mode is on: totals above, charts, analytics, lists, and budget summary use placeholders.
                Add-expense/income forms still show what you type until you submit.
              </CardContent>
            </Card>
          </motion.div>
        )}

        {!privacyMode && suggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            <Card className="glass-card border-border/50 bg-gradient-to-r from-primary/5 to-accent/5">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="h-5 w-5" />
                  <span>Smart Insights</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {suggestions.map((suggestion, index) => (
                  <motion.p
                    key={index}
                    className="text-sm text-muted-foreground"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.4, delay: index * 0.1 }}
                  >
                    {suggestion}
                  </motion.p>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <Tabs value={currentTab} onValueChange={setCurrentTab} className="space-y-6">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
              <TabsTrigger value="expenses">Expenses</TabsTrigger>
              <TabsTrigger value="income">Income</TabsTrigger>
              <TabsTrigger value="analytics">Analytics</TabsTrigger>
              <TabsTrigger value="budget">Budget</TabsTrigger>
            </TabsList>

            <TabsContent value="dashboard" className="space-y-6">
              <FinanceDashboard
                expenses={expenses}
                income={income}
                cycleStartDay={cycleStartDay}
                onOpenCategorizePastExpenses={() => setCategorizeOpen(true)}
              />
            </TabsContent>

            <TabsContent value="expenses" className="space-y-6">
              <div className="grid lg:grid-cols-3 gap-6">
                <div className="lg:col-span-1">
                  <ExpenseForm
                    onAddExpense={addExpense}
                    parentGroups={profileParentGroups}
                    customCategoryDefs={profileCustomCategoryDefs}
                    onCategoriesMutated={invalidateDashboard}
                    onManageGroups={() => setManageGroupsOpen(true)}
                  />
                </div>
                <div className="lg:col-span-2 space-y-6">
                  <ReceivablesOwedSection
                    expenses={expenses}
                    onMarkRepaid={markReceivableRepaid}
                  />
                  <ExpenseList
                    expenses={spendingExpenses}
                    cycleStartDay={cycleStartDay}
                    onDeleteExpense={deleteExpense}
                    onUpdateExpense={updateExpense}
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="income" className="space-y-6">
              <div className="grid lg:grid-cols-3 gap-6">
                <div className="lg:col-span-1">
                  <IncomeForm onAddIncome={addIncome} />
                </div>
                <div className="lg:col-span-2">
                  <IncomeList income={income} onDeleteIncome={deleteIncome} />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="analytics" className="space-y-6">
              <ExpenseStats
                expenses={spendingExpenses}
                weeklyBudget={weeklyBudget}
                cycleStartDay={cycleStartDay}
                onManageGroups={() => setManageGroupsOpen(true)}
                showCategorizePast={showCategorizePastTrigger}
                onCategorizePastExpenses={() => setCategorizeOpen(true)}
              />
            </TabsContent>

            <TabsContent value="budget" className="space-y-6">
              <BudgetSetup
                weeklyBudget={weeklyBudget}
                cycleStartDay={cycleStartDay}
                onUpdateBudget={updateBudget}
                onUpdateCycleStartDay={updateCycleStartDay}
                onManageGroups={() => setManageGroupsOpen(true)}
              />
            </TabsContent>
          </Tabs>
        </motion.div>

        <ManageParentGroupsModal
          open={manageGroupsOpen}
          onOpenChange={setManageGroupsOpen}
          dashboardParentGroups={profileParentGroups}
          expenses={expenses}
          onProfileChanged={invalidateDashboard}
        />
        <CategorizePastExpensesModal
          open={categorizeOpen}
          onOpenChange={setCategorizeOpen}
          expenses={expenses}
          parentGroups={profileParentGroups}
          onSuccess={invalidateDashboard}
        />
        <DisablePrivacyModal
          open={privacyOffModalOpen}
          onOpenChange={setPrivacyOffModalOpen}
          onVerified={() => setPrivacyMode(false)}
        />
      </div>
    </div>
  );
}
