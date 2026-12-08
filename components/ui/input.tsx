import * as React from "react";
import { cn } from "@/lib/utils";

export const fieldClass =
  "w-full min-w-0 rounded-md border border-line bg-white px-3 text-[15px] text-ink shadow-xs outline-none transition-[color,box-shadow] placeholder:text-ink-faint focus-visible:border-brand-teal focus-visible:ring-[3px] focus-visible:ring-brand-teal/20 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger aria-invalid:ring-danger/15";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(fieldClass, "h-11", className)} {...props} />;
}

export { Input };
