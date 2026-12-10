import { getKitComposition, listAllProducts, listProductGroups } from '@/lib/api/admin'
import { mercadoLivreCsv } from '@/lib/mercado-livre-export'

export const dynamic = 'force-dynamic'

/**
 * Planilha do estoque para o anúncio em massa do Mercado Livre (CSV que abre no Excel):
 * uma linha por cor, agrupada por anúncio (modelo). O proxy já exige a sessão do painel.
 */
export async function GET() {
  const [products, groups] = await Promise.all([listAllProducts(), listProductGroups()])
  // Kits em que a cliente escolhe as cores não têm equivalente no Mercado Livre
  const kits = products.filter((p) => p.category === 'kit')
  const compositions = await Promise.all(kits.map((k) => getKitComposition(k.id)))
  const withChoices = new Set(kits.filter((_, i) => compositions[i].components.some((c) => c.groupId)).map((k) => k.id))
  const csv = mercadoLivreCsv(products, groups, withChoices)
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="liriou-estoque-mercado-livre-${today}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
