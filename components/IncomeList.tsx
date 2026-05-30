"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Trash2, TrendingUp, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/utils/financeUtils";
import { formatINRPrivacy, privacyLabel } from "@/utils/privacyDisplay";
import { usePrivacyMode } from "@/hooks/usePrivacyMode";
import type { Income } from "@/lib/types";

interface IncomeListProps {
  income: Income[];
  onDeleteIncome: (id: string) => void;
}

export function IncomeList({ income, onDeleteIncome }: IncomeListProps) {
  const { privacyMode } = usePrivacyMode();
  const totalIncome = income.reduce((sum, item) => sum + Number(item.amount), 0);
  const thisMonth = new Date().getMonth();
  const thisYear = new Date().getFullYear();
  
  const monthlyIncome = income.filter(item => {
    const itemDate = new Date(item.date);
    return itemDate.getMonth() === thisMonth && itemDate.getFullYear() === thisYear;
  });
  
  const monthlyTotal = monthlyIncome.reduce((sum, item) => sum + Number(item.amount), 0);

  const getSourceColor = (source: string) => {
    const colors: Record<string, string> = {
      'Salary': 'bg-blue-500/10 text-blue-500 border-blue-500/20',
      'Freelance': 'bg-purple-500/10 text-purple-500 border-purple-500/20',
      'Business': 'bg-green-500/10 text-green-500 border-green-500/20',
      'Investment': 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
      'Rental': 'bg-orange-500/10 text-orange-500 border-orange-500/20',
      'Gift': 'bg-pink-500/10 text-pink-500 border-pink-500/20',
      'Other': 'bg-gray-500/10 text-gray-500 border-gray-500/20',
    };
    return colors[source] || colors['Other'];
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className="space-y-6"
    >
      <Card className="glass-card border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <TrendingUp className="h-5 w-5 text-green-500" />
            <span>Income Overview</span>
          </CardTitle>
          <CardDescription>
            Track your earnings and income sources
          </CardDescription>
        </CardHeader>
        
        <CardContent>
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="text-center p-4 bg-green-500/5 rounded-lg border border-green-500/20">
              <p className="text-sm text-muted-foreground">Total Income</p>
              <p className="text-2xl font-bold text-green-500">
                {formatINRPrivacy(totalIncome, privacyMode)}
              </p>
            </div>
            <div className="text-center p-4 bg-primary/5 rounded-lg border border-primary/20">
              <p className="text-sm text-muted-foreground">This Month</p>
              <p className="text-2xl font-bold text-primary">
                {formatINRPrivacy(monthlyTotal, privacyMode)}
              </p>
            </div>
          </div>

          {income.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-8"
            >
              <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground text-lg">No income recorded yet</p>
              <p className="text-sm text-muted-foreground">Add your first income entry to get started!</p>
            </motion.div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence>
                {income.map((item, index) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 20, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -20, scale: 0.95 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    className="p-4 bg-gradient-to-r from-green-500/5 to-transparent rounded-lg border border-border/50 hover:border-green-500/30 transition-all duration-200 group"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="font-semibold text-green-500 text-lg">
                            {formatINRPrivacy(Number(item.amount), privacyMode)}
                          </h3>
                          <div className="flex items-center space-x-2">
                            <Badge className={`${getSourceColor(item.source)} hover:text-white`}>
                              {privacyLabel(privacyMode, item.source)}
                            </Badge>
                            <motion.div
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                            >
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onDeleteIncome(item.id)}
                                className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 text-destructive hover:text-destructive hover:bg-destructive/10"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </motion.div>
                          </div>
                        </div>
                        
                        {item.description && (
                          <p className="text-sm text-muted-foreground mb-2">
                            {privacyMode ? "••••" : item.description}
                          </p>
                        )}
                        
                        <div className="flex items-center text-xs text-muted-foreground">
                          <Calendar className="h-3 w-3 mr-1" />
                          {formatDate(item.date)}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}