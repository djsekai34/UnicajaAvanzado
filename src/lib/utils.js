import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

// Une clases de Tailwind resolviendo conflictos (la última gana):
// cn('p-2', cond && 'p-4') → 'p-4'
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
