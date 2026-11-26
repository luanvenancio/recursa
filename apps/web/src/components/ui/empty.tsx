import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

/**
 * Estado vazio no formato do Empty do ReUI/shadcn: ícone num quadrado suave, título, uma
 * frase e as ações. Usado para fila vazia, filtro sem resultado, erro e glosa fora da fila.
 */
export function Empty({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="empty"
      className={cn(
        "flex min-w-0 flex-1 flex-col items-center justify-center gap-5 rounded-lg border border-dashed p-8 text-center text-balance md:p-10",
        className,
      )}
      {...props}
    />
  );
}

export function EmptyHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="empty-header"
      className={cn("flex max-w-sm flex-col items-center gap-2", className)}
      {...props}
    />
  );
}

export function EmptyMedia({
  className,
  tom = "neutro",
  ...props
}: ComponentProps<"div"> & { tom?: "neutro" | "erro" }) {
  return (
    <div
      data-slot="empty-media"
      className={cn(
        "mb-1 flex size-10 shrink-0 items-center justify-center rounded-lg [&_svg]:size-5",
        tom === "erro" ? "bg-destructive/10 text-destructive" : "bg-muted text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function EmptyTitle({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="empty-title"
      className={cn("text-sm font-medium tracking-tight", className)}
      {...props}
    />
  );
}

export function EmptyDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="empty-description"
      className={cn("text-corpo text-muted-foreground", className)}
      {...props}
    />
  );
}

export function EmptyContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="empty-content"
      className={cn("flex flex-wrap items-center justify-center gap-2", className)}
      {...props}
    />
  );
}
