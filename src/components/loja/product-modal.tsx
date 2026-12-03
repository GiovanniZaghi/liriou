'use client'

import { Check } from 'lucide-react'
import { useState } from 'react'
import type { CatalogKitComponent, CatalogProduct, KitSelection } from '@/lib/api/types'
import { siblingsOf, variantLabel } from '@/lib/families'
import { cn } from '@/lib/utils'
import { CloseButton, Dialog } from './dialog'
import { PriceTag, SwatchButton } from './product-card-view'
import { ProductReviews } from './product-reviews'
import { useStore } from './store-provider'
import { btnPrimary } from './styles'

export function ProductModal({ product: opened }: { product: CatalogProduct }) {
  const { closeDialog, addToCart, products } = useStore()
  const siblings = siblingsOf(products, opened)
  const [selectedId, setSelectedId] = useState(opened.id)
  const product = siblings.find((p) => p.id === selectedId) ?? opened
  const title = product.group?.name ?? product.name

  const images = [product.image, ...product.gallery]
  const [activeImage, setActiveImage] = useState<{ id: string; src: string } | null>(null)
  const active = activeImage?.id === product.id ? activeImage.src : images[0]

  const components = product.kit?.components ?? []
  const choiceUnits = components.reduce((n, c) => n + (c.kind === 'choice' ? c.quantity : 0), 0)
  // Uma cor por unidade de cada parte "escolha" (null = ainda não escolhida)
  const [picks, setPicks] = useState<Record<string, (string | null)[]>>({})
  const picked = components.reduce(
    (n, c) => n + (c.kind === 'choice' ? (picks[c.id] ?? []).slice(0, c.quantity).filter(Boolean).length : 0),
    0,
  )
  const complete = picked === choiceUnits

  function pick(componentId: string, slot: number, productId: string) {
    setPicks((cur) => {
      const list = [...(cur[componentId] ?? [])]
      list[slot] = productId
      return { ...cur, [componentId]: list }
    })
  }

  function add() {
    const selections: KitSelection[] = components.flatMap((c) =>
      c.kind === 'choice'
        ? (picks[c.id] ?? []).slice(0, c.quantity).flatMap((id) => (id ? [{ componentId: c.id, productId: id }] : []))
        : [],
    )
    addToCart(product.id, { openCart: true, selections })
  }

  // Cor escolhida esgotada impede a compra (a API recusaria)
  const soldOutPick = components.some(
    (c) => c.kind === 'choice' && (picks[c.id] ?? []).slice(0, c.quantity).some((id) => id && !c.options.find((o) => o.id === id)?.inStock),
  )
  const canBuy = product.inStock && complete && !soldOutPick

  return (
    <Dialog label={title} onClose={closeDialog} panelClassName="max-w-4xl overflow-hidden">
      <CloseButton onClick={closeDialog} />
      <div className="grid grid-cols-1 items-start gap-8 p-6 sm:p-10 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="h-[400px] w-full overflow-hidden rounded-2xl border border-borda bg-algodao sm:h-[480px]">
            <img src={active} alt={`${title}${product.colorName ? ` · ${product.colorName}` : ''}`} className="size-full object-cover" />
          </div>
          {images.length > 1 && (
            <div className="grid grid-cols-3 gap-4">
              {images.map((img, i) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => setActiveImage({ id: product.id, src: img })}
                  aria-label={`Ver imagem ${i + 1}`}
                  aria-pressed={active === img}
                  className={cn(
                    'h-24 overflow-hidden rounded-xl border bg-algodao transition-opacity hover:opacity-80',
                    active === img ? 'border-salvia' : 'border-borda',
                  )}
                >
                  <img src={img} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div>
            {product.badge && <span className="eyebrow text-salvia">{product.badge}</span>}
            <h2 className="mt-1 font-serif text-3xl text-grafite">{title}</h2>
            <div className="mt-2">
              <PriceTag price={product.price} compareAtPrice={product.compareAtPrice} className="text-2xl text-salvia" />
            </div>
          </div>
          <p className="text-xs leading-relaxed text-cinza">{product.description}</p>

          {siblings.length > 1 ? (
            <div className="space-y-3 border-t border-borda pt-4">
              <p className="text-xs font-semibold tracking-wider text-grafite uppercase">
                Cor: <span className="font-normal text-cinza normal-case">{variantLabel(product)}</span>
                {!product.inStock && <span className="ml-1 font-normal text-rubor normal-case">· esgotada</span>}
              </p>
              <div role="radiogroup" aria-label="Escolha a cor" className="flex flex-wrap gap-1.5">
                {siblings.map((s) => (
                  <SwatchButton
                    key={s.id}
                    size="md"
                    swatch={{ id: s.id, label: variantLabel(s), colorHex: s.colorHex, inStock: s.inStock }}
                    selected={s.id === product.id}
                    onSelect={() => setSelectedId(s.id)}
                  />
                ))}
              </div>
            </div>
          ) : (
            product.colorName &&
            components.length === 0 && (
              <div className="space-y-3 border-t border-borda pt-4">
                <p className="text-xs font-semibold tracking-wider text-grafite uppercase">
                  Cor: <span className="font-normal text-cinza normal-case">{product.colorName}</span>
                </p>
                {product.colorHex && (
                  <div className="size-8 rounded-full border-2 border-grafite shadow-sm" style={{ backgroundColor: product.colorHex }} />
                )}
              </div>
            )
          )}

          {components.length > 0 && (
            <KitBuilder components={components} picks={picks} onPick={pick} />
          )}

          {components.length === 0 && (
            <ul className="space-y-2 border-t border-borda pt-4 text-xs text-cinza">
              <li className="flex items-center gap-2">
                <Check className="size-3.5 text-salvia" aria-hidden /> Cetim de alta gramatura anti-frizz
              </li>
              <li className="flex items-center gap-2">
                <Check className="size-3.5 text-salvia" aria-hidden /> Embalagem presenteável exclusiva Líriou
              </li>
            </ul>
          )}

          <button
            type="button"
            onClick={add}
            disabled={!canBuy}
            className={`${btnPrimary} w-full disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {!product.inStock
              ? 'Esgotado no momento'
              : !complete
                ? `Escolha as cores (${picked} de ${choiceUnits})`
                : soldOutPick
                  ? 'Troque a cor esgotada'
                  : 'Adicionar à Sacola'}
          </button>
          <ProductReviews slug={product.slug} />
        </div>
      </div>
    </Dialog>
  )
}

/** "O que vem no kit": peças fixas com foto e, nas partes de escolha, um seletor de cor por unidade. */
function KitBuilder({
  components,
  picks,
  onPick,
}: {
  components: CatalogKitComponent[]
  picks: Record<string, (string | null)[]>
  onPick: (componentId: string, slot: number, productId: string) => void
}) {
  return (
    <section aria-labelledby="kit-conteudo" className="space-y-4 border-t border-borda pt-4">
      <h3 id="kit-conteudo" className="text-xs font-semibold tracking-wider text-grafite uppercase">
        O que vem no kit
      </h3>
      <ul className="space-y-4">
        {components.map((c) =>
          c.kind === 'fixed' ? (
            <li key={c.id} className="flex items-center gap-3">
              <img src={c.product.image} alt="" className="size-12 shrink-0 rounded-xl border border-borda object-cover" />
              <div className="text-xs">
                <p className="font-medium text-grafite">
                  {c.quantity}× {c.product.name}
                </p>
                <p className="flex items-center gap-1.5 text-cinza">
                  {c.product.colorHex && (
                    <span className="size-2.5 rounded-full border border-black/10" style={{ backgroundColor: c.product.colorHex }} aria-hidden />
                  )}
                  {c.product.colorName ?? 'Já vem no kit'}
                  {!c.product.inStock && <span className="text-rubor"> · esgotado</span>}
                </p>
              </div>
            </li>
          ) : (
            <li key={c.id} className="rounded-2xl bg-algodao p-4">
              <p className="text-xs font-medium text-grafite">
                {c.quantity}× {c.group.name} <span className="font-normal text-cinza">· você escolhe {c.quantity === 1 ? 'a cor' : 'as cores'}</span>
              </p>
              <div className="mt-3 space-y-3">
                {Array.from({ length: c.quantity }, (_, slot) => {
                  const chosen = c.options.find((o) => o.id === picks[c.id]?.[slot])
                  return (
                    <div key={slot}>
                      <p className="mb-1.5 text-[11px] text-cinza">
                        {c.quantity > 1 ? `${slot + 1}ª cor: ` : 'Cor: '}
                        <span className={chosen ? 'font-medium text-grafite' : ''}>
                          {chosen ? (chosen.colorName ?? chosen.name) : 'toque para escolher'}
                        </span>
                        {chosen && !chosen.inStock && <span className="text-rubor"> · esgotada</span>}
                      </p>
                      <div role="radiogroup" aria-label={`${c.group.name}: ${slot + 1}ª cor`} className="flex flex-wrap gap-1">
                        {c.options.map((o) => (
                          <SwatchButton
                            key={o.id}
                            swatch={{ id: o.id, label: o.colorName ?? o.name, colorHex: o.colorHex, inStock: o.inStock }}
                            selected={picks[c.id]?.[slot] === o.id}
                            onSelect={() => onPick(c.id, slot, o.id)}
                          />
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </li>
          ),
        )}
      </ul>
    </section>
  )
}
