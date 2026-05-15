import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  className
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      {eyebrow ? (
        <p className="text-xs uppercase tracking-[0.32em] text-[var(--muted)]">
          {eyebrow}
        </p>
      ) : null}
      <div className="space-y-1">
        <h2 className="font-serif-display text-[28px] leading-none text-[var(--foreground)] md:text-[36px]">
          {title}
        </h2>
        {subtitle ? (
          <p className="max-w-2xl text-sm leading-6 text-[var(--muted)] md:text-base">
            {subtitle}
          </p>
        ) : null}
      </div>
    </div>
  );
}
