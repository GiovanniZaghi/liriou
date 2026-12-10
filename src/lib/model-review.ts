import type { AdminProduct, ProductGroup } from './api/types'

/**
 * Conferência de um modelo antes de publicar: cada cor precisa ter foto própria, preço,
 * estoque e nome padronizado (o mesmo no seletor da vitrine e no anúncio).
 */

export type IssueCode =
  | 'sem-cor'
  | 'cor-repetida'
  | 'foto-repetida'
  | 'sem-estoque'
  | 'preco-zero'
  | 'nome-cor'
  | 'nome-produto'
  | 'preco-diferente'
  | 'sem-amostra'
  | 'amostra-diferente'

export interface Issue {
  code: IssueCode
  /** true = a cor não pode ir para a vitrine até resolver */
  blocking: boolean
  message: string
}

export interface ColorReview {
  product: AdminProduct
  /** Nome da cor padronizado (ex.: "lilas" → "Lilás") */
  standardColor: string | null
  /** Nome do produto padronizado: "<Modelo> <Cor>" */
  standardName: string | null
  issues: Issue[]
  /** Sem problema que impeça publicar */
  ready: boolean
}

export interface ModelReview {
  group: ProductGroup
  colors: ColorReview[]
  /** Preço mais comum entre as cores (referência) */
  referencePrice: number | null
  ready: number
  live: number
  /** Cores prontas que ainda estão ocultas (o "Publicar" liga estas) */
  toPublish: ColorReview[]
  /** Cores com nome de cor ou de produto fora do padrão (o "Padronizar" corrige estas) */
  toStandardize: ColorReview[]
}

// Palavras que ficam minúsculas no meio do nome
const PARTICLES = new Set(['de', 'da', 'do', 'das', 'dos', 'e'])
// Acentos que costumam faltar em nomes de cor
const ACCENTS: Record<string, string> = {
  lilas: 'Lilás',
  perola: 'Pérola',
  petroleo: 'Petróleo',
  salvia: 'Sálvia',
  cafe: 'Café',
  ambar: 'Âmbar',
  fucsia: 'Fúcsia',
  rose: 'Rosé',
  ceu: 'Céu',
  limao: 'Limão',
  agua: 'Água',
  pessego: 'Pêssego',
  marsala: 'Marsala',
  lavanda: 'Lavanda',
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR')

/** "  rosa   fechado " → "Rosa Fechado"; "lilas" → "Lilás"; "verde de sálvia" → "Verde de Sálvia" */
export function standardizeColorName(name: string | null): string | null {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return null
  return words
    .map((w, i) => {
      const plain = fold(w)
      if (i > 0 && PARTICLES.has(plain)) return plain
      if (ACCENTS[plain]) return ACCENTS[plain]
      const lower = w.toLocaleLowerCase('pt-BR')
      return lower.charAt(0).toLocaleUpperCase('pt-BR') + lower.slice(1)
    })
    .join(' ')
}

/** Nome do anúncio de cada cor: "<Modelo> <Cor>" */
export function standardProductName(model: string, color: string | null) {
  return color ? `${model.trim()} ${color}` : model.trim()
}

// --- Amostra x nome da cor -------------------------------------------------

function hexToHsl(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l }
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s, l }
}

type Hsl = ReturnType<typeof hexToHsl>
const hue = (from: number, to: number) => (c: Hsl) => (from <= to ? c.h >= from && c.h <= to : c.h >= from || c.h <= to)

// Primeira palavra da cor → como a amostra deveria ser. Palavras fora da lista não são conferidas.
const EXPECTED: [string[], (c: Hsl) => boolean][] = [
  [['preto', 'preta', 'grafite', 'onix'], (c) => c.l < 0.3],
  [['branco', 'branca', 'perola', 'off', 'marfim', 'gelo', 'creme'], (c) => c.l > 0.75],
  [['cinza', 'chumbo', 'prata'], (c) => c.s < 0.25 || c.l > 0.85 || c.l < 0.15],
  [['vermelho', 'vermelha', 'cereja', 'bordo', 'vinho', 'marsala'], hue(330, 20)],
  [['rosa', 'pink', 'fucsia', 'chiclete', 'goiaba', 'rose'], (c) => hue(280, 25)(c) || c.s < 0.15],
  [['laranja', 'coral', 'salmao', 'terracota', 'pessego'], hue(5, 45)],
  [['amarelo', 'amarela', 'mostarda', 'ouro', 'dourado', 'dourada'], hue(35, 70)],
  [['verde', 'menta', 'oliva', 'musgo', 'salvia', 'esmeralda', 'limao'], hue(55, 185)],
  [['azul', 'marinho', 'petroleo', 'turquesa', 'ceu'], hue(170, 260)],
  [['roxo', 'roxa', 'lilas', 'lavanda', 'uva', 'violeta'], hue(240, 330)],
  [['marrom', 'cafe', 'chocolate', 'caramelo', 'bege', 'begezinha', 'nude', 'camel', 'areia'], (c) => hue(0, 55)(c) || c.s < 0.2],
]

