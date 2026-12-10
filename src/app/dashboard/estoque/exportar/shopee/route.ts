import { listAllProducts, listProductGroups } from '@/lib/api/admin'
import type { ProductCategory } from '@/lib/api/types'
import { kitsWithChoices } from '@/lib/export-scope'
import { CATEGORY_OPTIONS } from '@/lib/products'
import { fillShopeeTemplate, shopeeRows, ShopeeTemplateError } from '@/lib/shopee-export'

export const dynamic = 'force-dynamic'

const MAX_TEMPLATE_BYTES = 5 * 1024 * 1024

const fail = (error: string, status = 400) => Response.json({ error }, { status })

/**
 * Recebe o modelo de criação em massa da Shopee (multipart: `template`) e devolve o mesmo
 * arquivo com os produtos preenchidos. O proxy já exige a sessão do painel.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null)
  const file = form?.get('template')
  if (!(file instanceof File) || file.size === 0) return fail('Envie o modelo .xlsx baixado na Shopee.')
  if (file.size > MAX_TEMPLATE_BYTES) return fail('Arquivo grande demais para um modelo da Shopee.')
  if (!/\.xlsx$/i.test(file.name)) return fail('O modelo precisa ser .xlsx.')

  const categoryIds: Partial<Record<ProductCategory, string>> = {}
  for (const { value } of CATEGORY_OPTIONS) {
    const id = String(form!.get(`categoria_${value}`) ?? '').trim()
    if (id && !/^\d{1,12}$/.test(id)) return fail(`ID de categoria da Shopee inválido: “${id}” (só números).`)
    if (id) categoryIds[value] = id
  }

  const [products, groups] = await Promise.all([listAllProducts(), listProductGroups()])
  const rows = shopeeRows(products, groups, { onlyActive: form!.get('somenteVitrine') === '1', categoryIds }, await kitsWithChoices(products))
  if (rows.length === 0) return fail('Nenhum produto para exportar com esse filtro.')

  try {
    const filled = fillShopeeTemplate(new Uint8Array(await file.arrayBuffer()), rows)
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
    return new Response(filled as BodyInit, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="shopee-liriou-${today}.xlsx"`,
        'X-Rows': String(rows.length),
        'Cache-Control': 'no-store',
      },
    })
  } catch (err) {
    if (err instanceof ShopeeTemplateError) return fail(err.message)
    throw err
  }
}
