import { listAllProducts, listProductGroups } from '@/lib/api/admin'
import { kitsWithChoices } from '@/lib/export-scope'
import { mercadoLivreCsv } from '@/lib/mercado-livre-export'

export const dynamic = 'force-dynamic'

/**
 * Planilha do estoque para o anúncio em massa do Mercado Livre (CSV que abre no Excel):
 * uma linha por cor, agrupada por anúncio (modelo). O proxy já exige a sessão do painel.
 */
export async function GET() {
  const [products, groups] = await Promise.all([listAllProducts(), listProductGroups()])
  const csv = mercadoLivreCsv(products, groups, await kitsWithChoices(products))
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="liriou-estoque-mercado-livre-${today}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
