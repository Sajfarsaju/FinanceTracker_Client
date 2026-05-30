"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  resolveExpenseCategoryDisplay,
  type ExpenseCategoryOption,
} from "@/utils/financeUtils";

export type ExpenseCategoryComboboxProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: ExpenseCategoryOption[];
  /** Profile custom labels (Trash only when category is custom AND in this list). */
  customCategoryLabels: string[];
  onAddCustomClick: () => void;
  onDeleteCustomCategory: (label: string) => void;
  disabled?: boolean;
  triggerClassName?: string;
};

export function ExpenseCategoryCombobox({
  id,
  value,
  onChange,
  options,
  customCategoryLabels,
  onAddCustomClick,
  onDeleteCustomCategory,
  disabled,
  triggerClassName,
}: ExpenseCategoryComboboxProps) {
  const [open, setOpen] = React.useState(false);

  const selectedLabel = React.useMemo(() => {
    if (!value.trim()) return null;
    const opt = options.find((o) => o.value === value);
    if (opt) return opt.label;
    return resolveExpenseCategoryDisplay(value).label;
  }, [options, value]);

  const canDeleteCustom = React.useCallback(
    (cat: ExpenseCategoryOption) =>
      cat.color === "expense-custom" &&
      customCategoryLabels.some(
        (c) =>
          String(c).trim().toLowerCase() === cat.label.trim().toLowerCase(),
      ),
    [customCategoryLabels],
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          disabled={disabled}
          className={cn(
            "glass h-auto min-h-11 w-full justify-between border-primary/30 px-3 py-2 text-left font-normal hover:bg-muted/40",
            triggerClassName,
          )}
        >
          <span
            className={cn(
              "truncate",
              !selectedLabel ? "text-muted-foreground" : undefined,
            )}
          >
            {selectedLabel ?? "Select category"}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="max-h-[min(420px,70vh)] w-[min(24rem,calc(100vw-2rem))] border-primary/25 bg-popover p-0 shadow-lg sm:w-[var(--radix-popover-trigger-width)]"
        align="start"
        sideOffset={4}
      >
        <Command>
          <CommandInput
            placeholder="Search categories…"
            className="h-11"
          />
          <CommandList>
            <CommandEmpty>No category matches.</CommandEmpty>
            <CommandGroup heading="Categories">
              {options.map((cat) => {
                const isSelected = value === cat.value;
                const searchable = `${cat.label} ${cat.value}`.trim();
                return (
                  <CommandItem
                    key={cat.value}
                    keywords={[
                      cat.label,
                      cat.value,
                      searchable,
                      ...cat.label
                        .toLowerCase()
                        .split(/\s+/)
                        .filter((w) => w.length > 1),
                    ]}
                    value={searchable}
                    onSelect={() => {
                      onChange(cat.value);
                      setOpen(false);
                    }}
                    className="flex items-center justify-between gap-2 pr-1"
                  >
                    <span className={cn("flex flex-1 min-w-0 items-center gap-2")}>
                      <Check
                        className={cn(
                          "h-4 w-4 shrink-0 opacity-0",
                          isSelected && "opacity-100 text-primary",
                        )}
                        aria-hidden
                      />
                      <span className={cn(cat.color, "truncate")}>
                        {cat.label}
                      </span>
                    </span>
                    {canDeleteCustom(cat) && (
                      <button
                        type="button"
                        className="inline-flex shrink-0 h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/15 hover:text-destructive opacity-70 hover:opacity-100 transition-opacity"
                        aria-label={`Delete category ${cat.label}`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onDeleteCustomCategory(cat.label);
                          if (isSelected) onChange("");
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </CommandItem>
                );
              })}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup>
              <CommandItem
                value="Add custom category new"
                keywords={["add", "custom", "category", "new", "plus"]}
                onSelect={() => {
                  setOpen(false);
                  onAddCustomClick();
                }}
                className="gap-2 text-accent-foreground whitespace-nowrap"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">Add custom category</span>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
