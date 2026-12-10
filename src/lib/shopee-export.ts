import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { AdminProduct, ProductCategory, ProductGroup } from './api/types'
import { standardizeColorName } from './model-review'
import { categoryLabel } from './products'

/**
 * Preenche o modelo de "Criação em massa" da Shopee (o .xlsx baixado na Central do Vendedor).
 * O arquivo da Shopee é mantido como está (abas, validações, proteção e a marcação oculta da loja
 * na linha 2); só entram linhas de produto a partir da linha 7 da aba "Modelo".
 * As colunas são achadas pelo código técnico da linha 1 (ex.: `ps_price`), então o modelo pode mudar de ordem.
 */

const BRAND = 'Líriou'
const FIRST_DATA_ROW = 7
/** Limites do próprio modelo (linha 6) */
const NAME_MAX = 120
const OPTION_MAX = 30
const DESCRIPTION_MIN = 10
const DESCRIPTION_MAX = 5000
const EXTRA_IMAGES = 8

export interface ShopeeOptions {
  /** Só o que está ligado na vitrine da loja (as cores conferidas) */
  onlyActive: boolean
  /** ID de categoria da Shopee para cada categoria da loja (opcional no modelo) */
  categoryIds: Partial<Record<ProductCategory, string>>
}

/** Uma linha do modelo: código técnico da coluna → valor */
export type ShopeeRow = Record<string, string | number>

export class ShopeeTemplateError extends Error {}

const clip = (text: string, max: number) => (text.length <= max ? text : text.slice(0, max).trimEnd())
const kg = (grams: number) => Math.max(0.01, Math.round(grams / 10) / 100)

function description(name: string, text: string) {
  const base = text.trim() || `${name}. Marca ${BRAND}.`
  const full = base.length >= DESCRIPTION_MIN ? base : `${name}. ${base}`
  return clip(full, DESCRIPTION_MAX)
}

function productImages(cover: string, others: string[]): ShopeeRow {
  const unique = [...new Set(others.filter((u) => u && u !== cover))].slice(0, EXTRA_IMAGES)
  const row: ShopeeRow = { ps_item_cover_image: cover }
  unique.forEach((url, i) => (row[`ps_item_image_${i + 1}`] = url))
  return row
}

function shipping(p: AdminProduct): ShopeeRow {
  return { ps_weight: kg(p.weightGrams), ps_length: p.lengthCm, ps_width: p.widthCm, ps_height: p.heightCm }
}

/**
 * Linhas do anúncio: cada modelo com 2+ cores vira UM produto com a variação "Cor"
 * (linhas ligadas pelo mesmo "Número de Integração de Variação"); o resto vira produto simples.
 * `skip` = produtos que não vão (ex.: kits em que a cliente escolhe as cores).
 */
export function shopeeRows(
  products: AdminProduct[],
  groups: ProductGroup[],
  options: ShopeeOptions,
  skip: ReadonlySet<string> = new Set(),
): ShopeeRow[] {
  const eligible = products.filter((p) => !skip.has(p.id) && (!options.onlyActive || p.isActive))
  const byId = new Map(eligible.map((p) => [p.id, p]))
  const rows: ShopeeRow[] = []
  const done = new Set<string>()
  const category = (p: AdminProduct) => options.categoryIds[p.category]?.trim() ?? ''

  for (const g of [...groups].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))) {
    const colors = g.productIds.flatMap((id) => byId.get(id) ?? [])
    if (colors.length < 2) continue // 1 cor só: sai como produto simples
    const first = colors[0]
    const name = clip(`${categoryLabel(first.category)} ${g.name} ${BRAND}`, NAME_MAX)
    const common: ShopeeRow = {
      ps_category: category(first),
      ps_product_name: name,
      ps_product_description: description(name, first.description),
      ps_sku_parent_short: clip(g.slug.toUpperCase(), 100),
      et_title_variation_integration_no: clip(g.slug, 100),
      et_title_variation_1: 'Cor',
      ...productImages(first.imageUrl, colors.flatMap((c) => [c.imageUrl, ...c.gallery])),
      ...shipping(first),
    }
    for (const c of colors) {
      done.add(c.id)
      rows.push({
        ...common,
        et_title_option_for_variation_1: clip(standardizeColorName(c.colorName) ?? c.name, OPTION_MAX),
        et_title_image_per_variation: c.imageUrl,
        ps_price: c.price,
        ps_stock: c.stock,
        ps_sku_short: c.sku,
      })
    }
  }

  for (const p of eligible) {
    if (done.has(p.id)) continue
    const name = clip(p.name.toLocaleLowerCase('pt-BR').includes(BRAND.toLocaleLowerCase('pt-BR')) ? p.name : `${p.name} ${BRAND}`, NAME_MAX)
    rows.push({
      ps_category: category(p),
      ps_product_name: name,
      ps_product_description: description(name, p.description),
      ps_sku_parent_short: p.sku,
      ps_price: p.price,
      ps_stock: p.stock,
      ps_sku_short: p.sku,
      ...productImages(p.imageUrl, [p.hoverImageUrl ?? '', ...p.gallery]),
      ...shipping(p),
    })
  }
  return rows
}

// --- Preenchimento do .xlsx ---------------------------------------------------

const xmlText = (s: string) =>
  s
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const decode = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')

