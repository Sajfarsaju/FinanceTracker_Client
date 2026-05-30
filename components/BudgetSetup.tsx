import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Target, DollarSign, Save, FolderKanban } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { formatINR, describeBillingCycle, normalizeCycleStartDay } from '@/utils/financeUtils';
import { ApiError } from '@/lib/api';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatINRPrivacy } from '@/utils/privacyDisplay';
import { usePrivacyMode } from '@/hooks/usePrivacyMode';

interface BudgetSetupProps {
  weeklyBudget: number;
  cycleStartDay?: number;
  /** Must reject on failure so the form can surface errors instead of falsely succeeding. */
  onUpdateBudget: (budget: number) => Promise<void>;
  onUpdateCycleStartDay?: (day: number) => Promise<void>;
  onManageGroups?: () => void;
}

const CYCLE_DAY_OPTIONS = Array.from({ length: 28 }, (_, i) => i + 1);

export function BudgetSetup({
  weeklyBudget,
  cycleStartDay = 1,
  onUpdateBudget,
  onUpdateCycleStartDay,
  onManageGroups,
}: BudgetSetupProps) {
  const { privacyMode } = usePrivacyMode();
  const [budgetInput, setBudgetInput] = useState(weeklyBudget.toString());
  const [cycleDay, setCycleDay] = useState(String(normalizeCycleStartDay(cycleStartDay)));
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUpdatingCycle, setIsUpdatingCycle] = useState(false);
  const { toast } = useToast();

  const normalizedCycle = normalizeCycleStartDay(cycleStartDay);

  useEffect(() => {
    setBudgetInput(weeklyBudget.toString());
  }, [weeklyBudget]);

  useEffect(() => {
    setCycleDay(String(normalizeCycleStartDay(cycleStartDay)));
  }, [cycleStartDay]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const newBudget = parseFloat(budgetInput);
    if (isNaN(newBudget) || newBudget < 0) {
      toast({
        title: "Invalid Budget",
        description: "Please enter a valid budget amount.",
        variant: "destructive",
      });
      return;
    }

    setIsUpdating(true);

    try {
      await onUpdateBudget(newBudget);
      toast({
        title: "Budget Updated! 🎯",
        description: `Weekly budget set to ${formatINR(newBudget)}.`,
        className: "bg-success text-success-foreground glow-success",
      });
    } catch (err) {
      toast({
        title: "Error",
        description:
          err instanceof ApiError
            ? err.message
            : "Failed to update budget. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCycleSave = async () => {
    if (!onUpdateCycleStartDay) return;
    const day = parseInt(cycleDay, 10);
    if (!Number.isInteger(day) || day < 1 || day > 28) {
      toast({
        title: "Invalid day",
        description: "Choose a day between 1 and 28.",
        variant: "destructive",
      });
      return;
    }

    setIsUpdatingCycle(true);
    try {
      await onUpdateCycleStartDay(day);
      toast({
        title: "Billing cycle updated",
        description: describeBillingCycle(day),
        className: "bg-success text-success-foreground glow-success",
      });
    } catch (err) {
      toast({
        title: "Error",
        description:
          err instanceof ApiError
            ? err.message
            : "Failed to update billing cycle. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUpdatingCycle(false);
    }
  };

  return (
    <div className="space-y-6">
    <Card className="glass border-accent/20 animate-slide-up">
      <CardHeader className="text-center">
        <CardTitle className="text-xl font-bold text-foreground flex items-center justify-center gap-2">
          <Target className="h-5 w-5 text-accent" />
          Weekly Budget Setup
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="budget" className="text-foreground font-medium">
              Weekly Budget Amount
            </Label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="budget"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                className="pl-10 glass border-accent/30 focus:border-accent focus:ring-accent/50 transition-smooth text-lg font-semibold"
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Set your weekly spending limit to get budget alerts and insights.
            </p>
          </div>

          <Button
            type="submit"
            variant="electric"
            size="lg"
            className="w-full"
            disabled={isUpdating}
          >
            <Save className="mr-2 h-4 w-4" />
            {isUpdating ? 'Updating...' : 'Update Budget'}
          </Button>
        </form>

        {weeklyBudget > 0 && (
          <div className="mt-4 p-3 glass rounded-lg border border-accent/20">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Current weekly budget</p>
              <p className="text-2xl font-bold text-accent">
                {formatINRPrivacy(weeklyBudget, privacyMode)}
              </p>
            </div>
          </div>
        )}

        {onManageGroups && (
          <div className="mt-4 flex justify-center">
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
          </div>
        )}
      </CardContent>
    </Card>

    {onUpdateCycleStartDay && (
      <Card className="glass border-primary/20 animate-slide-up">
        <CardHeader className="text-center">
          <CardTitle className="text-xl font-bold text-foreground">
            Month starts on
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cycle-start-day" className="text-foreground font-medium">
              Billing cycle start day
            </Label>
            <Select value={cycleDay} onValueChange={setCycleDay}>
              <SelectTrigger id="cycle-start-day" className="glass border-primary/30">
                <SelectValue placeholder="Day of month" />
              </SelectTrigger>
              <SelectContent>
                {CYCLE_DAY_OPTIONS.map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    {d === 1 ? "1 (calendar month)" : String(d)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              {describeBillingCycle(parseInt(cycleDay, 10) || normalizedCycle)}
            </p>
          </div>
          <Button
            type="button"
            variant="electric"
            size="lg"
            className="w-full"
            disabled={isUpdatingCycle || cycleDay === String(normalizedCycle)}
            onClick={handleCycleSave}
          >
            <Save className="mr-2 h-4 w-4" />
            {isUpdatingCycle ? "Saving…" : "Save billing cycle"}
          </Button>
        </CardContent>
      </Card>
    )}
    </div>
  );
}