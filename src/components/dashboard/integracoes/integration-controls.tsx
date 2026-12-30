'use client'

import { Check, Copy, KeyRound, Loader2, RotateCw, Trash2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import {
  createIntegrationKeyAction,
  resendDeliveryAction,
  revokeIntegrationKeyAction,
  setStockManagedExternallyAction,
} from '@/app/actions/integration'
import { cn } from '@/lib/utils'
import { dashBtn, dashControl } from '../page-header'

/** Gera a chave e mostra uma única vez (some ao recarregar a página). */
export function GenerateKeyForm() {
  const [name, setName] = useState('Synk')
  const [secret, setSecret] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [pending, startTransition] = useTransition()

  const generate = () =>
    startTransition(async () => {
      const res = await createIntegrationKeyAction(name)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setSecret(res.secret)
      setCopied(false)
    })

  const copy = async () => {
    if (!secret) return
    await navigator.clipboard.writeText(secret)
    setCopied(true)
  }

  if (secret) {
    return (
      <div className="rounded-2xl border border-folha/40 bg-folha/5 p-4">
        <p className="mb-2 text-[14px] font-semibold text-noite-900">Chave gerada. Copie agora: ela não aparece de novo.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <code className="min-w-0 flex-1 rounded-xl border border-linho bg-white px-3 py-2.5 font-mono text-[13px] break-all select-all">{secret}</code>
          <button type="button" onClick={copy} className={dashBtn.primary}>
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? 'Copiada' : 'Copiar'}
          </button>
        </div>
        <p className="mt-2 text-[13px] text-musgo">
          Cole no Synk, no campo da chave da Líriou. Ela vai no cabeçalho <code>Authorization: Bearer …</code> das chamadas.
        </p>
        <button type="button" onClick={() => setSecret(null)} className={cn(dashBtn.ghost, 'mt-2 -ml-3')}>
          Já copiei, fechar
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <label className="sr-only" htmlFor="key-name">
        Nome da chave
      </label>
      <input
        id="key-name"
        value={name}
        onChange={(e) => setName(e.target.value.slice(0, 80))}
        placeholder="Ex.: Synk"
        className={cn(dashControl, 'w-full min-w-0 sm:flex-1')}
      />
      <button type="button" onClick={generate} disabled={pending} className={dashBtn.primary}>
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <KeyRound className="size-4" aria-hidden />} Gerar chave
      </button>
    </div>
  )
}

export function RevokeKeyButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition()
  const revoke = () => {
    if (!window.confirm(`Revogar a chave “${name}”? Quem usa essa chave para de conseguir acessar na hora.`)) return
    startTransition(async () => {
      const res = await revokeIntegrationKeyAction(id)
      if (res.ok) toast.success('Chave revogada.')
      else toast.error(res.error ?? 'Não foi possível revogar.')
    })
  }
  return (
    <button type="button" onClick={revoke} disabled={pending} className={cn(dashBtn.ghost, 'text-rubor hover:bg-rubor/10')}>
      {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Trash2 className="size-3.5" aria-hidden />} Revogar
    </button>
  )
}

export function ResendDeliveryButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition()
  const resend = () =>
    startTransition(async () => {
      const res = await resendDeliveryAction(id)
      if (res.ok) toast.success('Voltou para a fila. Será enviado em alguns segundos.')
      else toast.error(res.error ?? 'Não foi possível reenviar.')
    })
  return (
    <button type="button" onClick={resend} disabled={pending} className={dashBtn.ghost}>
      {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RotateCw className="size-3.5" aria-hidden />} Reenviar
    </button>
  )
}

/** Normalmente o Synk liga sozinho (PUT /settings). Aqui serve para desfazer se a integração sair do ar. */
export function StockModeToggle({ external }: { external: boolean }) {
  const [pending, startTransition] = useTransition()
  const toggle = () => {
    const next = !external
    const msg = next
      ? 'Passar o estoque para o Synk? O painel deixa de lançar entradas e saídas.'
      : 'Voltar a controlar o estoque pelo painel? Faça isso só se a integração com o Synk for desligada.'
    if (!window.confirm(msg)) return
    startTransition(async () => {
      const res = await setStockManagedExternallyAction(next)
      if (res.ok) toast.success(next ? 'Estoque agora gerenciado pelo Synk.' : 'Estoque de volta ao painel.')
      else toast.error(res.error ?? 'Não foi possível salvar.')
    })
  }
  return (
    <button type="button" onClick={toggle} disabled={pending} className={dashBtn.outline}>
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {external ? 'Voltar o estoque para o painel' : 'Passar o estoque para o Synk'}
    </button>
  )
}
