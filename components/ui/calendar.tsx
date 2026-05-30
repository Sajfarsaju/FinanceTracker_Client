import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      classNames={{
        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
        month: "space-y-4",
        caption: "flex justify-center pt-1 relative items-center",
        caption_label: "text-sm font-medium",
        nav: "space-x-1 flex items-center",
        nav_button: cn(
          buttonVariants({ variant: "outline" }),
          // Disable global button hover:scale so the popover grid stays stable
          "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 hover:scale-100 active:scale-100 transition-opacity"
        ),
        nav_button_previous: "absolute left-1",
        nav_button_next: "absolute right-1",
        table: "w-full border-collapse space-y-1",
        head_row: "flex",
        head_cell:
          "text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]",
        row: "flex w-full mt-2",
        // No cell fill behind selected day (avoids “square” behind round pills in single mode).
        // Range pickers can override via classNames prop if needed.
        cell: "h-9 w-9 text-center text-sm p-0 relative focus-within:relative focus-within:z-20 [&:has([aria-selected].day-range-end)]:rounded-r-md first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md",
        day: cn(
          buttonVariants({ variant: "ghost" }),
          // No scale/transform on hover — avoids jitter inside date-picker popovers
          "h-9 w-9 p-0 font-normal rounded-full aria-selected:opacity-100 hover:scale-100 active:scale-100 focus:scale-100 transition-colors duration-150"
        ),
        day_range_end: "day-range-end",
        // Selected day: filled accent pill (consistent for any date, including today).
        day_selected:
          "rounded-full bg-accent text-accent-foreground hover:bg-accent/90 hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground font-medium shadow-sm",
        // Today when not selected: outline only. When selected, ring clears so pill fill reads cleanly.
        day_today:
          "font-semibold text-foreground bg-transparent ring-2 ring-inset ring-accent/90 rounded-full [&[aria-selected='true']]:ring-0",
        day_outside:
          "day-outside text-muted-foreground opacity-50 aria-selected:bg-accent/50 aria-selected:text-muted-foreground aria-selected:opacity-30",
        day_disabled: "text-muted-foreground opacity-50",
        day_range_middle:
          "aria-selected:bg-accent aria-selected:text-accent-foreground",
        day_hidden: "invisible",
        ...classNames,
      }}
      components={{
        IconLeft: ({ ..._props }) => <ChevronLeft className="h-4 w-4" />,
        IconRight: ({ ..._props }) => <ChevronRight className="h-4 w-4" />,
      }}
      {...props}
    />
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
