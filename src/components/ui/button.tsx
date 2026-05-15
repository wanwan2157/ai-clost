import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
};

export function buttonStyles(
  variant: NonNullable<ButtonProps["variant"]> = "primary",
  size: NonNullable<ButtonProps["size"]> = "md"
) {
  return cn(
    "inline-flex items-center justify-center rounded-full font-medium transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/35 disabled:cursor-not-allowed disabled:opacity-50",
    variant === "primary" &&
      "bg-[var(--accent-strong)] text-[var(--button-foreground)] shadow-[0_18px_34px_rgba(28,61,56,0.18)] hover:-translate-y-0.5 hover:bg-[var(--accent)]",
    variant === "secondary" &&
      "border border-[var(--line)] bg-[var(--surface)] text-[var(--foreground)] backdrop-blur hover:border-[var(--accent)]/30 hover:bg-[var(--surface-strong)]",
    variant === "ghost" &&
      "bg-transparent text-[var(--foreground)] hover:bg-[var(--surface)]",
    size === "sm" && "h-10 px-4 text-sm",
    size === "md" && "h-11 px-5 text-sm",
    size === "lg" && "h-12 px-6 text-base"
  );
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonProps) {
  return <button className={cn(buttonStyles(variant, size), className)} {...props} />;
}
