import { cn } from "@/lib/utils";

/** Page title row. On phones the title lives in the top bar, so only the description shows here. */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-7", className)}>
      <div className="min-w-0 space-y-1">
        <h1 className="hidden text-2xl font-semibold tracking-tight md:block lg:text-3xl">{title}</h1>
        {description && <p className="text-sm text-muted-foreground md:text-base">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
