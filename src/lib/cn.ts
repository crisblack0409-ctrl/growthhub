import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Utilitário padrão shadcn/ui para combinar classes Tailwind sem conflitos. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
