'use client'

import { Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { Reel } from '@/lib/content'
import { groupIntoFamilies, preferredVariant } from '@/lib/families'
import { formatBRL } from '@/lib/format'
import { PRE_SALE_PATH } from '@/lib/site'
import { CartDrawer } from './cart-drawer'
import { CreatorModal } from './creator-modal'
import { CloseButton, Dialog } from './dialog'
import { ProductModal } from './product-modal'
import { useStore } from './store-provider'

const WELCOME_STORAGE_KEY = 'liriou:welcome-seen'

/** Renderiza o modal aberto no momento (um por vez) e agenda o pop-up de boas-vindas. */
export function StoreDialogs() {
  const { dialog, offerDialog, getProduct } = useStore()

  // Pop-up da lista VIP: 2s após a primeira visita da sessão
  useEffect(() => {
    try {
      if (sessionStorage.getItem(WELCOME_STORAGE_KEY)) return
      sessionStorage.setItem(WELCOME_STORAGE_KEY, '1')
    } catch {}
    const t = setTimeout(() => offerDialog({ type: 'welcome' }), 2000)
    return () => clearTimeout(t)
  }, [])

  if (!dialog) return null
  switch (dialog.type) {
    case 'cart':
      return <CartDrawer />
    case 'creator':
      return <CreatorModal />
    case 'search':
      return <SearchModal />
    case 'welcome':
      return <WelcomePopup />
    case 'reel':
      return <ReelModal reel={dialog.reel} />
    case 'product': {
      const product = getProduct(dialog.productId)
      return product ? <ProductModal key={product.id} product={product} /> : null
    }
  }
}

function WelcomePopup() {
  const { closeDialog } = useStore()
  return (
    <Dialog label="Ganhe 10% OFF" onClose={closeDialog} panelClassName="max-w-md p-8 text-center">
      <CloseButton onClick={closeDialog} />
      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-rosa-50 text-grafite">
        <Sparkles className="size-5" aria-hidden />
      </div>
      <span className="eyebrow text-salvia">Exclusivo Líriou</span>
      <h2 className="mt-1 font-serif text-2xl text-grafite">Ganhe 10% OFF na sua primeira compra</h2>
      <p className="mt-2 mb-6 text-xs leading-relaxed text-cinza">
        Cadastre-se na nossa Lista VIP para garantir benefícios exclusivos de pré-lançamento.
      </p>
      <Link
        href={PRE_SALE_PATH}
        onClick={closeDialog}
        className="block w-full rounded-xl bg-salvia py-3.5 text-center text-xs font-medium text-white shadow-md transition-all hover:bg-salvia-900"
      >
        Entrar para a Lista VIP
      </Link>
      <button type="button" onClick={closeDialog} className="mt-4 text-[11px] text-cinza underline hover:text-grafite">
        Continuar navegando na loja
      </button>
    </Dialog>
  )
}

function ReelModal({ reel }: { reel: Reel }) {
  const { closeDialog } = useStore()
  return (
    <Dialog label={reel.title} onClose={closeDialog} panelClassName="max-w-md overflow-hidden bg-black text-white">
      <CloseButton onClick={closeDialog} className="z-20 bg-white/20 text-white hover:bg-white/40" />
      <video
        src={reel.video}
        autoPlay
        controls
        playsInline
        loop
        className="max-h-[85vh] w-full bg-black object-contain"
      >
        Seu navegador não conseguiu reproduzir este vídeo.
      </video>
      {reel.caption && <p className="p-4 text-center font-serif text-lg">{reel.caption}</p>}
    </Dialog>
  )
}

function SearchModal() {
  const { closeDialog, openDialog, products } = useStore()
  const [query, setQuery] = useState('')
  const q = query.trim().toLocaleLowerCase('pt-BR')
  // Um resultado por modelo; abre na cor que bateu com a busca
  const results = q
    ? groupIntoFamilies(products).flatMap((f) => {
        const hits = f.variants.filter((p) => `${f.name} ${p.name} ${p.colorName ?? ''}`.toLocaleLowerCase('pt-BR').includes(q))
        return hits.length ? [{ family: f, product: preferredVariant(hits) }] : []
      })
    : []

  return (
    <Dialog label="Pesquisar produtos" variant="fullscreen" onClose={closeDialog} panelClassName="p-6 sm:p-12">
      <div className="mx-auto max-w-2xl">
        <div className="relative mb-8 flex items-center justify-between">
          <h2 className="font-serif text-xl">O que você está procurando?</h2>
          <CloseButton onClick={closeDialog} className="static" />
        </div>
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Digite o produto, cor ou ritual..."
          aria-label="Buscar"
          className="w-full rounded-2xl border border-borda bg-areia px-6 py-4 text-lg focus:border-salvia focus:outline-none"
        />
        <div className="mt-6 space-y-3" aria-live="polite">
          {q && results.length === 0 && <p className="text-xs text-cinza">Nenhum produto encontrado.</p>}
          {results.slice(0, 6).map(({ family, product: p }) => (
            <button
              key={family.key}
              type="button"
              onClick={() => openDialog({ type: 'product', productId: p.id })}
              className="flex w-full items-center justify-between rounded-2xl bg-algodao p-4 text-left transition-colors hover:bg-borda"
            >
              <span className="text-sm font-medium">
                {family.name}
                {family.variants.length > 1 && <span className="ml-2 text-xs font-normal text-cinza">{family.variants.length} cores</span>}
              </span>
              <span className="text-right text-xs font-semibold text-salvia">
                {p.compareAtPrice && p.compareAtPrice > p.price && (
                  <s className="mr-1.5 font-normal text-cinza">{formatBRL(p.compareAtPrice)}</s>
                )}
                {formatBRL(p.price)}
              </span>
            </button>
          ))}
          {q && (
            <Link
              href={`/vitrine?q=${encodeURIComponent(query.trim())}`}
              onClick={closeDialog}
              className="block pt-2 text-center text-xs font-semibold text-salvia hover:underline"
            >
              {results.length > 6 ? `Ver os ${results.length} resultados na vitrine` : 'Buscar na vitrine completa'}
            </Link>
          )}
        </div>
      </div>
    </Dialog>
  )
}
