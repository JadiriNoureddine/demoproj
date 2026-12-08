import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold [&_svg]:size-3.5",
  {
    variants: {
      tone: {
        orange: "bg-status-todo-bg text-status-todo",
        blue: "bg-status-progress-bg text-status-progress",
        violet: "bg-status-review-bg text-status-review",
        green: "bg-status-closed-bg text-status-closed",
        red: "bg-danger/10 text-danger",
        slate: "bg-surface-muted text-ink-muted",
        amber: "bg-amber-100 text-amber-800",
      },
    },
    defaultVariants: { tone: "slate" },
  },
);

function Badge({ className, tone, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export { Badge, badgeVariants };
