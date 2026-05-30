"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Calendar as CalendarLucide } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function parseYmdToLocalDate(ymd: string | null): Date {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    return new Date();
  }
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

type DatePickerFieldProps = {
  id?: string;
  value: Date;
  onChange: (date: Date) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
};

export function DatePickerField({
  id,
  value,
  onChange,
  disabled,
  className,
  placeholder = "Pick a date",
}: DatePickerFieldProps) {
  const [open, setOpen] = useState(false);
  const valid = value && !isNaN(value.getTime());

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            "h-10 w-full justify-start gap-2 px-3 text-left font-normal md:text-sm",
            !valid && "text-muted-foreground",
            className,
          )}
        >
          <CalendarLucide
            className="h-4 w-4 shrink-0 text-primary opacity-90"
            aria-hidden
          />
          <span className="truncate">
            {valid ? format(value, "dd MMM yyyy") : placeholder}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto border border-border bg-popover p-0 text-popover-foreground shadow-md"
        align="start"
      >
        <Calendar
          mode="single"
          selected={valid ? value : undefined}
          onSelect={(d) => {
            if (d) {
              onChange(d);
              setOpen(false);
            }
          }}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}
