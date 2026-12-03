import type { CatalogProduct } from './api/types'

/**
 * Família = um card da vitrine. Produtos do mesmo modelo (ex.: as 12 Rotineiras) viram um card só com seletor de cor;
 * produto sem modelo é uma família de um item.
 */
export interface ProductFamily {
  key: string
  /** Nome do modelo (ou do produto solto) */
  name: string
  /** Cores, na ordem da vitrine */
  variants: CatalogProduct[]
}

export const familyKey = (p: CatalogProduct) => (p.group ? `g:${p.group.slug}` : `p:${p.id}`)

/** Agrupa mantendo a ordem do dashboard: a família entra na posição da primeira cor. */
export function groupIntoFamilies(products: CatalogProduct[]): ProductFamily[] {
  const families = new Map<string, ProductFamily>()
  for (const p of products) {
    const key = familyKey(p)
    const family = families.get(key)
    if (family) family.variants.push(p)
    else families.set(key, { key, name: p.group?.name ?? p.name, variants: [p] })
  }
  return [...families.values()]
}

/** Todas as cores do mesmo modelo do produto (ele mesmo, se não tiver modelo). */
export function siblingsOf(products: CatalogProduct[], product: CatalogProduct): CatalogProduct[] {
  if (!product.group) return [product]
  const slug = product.group.slug
  return products.filter((p) => p.group?.slug === slug)
}

/** Cor mostrada primeiro: a primeira disponível (ou a primeira, se todas esgotaram). */
export const preferredVariant = (variants: CatalogProduct[]) => variants.find((v) => v.inStock) ?? variants[0]

/** Nome da cor para o seletor ("Rotineira Preta" no modelo "Rotineira" → "Preta" se não houver cor cadastrada). */
export function variantLabel(p: CatalogProduct): string {
  if (p.colorName) return p.colorName
  if (p.group && p.name.toLowerCase().startsWith(p.group.name.toLowerCase())) return p.name.slice(p.group.name.length).trim() || p.name
  return p.name
}

/** Kit em que a cliente precisa escolher cores? */
export const kitHasChoices = (p: CatalogProduct) => Boolean(p.kit?.components.some((c) => c.kind === 'choice'))
