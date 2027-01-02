'use client'

import { Loader2, ShoppingBag, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { CATEGORY_OPTIONS } from '@/lib/products'
import { dashBtn } from '../page-header'

const STORAGE_KEY = 'liriou:shopee-categorias'
const field =
  'h-11 w-full rounded-xl border-[1.5px] border-linho bg-white px-3 text-[14px] outline-none focus:border-noite-900'

/**
 * Exportar para a Shopee: a dona envia o modelo de criação em massa baixado na Shopee
 * e recebe o mesmo arquivo com os produtos preenchidos (cores como variação "Cor").
 */
export function ShopeeExportDialog() {
  const ref = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [categories, setCategories] = useState<Record<string, string>>({})

  // IDs de categoria da Shopee ficam salvos neste navegador
  useEffect(() => {
    try {
      setCategories(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'))
    } catch {}
  }, [])

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const form = new FormData(e.currentTarget)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(categories))
    } catch {}
    setPending(true)
    try {
      const res = await fetch('/dashboard/estoque/exportar/shopee', { method: 'POST', body: form })
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        return setError(body?.error ?? 'Não foi possível gerar a planilha.')
      }
      const blob = await res.blob()
      const name = res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'shopee-liriou.xlsx'
      const url = URL.createObjectURL(blob)
      const a = Object.assign(document.createElement('a'), { href: url, download: name })
      a.click()
      URL.revokeObjectURL(url)
      const rows = Number(res.headers.get('X-Rows') ?? 0)
      toast.success(`Planilha da Shopee pronta: ${rows} ${rows === 1 ? 'linha' : 'linhas'}. Envie em Produtos › Criação em massa.`)
      ref.current?.close()
    } catch {
      setError('Sem conexão. Tente de novo.')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={dashBtn.outline}>
        <ShoppingBag className="size-4" aria-hidden /> Exportar p/ Shopee
      </button>
      <dialog
        ref={ref}
        aria-labelledby="shopee-titulo"
        className="m-auto w-[min(520px,calc(100vw-32px))] rounded-[24px] bg-leite p-0 text-tinta shadow-2xl backdrop:bg-noite-950/60"
      >
        <form onSubmit={submit} className="max-h-[calc(100dvh-48px)] overflow-y-auto p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="shopee-titulo" className="font-serif text-[26px] leading-tight text-noite-900">
              Exportar para a Shopee
            </h2>
            <button type="button" onClick={() => ref.current?.close()} aria-label="Fechar" className="rounded-full p-2 hover:bg-linho">
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] text-musgo">
            <li>Na Shopee: Produtos › Criação em massa › baixe o <strong className="text-tinta">modelo básico</strong>.</li>
            <li>Envie o arquivo aqui: ele volta preenchido, com as cores de cada modelo como variação “Cor”.</li>
            <li>Na Shopee, envie o arquivo preenchido na mesma tela.</li>
          </ol>

          <label className="mt-5 block">
            <span className="mb-1 block text-[13px] font-medium">Modelo da Shopee (.xlsx)</span>
            <span className="flex items-center gap-2 rounded-xl border-[1.5px] border-dashed border-linho bg-white px-3 py-2.5 focus-within:border-noite-900">
              <Upload className="size-4 shrink-0 text-musgo" aria-hidden />
              <input
                type="file"
                name="template"
                required
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="min-w-0 flex-1 text-[13px] file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-linho file:px-3 file:py-1.5 file:text-[13px] file:font-medium"
              />
            </span>
          </label>

          <label className="mt-4 flex items-start gap-2 text-[14px]">
            <input type="checkbox" name="somenteVitrine" value="1" defaultChecked className="mt-1 size-4 accent-noite-900" />
            <span>
              Só o que está <strong>na vitrine da loja</strong>
              <span className="block text-[12px] text-musgo">As cores conferidas e publicadas em Anúncios com cores. Desmarque para levar tudo.</span>
            </span>
          </label>

          <fieldset className="mt-4">
            <legend className="text-[13px] font-medium">ID da categoria na Shopee (opcional)</legend>
            <p className="text-[12px] text-musgo">
              Número da categoria (aba “Categoria” da Shopee). Em branco, você escolhe a categoria na Shopee depois.
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {CATEGORY_OPTIONS.map((c) => (
                <label key={c.value} className="block">
                  <span className="mb-0.5 block text-[12px] text-musgo">{c.label}</span>
                  <input
                    name={`categoria_${c.value}`}
                    inputMode="numeric"
                    pattern="\d{1,12}"
                    value={categories[c.value] ?? ''}
                    onChange={(e) => setCategories((cur) => ({ ...cur, [c.value]: e.target.value.replace(/\D/g, '') }))}
                    placeholder="ex.: 100631"
                    className={field}
                  />
                </label>
              ))}
            </div>
          </fieldset>

          <p className="mt-4 rounded-xl bg-white p-3 text-[12px] text-musgo">
            Kits em que a cliente escolhe as cores ficam de fora (a Shopee não tem essa escolha). Dados fiscais (NCM, CFOP…)
            ficam em branco para você conferir na Shopee.
          </p>

          {error && (
            <p role="alert" className="mt-3 text-[13px] font-medium text-rubor">
              {error}
            </p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => ref.current?.close()} className={dashBtn.ghost}>
              Cancelar
            </button>
            <button type="submit" disabled={pending} className={dashBtn.primary}>
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Gerar planilha da Shopee
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}
