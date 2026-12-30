import { RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

/** Aviso de estoque somente leitura: o saldo vem do Synk (ERP). */
export function SynkStockNotice({ compact = false, className }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <span title="O saldo vem do Synk. Ajuste por lá." className={cn('inline-flex items-center gap-1 text-[12px] font-medium text-musgo', className)}>
        <RefreshCw className="size-3" aria-hidden /> Estoque gerenciado pelo Synk
      </span>
    )
  }
  return (
    <p className={cn('flex items-start gap-2 rounded-2xl border border-linho bg-leite px-4 py-3 text-[13px] text-tinta', className)}>
      <RefreshCw className="mt-0.5 size-4 shrink-0 text-musgo" aria-hidden />
      <span>
        <strong className="font-semibold text-noite-900">Estoque gerenciado pelo Synk.</strong> Entradas, saídas e ajustes são feitos
        no Synk e chegam aqui sozinhos. As vendas da loja continuam reservando e baixando o estoque normalmente.{' '}
        <Link href="/dashboard/configuracoes/integracoes" className="font-medium underline">
          Ver integração
        </Link>
      </span>
    </p>
  )
}