/** false = a amostra claramente não bate com o nome (ex.: "Verde Sálvia" com amostra rosa); null = não dá para conferir */
export function swatchMatchesName(colorName: string, hex: string): boolean | null {
  const first = fold(colorName).split(/\s+/)[0]
  const rule = EXPECTED.find(([words]) => words.includes(first))
  if (!rule || !/^#[0-9a-f]{6}$/i.test(hex)) return null
  return rule[1](hexToHsl(hex))
}

// --- Conferência ---------------------------------------------------------------

function mostCommon<T>(values: T[]): T | null {
  const counts = new Map<T, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function reviewModel(group: ProductGroup, products: AdminProduct[]): ModelReview {
  const byId = new Map(products.map((p) => [p.id, p]))
  const colors = group.productIds.flatMap((id) => byId.get(id) ?? [])
  const referencePrice = mostCommon(colors.map((p) => p.price))

  const colorCount = new Map<string, number>()
  const photoCount = new Map<string, number>()
  for (const p of colors) {
    const c = standardizeColorName(p.colorName)
    if (c) colorCount.set(fold(c), (colorCount.get(fold(c)) ?? 0) + 1)
    photoCount.set(p.imageUrl, (photoCount.get(p.imageUrl) ?? 0) + 1)
  }

  const reviewed = colors.map((product): ColorReview => {
    const standardColor = standardizeColorName(product.colorName)
    const standardName = standardColor ? standardProductName(group.name, standardColor) : null
    const issues: Issue[] = []
    const add = (code: IssueCode, blocking: boolean, message: string) => issues.push({ code, blocking, message })

    if (!standardColor) add('sem-cor', true, 'Sem nome de cor: o seletor da vitrine fica sem rótulo')
    else if ((colorCount.get(fold(standardColor)) ?? 0) > 1) add('cor-repetida', true, `Cor “${standardColor}” repetida neste modelo`)
    if ((photoCount.get(product.imageUrl) ?? 0) > 1) add('foto-repetida', true, 'Mesma foto de outra cor: confira se é a foto desta cor')
    if (product.price <= 0) add('preco-zero', true, 'Preço zerado')
    if (product.stock <= 0) add('sem-estoque', true, 'Sem estoque: dê entrada antes de publicar')
    if (standardColor && product.colorName !== standardColor) add('nome-cor', false, `Nome da cor fora do padrão → “${standardColor}”`)
    if (standardName && product.name !== standardName) add('nome-produto', false, `Nome do anúncio diferente da cor → “${standardName}”`)
    if (referencePrice !== null && product.price > 0 && product.price !== referencePrice) {
      add('preco-diferente', false, `Preço ${brl(product.price)} (as outras cores: ${brl(referencePrice)})`)
    }
    if (!product.colorHex) add('sem-amostra', false, 'Sem amostra de cor (bolinha do seletor)')
    else if (standardColor && swatchMatchesName(standardColor, product.colorHex) === false) {
      // Amostra e nome do anúncio discordam da cor cadastrada: precisa de alguém para ver qual está certo
      const nameDisagrees = !!standardName && product.name !== standardName
      add(
        'amostra-diferente',
        nameDisagrees,
        nameDisagrees
          ? `Cor cadastrada “${standardColor}”, mas a amostra (${product.colorHex}) e o nome “${product.name}” indicam outra cor. Corrija na edição da cor`
          : `A amostra ${product.colorHex} não parece “${standardColor}”`,
      )
    }

    return { product, standardColor, standardName, issues, ready: !issues.some((i) => i.blocking) }
  })

  return {
    group,
    colors: reviewed,
    referencePrice,
    ready: reviewed.filter((c) => c.ready).length,
    live: reviewed.filter((c) => c.product.isActive).length,
    toPublish: reviewed.filter((c) => c.ready && !c.product.isActive),
    // Cor com amostra divergente fica de fora: padronizar levaria o nome errado para o anúncio
    toStandardize: reviewed.filter(
      (c) => c.issues.some((i) => i.code === 'nome-cor' || i.code === 'nome-produto') && !c.issues.some((i) => i.code === 'amostra-diferente'),
    ),
  }
}