function colLetters(n: number) {
  let s = ''
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s
  return s
}
function colNumber(letters: string) {
  return [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0)
}

function sharedStrings(files: Record<string, Uint8Array>) {
  const xml = files['xl/sharedStrings.xml'] ? strFromU8(files['xl/sharedStrings.xml']) : ''
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    decode([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')),
  )
}

/** Caminho da aba "Modelo" (a que tem `ps_product_name` na linha 1) */
function findModelSheet(files: Record<string, Uint8Array>, strings: string[]) {
  const sheets = Object.keys(files).filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f))
  for (const path of sheets) {
    const xml = strFromU8(files[path])
    const row1 = rowContent(xml, 1)
    if (cellsOf(row1, strings).some(([, v]) => v.startsWith('ps_product_name|'))) return { path, xml }
  }
  throw new ShopeeTemplateError('Não achei a aba “Modelo” no arquivo. Envie o modelo de criação em massa baixado na Shopee.')
}

/** Conteúdo de uma linha (o atributo r pode vir depois de outros, como no arquivo da Shopee) */
function rowContent(xml: string, n: number) {
  return xml.match(new RegExp(`<row\\b[^>]*\\br="${n}"[^>]*>([\\s\\S]*?)</row>`))?.[1] ?? ''
}

/** [coluna, valor] de cada célula de uma linha */
function cellsOf(rowXml: string, strings: string[]): [string, string][] {
  return [...rowXml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map(([, attrs, inner = '']): [string, string] => {
    const col = attrs.match(/\br="([A-Z]+)\d+"/)?.[1] ?? ''
    const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1]
    if (/t="s"/.test(attrs) && v !== undefined) return [col, strings[Number(v)] ?? '']
    if (/t="inlineStr"/.test(attrs)) return [col, decode(inner.replace(/<[^>]+>/g, ''))]
    return [col, v !== undefined ? decode(v) : '']
  })
}

/** Recebe o .xlsx da Shopee e devolve o mesmo arquivo com os produtos preenchidos. */
export function fillShopeeTemplate(template: Uint8Array, rows: ShopeeRow[]): Uint8Array {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(template)
  } catch {
    throw new ShopeeTemplateError('Arquivo inválido: envie o .xlsx baixado na Shopee.')
  }
  const strings = sharedStrings(files)
  const { path, xml } = findModelSheet(files, strings)

  const rowXml = (n: number) => rowContent(xml, n)
  // Código técnico (antes do "|") → coluna
  const columns = new Map(cellsOf(rowXml(1), strings).map(([col, key]) => [key.split('|')[0], col]))
  // Dicas da linha 6: colunas marcadas "do not edit" ficam vazias
  const locked = new Set(cellsOf(rowXml(6), strings).filter(([, v]) => /do not edit/i.test(v)).map(([col]) => col))
  // Estilo de cada coluna (o modelo é protegido; o estilo da coluna libera a edição)
  const colStyle = new Map<number, string>()
  for (const m of xml.matchAll(/<col\b([^>]*)>/g)) {
    const a = m[1]
    const min = Number(a.match(/min="(\d+)"/)?.[1]),
      max = Number(a.match(/max="(\d+)"/)?.[1]),
      style = a.match(/style="(\d+)"/)?.[1]
    if (style) for (let c = min; c <= max; c++) colStyle.set(c, style)
  }
  if (!columns.has('ps_product_name') || !columns.has('ps_price')) {
    throw new ShopeeTemplateError('O modelo não tem as colunas esperadas (nome e preço). Baixe um modelo novo na Shopee.')
  }
  // Canais de envio: liga todos os que podem ser editados
  const channels = [...columns.entries()].filter(([key, col]) => key.startsWith('channel_id') && !locked.has(col)).map(([, col]) => col)
  if (new RegExp(`<row\\b[^>]*\\br="${FIRST_DATA_ROW}"`).test(xml)) {
    throw new ShopeeTemplateError('Este modelo já tem produtos preenchidos. Envie o modelo em branco, como baixou da Shopee.')
  }

  const body = rows
    .map((row, i) => {
      const r = FIRST_DATA_ROW + i
      const values = new Map<string, string | number>()
      for (const [key, value] of Object.entries(row)) {
        const col = columns.get(key)
        if (col && !locked.has(col) && value !== '') values.set(col, value)
      }
      for (const col of channels) values.set(col, 'Ligado')
      const cells = [...values.entries()]
        .sort(([a], [b]) => colNumber(a) - colNumber(b))
        .map(([col, value]) => {
          const style = colStyle.get(colNumber(col))
          const s = style ? ` s="${style}"` : ''
          return typeof value === 'number'
            ? `<c r="${col}${r}"${s}><v>${value}</v></c>`
            : `<c r="${col}${r}"${s} t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`
        })
      return `<row r="${r}">${cells.join('')}</row>`
    })
    .join('')

  const lastCol = colLetters(Math.max(...[...columns.values()].map(colNumber)))
  const filled = xml
    .replace('</sheetData>', `${body}</sheetData>`)
    .replace(/<dimension ref="[^"]*"/, `<dimension ref="A1:${lastCol}${FIRST_DATA_ROW + rows.length - 1}"`)
  return zipSync({ ...files, [path]: strToU8(filled) }, { level: 6 })
}
