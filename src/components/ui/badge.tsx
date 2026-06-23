import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "online" | "offline" | "neutral" | "brand";

const variants: Record<BadgeVariant, string> = {
  // Online = verde marca; Offline = gris/neutro (NUNCA rojo/naranja — UX-DR5).
  online:
    "border-green-600/40 bg-green-100 text-green-700 dark:border-green-700/50 dark:bg-green-900/40 dark:text-green-400",
  offline:
    "border-zinc-300 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
  neutral:
    "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300",
  brand:
    "border-green-600/40 bg-green-100 text-green-700 dark:border-green-700/50 dark:bg-green-900/30 dark:text-green-300",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

function Badge({ className, variant = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

export { Badge };
