import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[28px] border border-[var(--line)] bg-[var(--card)] p-5 shadow-[0_18px_48px_rgba(38,34,29,0.08)] backdrop-blur",
        className
      )}
      {...props}
    />
  );
}
