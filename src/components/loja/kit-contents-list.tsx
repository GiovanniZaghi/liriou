import type { KitContentLine } from '@/lib/api/types'
import { cn } from '@/lib/utils'

/** "O que vem no kit": uma linha por peça, com a cor e a marca de quem escolheu. Sem estado (serve à loja e ao painel). */
export function KitContentsList({
  contents,
  className,
  chosenLabel = 'sua escolha',
}: {
  contents: KitContentLine[]
  className?: string
  /** Texto ao lado das cores escolhidas pela cliente ("sua escolha" na loja, "escolha da cliente" no painel) */
  chosenLabel?: string
}) {
  if (!contents.length) return null
  return (
    <ul className={cn('space-y-1', className)} aria-label="O que vem no kit">
      {contents.map((c, i) => (
        <li key={`${c.productId ?? c.name}-${i}`} className="flex items-center gap-1.5">
          <span
            className="size-2.5 shrink-0 rounded-full border border-black/10"
            style={{ backgroundColor: c.colorHex ?? 'transparent' }}
            aria-hidden
          />
          <span>
            <span className="font-medium tabular-nums">{c.quantity}×</span> {c.name}
            {c.colorName && !c.name.toLowerCase().includes(c.colorName.toLowerCase()) && ` · ${c.colorName}`}
            {c.chosen && <span className="opacity-70"> ({chosenLabel})</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}
