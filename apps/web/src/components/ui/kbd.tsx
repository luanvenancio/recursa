import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/**
 * Tecla de atalho. Uma forma só em todo o app: 16px de altura, 10px de texto, raio pequeno.
 * `sobrePrimario` é para quando a tecla fica dentro de um botão escuro.
 */
export function Kbd({
  children,
  sobrePrimario,
  className,
}: {
  children: ReactNode;
  sobrePrimario?: boolean;
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        "inline-flex h-4 min-w-4 items-center justify-center rounded-sm border px-1 font-sans text-[10px] font-medium",
        sobrePrimario
          ? "border-primary-foreground/30 text-primary-foreground/80"
          : "bg-muted text-muted-foreground",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
