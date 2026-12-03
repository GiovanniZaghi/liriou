import { Check } from 'lucide-react'
import type { CatalogKitComponent, CatalogProduct, KitDetails } from '@/lib/api/types'
import { formatBRL } from '@/lib/format'
import { discountPercent } from '@/lib/products'
import { cn } from '@/lib/utils'

export type ProductCardData = Pick<
  CatalogProduct,
  'name' | 'price' | 'compareAtPrice' | 'colorName' | 'badge' | 'image' | 'hoverImage' | 'inStock'
>

/** Bolinha de cor do seletor */
export interface ColorSwatch {
  id: string
  label: string
  colorHex: string | null
  inStock: boolean
}

/** Quantas bolinhas cabem no card; o resto vira "+N" (abre o produto com todas) */
const CARD_SWATCHES = 7

interface ProductCardViewProps {
  product: ProductCardData
  installments: number
  /** Nome do card (modelo). Padrão: nome do produto */
  title?: string
  /** Cores do modelo (2+ = mostra o seletor) */
  swatches?: ColorSwatch[]
  selectedId?: string
  onSelect?: (id: string) => void
  /** Texto do botão (ex.: "Escolher cores" nos kits com escolha) */
  addLabel?: string
  onOpen?: () => void
  onAdd?: () => void
  className?: string
  style?: React.CSSProperties
  'data-reveal'?: boolean
}

/**
 * Visual do card da vitrine, sem dependência da sacola.
 * Usado pela loja (ProductCard) e pela pré-visualização do estoque no dashboard.
 */
export function ProductCardView({
  product,
  installments,
  title,
  swatches = [],
  selectedId,
  onSelect,
  addLabel = 'Adicionar',
  onOpen,
  onAdd,
  className,
  ...rest
}: ProductCardViewProps) {
  const name = title ?? product.name
  const hasColors = swatches.length > 1
  const hidden = swatches.length - CARD_SWATCHES
  return (
    <article
      {...rest}
      className={cn(
        'group flex flex-col justify-between rounded-3xl border border-borda bg-white p-4 shadow-sm transition-shadow hover:shadow-xl',
        className,
      )}
    >
      <button type="button" onClick={onOpen} className="text-left" aria-label={`Ver detalhes: ${name}`}>
        <div className="relative h-80 w-full overflow-hidden rounded-2xl bg-algodao">
          {(product.badge || !product.inStock) && (
            <span className="absolute top-3 left-3 z-10 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-grafite uppercase shadow-sm backdrop-blur-md">
              {product.inStock ? product.badge : 'Esgotado'}
            </span>
          )}
          {product.image && (
            <img
              src={product.image}
              alt=""
              className="absolute inset-0 size-full object-cover transition-opacity duration-500 group-hover:opacity-0"
            />
          )}
          {product.hoverImage && (
            <img
              src={product.hoverImage}
              alt=""
              className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
          )}
        </div>
        <div className="mt-4">
          <h3 className="text-sm font-medium text-grafite transition-colors group-hover:text-salvia">{name}</h3>
          {hasColors ? (
            <p className="mt-1 text-xs text-cinza">
              {swatches.length} cores · <span className="text-grafite">{swatches.find((s) => s.id === selectedId)?.label}</span>
            </p>
          ) : (
            product.colorName && <p className="mt-1 text-xs text-cinza">{product.colorName}</p>
          )}
        </div>
      </button>

      {hasColors && (
        <div role="radiogroup" aria-label={`Cor de ${name}`} className="mt-3 flex flex-wrap items-center gap-1.5">
          {swatches.slice(0, CARD_SWATCHES).map((s) => (
            <SwatchButton key={s.id} swatch={s} selected={s.id === selectedId} onSelect={() => onSelect?.(s.id)} />
          ))}
          {hidden > 0 && (
            <button
              type="button"
              onClick={onOpen}
              className="h-7 rounded-full px-2 text-[11px] font-medium text-cinza hover:text-grafite"
              aria-label={`Ver as outras ${hidden} cores`}
            >
              +{hidden}
            </button>
          )}
        </div>
      )}

      <div className="mt-6 flex items-center justify-between gap-3">
        <div>
          <PriceTag price={product.price} compareAtPrice={product.compareAtPrice} className="text-lg" />
          <p className="text-[10px] text-cinza">
            ou {installments}x de {formatBRL(product.price / installments)}
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          disabled={!product.inStock}
          className="rounded-full bg-algodao px-4 py-2.5 text-xs font-medium text-grafite transition-all hover:bg-salvia hover:text-white disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-algodao disabled:hover:text-grafite"
        >
          {product.inStock ? addLabel : 'Esgotado'}
        </button>
      </div>
    </article>
  )
}

