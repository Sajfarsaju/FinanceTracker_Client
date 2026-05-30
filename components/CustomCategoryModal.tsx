import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CustomCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  /**
   * `source`: only passes name to `onAdd`.
   * `category`: passes `(name, group)` when requireGroup — group is required in UI before submit.
   */
  type: "category" | "source";
  /** Shown when `type === "category"` and `requireGroup` is true. */
  parentGroups?: string[];
  /** When true (default for category flows), Group select is required. */
  requireGroup?: boolean;
  onAdd: (name: string, group?: string) => void | Promise<void>;
}

export function CustomCategoryModal({
  isOpen,
  onClose,
  onAdd,
  type,
  parentGroups = [],
  requireGroup = type === "category",
}: CustomCategoryModalProps) {
  const [newItem, setNewItem] = useState("");
  const [groupPick, setGroupPick] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const effectiveParents = parentGroups.length > 0 ? parentGroups : ["Other"];

  useEffect(() => {
    if (!isOpen) return;
    setNewItem("");
    if (type === "category" && requireGroup) {
      setGroupPick((prev) =>
        prev &&
        effectiveParents.some(
          (g) => g.toLowerCase() === prev.trim().toLowerCase(),
        )
          ? prev
          : (effectiveParents[0] ?? ""),
      );
    } else setGroupPick("");
  }, [isOpen, type, requireGroup, effectiveParents]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.trim()) return;
    if (type === "category" && requireGroup && !groupPick.trim()) return;

    setIsSubmitting(true);
    try {
      if (type === "category" && requireGroup) {
        await onAdd(newItem.trim(), groupPick.trim());
      } else {
        await onAdd(newItem.trim());
      }
      setNewItem("");
      if (type === "category") setGroupPick(effectiveParents[0] ?? "");
      onClose();
    } catch (error) {
      console.error("Error adding custom item:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const disableSubmit =
    isSubmitting ||
    !newItem.trim() ||
    (type === "category" &&
      requireGroup &&
      (!groupPick.trim() || effectiveParents.length === 0));

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="w-full max-w-md"
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        onClick={(e) => e.stopPropagation()}
      >
        <Card className="glass-card border-border/50 bg-background/95 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">
              Add Custom {type === "category" ? "Subcategory" : "Income Source"}
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="newItem">
                  {type === "category" ? "Subcategory" : "Income Source"} Name
                </Label>
                <Input
                  id="newItem"
                  value={newItem}
                  onChange={(e) => setNewItem(e.target.value)}
                  placeholder={
                    type === "category"
                      ? "e.g., Coffee, Taxi"
                      : "e.g., Freelance, Investments"
                  }
                  className="transition-all duration-200 focus:ring-2 focus:ring-primary/20"
                  autoFocus
                />
              </div>

              {type === "category" && requireGroup && (
                <div className="space-y-2">
                  <Label htmlFor="cat-parent-group">
                    Group <span className="text-destructive">*</span>
                  </Label>
                  <Select value={groupPick} onValueChange={setGroupPick}>
                    <SelectTrigger
                      id="cat-parent-group"
                      className="border-primary/25"
                    >
                      <SelectValue placeholder="Choose parent group" />
                    </SelectTrigger>
                    <SelectContent>
                      {effectiveParents.map((g) => (
                        <SelectItem key={g} value={g}>
                          {g}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex space-x-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="flex-1"
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <motion.div
                  className="flex-1"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Button
                    type="submit"
                    className="w-full bg-gradient-to-r from-primary to-accent text-primary-foreground"
                    disabled={disableSubmit}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    {isSubmitting ? "Adding..." : "Add"}
                  </Button>
                </motion.div>
              </div>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
