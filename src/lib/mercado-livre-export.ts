import type { AdminProduct, ProductGroup } from './api/types'
import { standardizeColorName } from './model-review'
import { categoryLabel } from './products'

/** Título do Mercado Livre: até 60 caracteres */
const ML_TITLE_MAX = 60
const BRAND = 'Líriou'

const COLUMNS = [
  'Anúncio (agrupar variações)',
  'Título do anúncio',
  'Cor (variação)',
  'SKU',
  'Preço (R$)',
  'Preço sem desconto (R$)',
  'Estoque',
  'Condição',
  'Marca',
  'Modelo',
  'Categoria na loja',
  'Descrição',
  'Fotos (links separados por vírgula)',
  'Peso (g)',
  'Comprimento (cm)',
  'Largura (cm)',
  'Altura (cm)',
  'Na vitrine da loja',
] as const

const money = (v: number | null) => (v === null ? '' : v.toFixed(2).replace('.', ','))

/** Campo CSV com `;` (padrão do Excel em português): aspas quando precisa */
function cell(value: string | number) {
  const s = String(value).replace(/\r?\n/g, ' ').trim()
  return /[;"]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function title(text: string) {
  return text.length <= ML_TITLE_MAX ? text : `${text.slice(0, ML_TITLE_MAX - 1).trimEnd()}…`
}

/**
 * Uma linha por cor. Cores do mesmo modelo saem juntas com o mesmo "Anúncio" e "Título",
 * prontas para virar um anúncio com variações de cor. Kits em que a cliente escolhe as cores
 * ficam de fora (o Mercado Livre não tem esse tipo de escolha); kits fixos saem como anúncio próprio.
 */
export function mercadoLivreCsv(products: AdminProduct[], groups: ProductGroup[], skip: ReadonlySet<string> = new Set()) {
  const groupOf = new Map<string, ProductGroup>()
  for (const g of groups) for (const id of g.productIds) groupOf.set(id, g)

  const rows = products
    .filter((p) => !skip.has(p.id))
    .map((p) => {
      const group = groupOf.get(p.id)
      const ad = group?.name ?? p.name
      return { p, group, ad }
    })
    // Por anúncio; dentro dele, as cores na ordem do modelo
    .sort((a, b) => {
      if (a.ad !== b.ad) return a.ad.localeCompare(b.ad, 'pt-BR')
      const order = (r: typeof a) => r.group?.productIds.indexOf(r.p.id) ?? 0
      return order(a) - order(b)
    })

  const lines = rows.map(({ p, group, ad }) => {
    const color = standardizeColorName(p.colorName) ?? ''
    const photos = [p.imageUrl, p.hoverImageUrl, ...p.gallery].filter((u): u is string => !!u)
    const adTitle = group ? title(`${categoryLabel(p.category)} ${group.name} ${BRAND}`) : title(p.name)
    return [
      ad,
      adTitle,
      color,
      p.sku,
      money(p.price),
      money(p.compareAtPrice),
      p.stock,
      'Novo',
      BRAND,
      group?.name ?? '',
      categoryLabel(p.category),
      p.description,
      [...new Set(photos)].join(', '),
      p.weightGrams,
      p.lengthCm,
      p.widthCm,
      p.heightCm,
      p.isActive ? 'Sim' : 'Não',
    ]
      .map(cell)
      .join(';')
  })

  // BOM: o Excel reconhece os acentos (UTF-8)
  return '﻿' + [COLUMNS.map(cell).join(';'), ...lines].join('\r\n') + '\r\n'
}