/** Bolinha de cor (radio). Esgotada fica riscada, mas dá para escolher e ver que está esgotada. */
export function SwatchButton({
  swatch,
  selected,
  onSelect,
  size = 'sm',
}: {
  swatch: ColorSwatch
  selected: boolean
  onSelect: () => void
  size?: 'sm' | 'md'
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={`${swatch.label}${swatch.inStock ? '' : ' (esgotada)'}`}
      title={`${swatch.label}${swatch.inStock ? '' : ' · esgotada'}`}
      onClick={onSelect}
      className={cn(
        'relative grid shrink-0 place-items-center rounded-full border-2 transition-shadow',
        size === 'sm' ? 'size-7' : 'size-10',
        selected ? 'border-grafite shadow-[0_0_0_2px_white_inset]' : 'border-transparent hover:border-borda',
      )}
    >
      <span
        className={cn('rounded-full border border-black/10', size === 'sm' ? 'size-5' : 'size-8', !swatch.inStock && 'opacity-40')}
        style={{ backgroundColor: swatch.colorHex ?? '#E8E1D9' }}
      />
      {!swatch.inStock && (
        <span className="pointer-events-none absolute inset-0 m-auto h-[2px] w-[70%] rotate-45 rounded bg-grafite/60" aria-hidden />
      )}
    </button>
  )
}

/** Cores de destaque das etiquetas dos kits, alternadas na ordem da vitrine */
export const KIT_TAG_TONES = ['bg-petala', 'bg-folha/15']

interface KitCardViewProps {
  name: string
  price: number
  compareAtPrice?: number | null
  kit: KitDetails & { components?: CatalogKitComponent[] }
  tone?: string
  /** Botão de compra (a loja passa o da sacola; a pré-visualização, um estático) */
  action: React.ReactNode
  style?: React.CSSProperties
  'data-reveal'?: boolean
}

/** Visual do card da seção "Rituais Completos" (kits). */
export function KitCardView({ name, price, compareAtPrice, kit, tone = KIT_TAG_TONES[0], action, ...rest }: KitCardViewProps) {
  return (
    <article {...rest} className="flex flex-col justify-between rounded-3xl border border-borda bg-white p-8 shadow-sm">
      <div>
        {kit.tag && (
          <span className={`${tone} rounded-full px-3 py-1 text-[10px] font-semibold text-grafite uppercase`}>{kit.tag}</span>
        )}
        <h3 className="mt-4 font-serif text-2xl text-grafite">{name}</h3>
        {kit.components?.length ? (
          <ul className="mt-3 space-y-1.5 text-xs text-grafite" aria-label="O que vem no kit">
            {kit.components.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                {c.kind === 'fixed' ? (
                  <>
                    <span
                      className="size-3 shrink-0 rounded-full border border-black/10"
                      style={{ backgroundColor: c.product.colorHex ?? '#E8E1D9' }}
                      aria-hidden
                    />
                    <span>
                      <strong className="font-semibold">{c.quantity}×</strong> {c.product.name}
                      {c.product.colorName && !c.product.name.includes(c.product.colorName) && (
                        <span className="text-cinza"> · {c.product.colorName}</span>
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="flex shrink-0 -space-x-1" aria-hidden>
                      {c.options.slice(0, 3).map((o) => (
                        <span key={o.id} className="size-3 rounded-full border border-white" style={{ backgroundColor: o.colorHex ?? '#E8E1D9' }} />
                      ))}
                    </span>
                    <span>
                      <strong className="font-semibold">{c.quantity}×</strong> {c.group.name}{' '}
                      <span className="text-salvia">· você escolhe {c.quantity === 1 ? 'a cor' : 'as cores'}</span>
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : (
          kit.contents && <p className="mt-2 text-xs text-cinza">{kit.contents}</p>
        )}
        {kit.perks.length > 0 && (
          <ul className="mt-6 space-y-2 text-xs text-grafite">
            {kit.perks.map((perk) => (
              <li key={perk} className="flex items-center gap-2">
                <Check className="size-3.5 text-salvia" aria-hidden /> {perk}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="mt-8 flex items-center justify-between gap-4 border-t border-borda pt-6">
        <div>
          <PriceTag price={price} compareAtPrice={compareAtPrice} className="text-xl" />
          {kit.note && <p className="text-[10px] text-cinza">{kit.note}</p>}
        </div>
        {action}
      </div>
    </article>
  )
}

interface PriceTagProps {
  price: number
  compareAtPrice?: number | null
  /** Tamanho/cor do preço "Por" */
  className?: string
}

/** Preço da vitrine. Em promoção: "De" riscado em cima, "Por" em destaque e o % de desconto. */
export function PriceTag({ price, compareAtPrice, className }: PriceTagProps) {
  const off = discountPercent(price, compareAtPrice)
  if (!off || !compareAtPrice) return <span className={cn('font-serif font-medium', className)}>{formatBRL(price)}</span>

  return (
    <span className="flex flex-col">
      <span className="text-[11px] text-cinza">
        De <s>{formatBRL(compareAtPrice)}</s>
      </span>
      <span className="flex items-center gap-2">
        <span className={cn('font-serif font-medium', className)}>
          <span className="mr-1 font-sans text-[11px] font-normal text-cinza">Por</span>
          {formatBRL(price)}
        </span>
        <span className="rounded-full bg-rubor/10 px-2 py-0.5 text-[10px] font-semibold text-rubor">-{off}%</span>
      </span>
    </span>
  )
}
