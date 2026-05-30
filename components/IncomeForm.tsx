import { useState } from "react";
import { motion } from "framer-motion";
import { Plus, TrendingUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { getIncomeSources } from "@/utils/financeUtils";
import { useCustomCategories } from "@/hooks/useCustomCategories";
import { CustomCategoryModal } from "@/components/CustomCategoryModal";
import { DatePickerField, parseYmdToLocalDate } from "@/components/DatePickerField";
import React from "react";

interface IncomeFormProps {
  onAddIncome: (income: {
    amount: number;
    source: string;
    description: string;
    date: string;
  }) => void;
}

export function IncomeForm({ onAddIncome }: IncomeFormProps) {
  const [amount, setAmount] = useState(() => {
    const saved = localStorage.getItem('incomeForm_amount');
    return saved || "";
  });
  const [source, setSource] = useState(() => {
    const saved = localStorage.getItem('incomeForm_source');
    return saved || "";
  });
  const [description, setDescription] = useState(() => {
    const saved = localStorage.getItem('incomeForm_description');
    return saved || "";
  });
  const [date, setDate] = useState<Date>(() => {
    const saved = localStorage.getItem("incomeForm_date");
    return saved ? parseYmdToLocalDate(saved.slice(0, 10)) : new Date();
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSourceModal, setShowSourceModal] = useState(false);
  const { customSources, addCustomSource, deleteCustomSource } = useCustomCategories();

  const defaultSources = getIncomeSources();
  const allSources = [...defaultSources, ...customSources];

  // Save form data to localStorage whenever it changes
  const saveFormData = () => {
    localStorage.setItem('incomeForm_amount', amount);
    localStorage.setItem('incomeForm_source', source);
    localStorage.setItem('incomeForm_description', description);
    localStorage.setItem("incomeForm_date", format(date, "yyyy-MM-dd"));
  };

  // Save data whenever any field changes
  React.useEffect(() => {
    saveFormData();
  }, [amount, source, description, date]);

  const clearFormData = () => {
    localStorage.removeItem('incomeForm_amount');
    localStorage.removeItem('incomeForm_source');
    localStorage.removeItem('incomeForm_description');
    localStorage.removeItem('incomeForm_date');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !source) return;

    setIsSubmitting(true);
    
    try {
      await onAddIncome({
        amount: parseFloat(amount),
        source,
        description,
        date: format(date, "yyyy-MM-dd"),
      });

      // Reset form and clear localStorage
      setAmount("");
      setSource("");
      setDescription("");
      setDate(new Date());
      clearFormData();
    } catch (error) {
      console.error("Error adding income:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSourceChange = (value: string) => {
    if (value === "add-custom") {
      setShowSourceModal(true);
    } else {
      setSource(value);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <Card className="glass-card border-border/50 hover:border-primary/30 transition-all duration-300">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <motion.div
              className="w-8 h-8 bg-green-500/10 rounded-lg flex items-center justify-center"
              whileHover={{ scale: 1.1, rotate: 5 }}
              transition={{ type: "spring", stiffness: 400, damping: 10 }}
            >
              <TrendingUp className="h-4 w-4 text-green-500" />
            </motion.div>
            <span>Add Income</span>
          </CardTitle>
          <CardDescription>
            Record your earnings and track your income sources
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="amount">Amount (₹)</Label>
                <Input
                  id="amount"
                  type="number"
                  placeholder="5000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                  min="0"
                  step="0.01"
                  className="transition-all duration-200 focus:ring-2 focus:ring-green-500/20"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="date">Date</Label>
                <DatePickerField
                  id="date"
                  value={date}
                  onChange={setDate}
                  className="transition-all duration-200 focus-visible:ring-2 focus-visible:ring-green-500/30"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="source">Income Source</Label>
              <Select value={source} onValueChange={handleSourceChange} required>
                <SelectTrigger className="transition-all duration-200 focus:ring-2 focus:ring-primary/20">
                  <SelectValue placeholder="Select income source" />
                </SelectTrigger>
                <SelectContent className="glass border-primary/30">
                  {allSources.map((sourceOption) => (
                    <div key={sourceOption} className="relative group">
                      <SelectItem
                        value={sourceOption}
                        className="hover:bg-primary/10 pr-8"
                      >
                        {sourceOption}
                      </SelectItem>
                      {customSources.includes(sourceOption) && (
                        <button
                          type="button"
                          className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center justify-center h-5 w-5 text-muted-foreground hover:text-destructive cursor-pointer opacity-70 group-hover:opacity-100"
                          aria-label="Delete income source"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteCustomSource(sourceOption);
                            setSource((prev) => (prev === sourceOption ? "" : prev));
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  <SelectItem value="add-custom" className="hover:bg-accent/10 border-t border-border/50 focus:bg-accent/10">
                    <span className="flex items-center text-accent hover:text-white font-medium cursor-pointer" title="Add your own income source">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Custom Source
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description (Optional)</Label>
              <Textarea
                id="description"
                placeholder="Additional details about this income..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="transition-all duration-200 focus:ring-2 focus:ring-primary/20 resize-none"
                rows={3}
              />
            </div>

            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-medium py-2 px-4 rounded-lg transition-all duration-200 disabled:opacity-50"
                disabled={isSubmitting || !amount || !source}
              >
                <motion.div
                  className="flex items-center justify-center space-x-2"
                  initial={false}
                  animate={{ scale: isSubmitting ? 0.95 : 1 }}
                >
                  <Plus className="h-4 w-4" />
                  <span>{isSubmitting ? "Adding..." : "Add Income"}</span>
                </motion.div>
              </Button>
            </motion.div>
          </form>

          <CustomCategoryModal
            isOpen={showSourceModal}
            onClose={() => setShowSourceModal(false)}
            onAdd={async (name) => {
              const t = name.trim();
              if (!t) return;
              await addCustomSource(t);
              setSource(t);
            }}
            type="source"
          />
        </CardContent>
      </Card>
    </motion.div>
  );
}