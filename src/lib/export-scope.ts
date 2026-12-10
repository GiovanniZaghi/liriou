import 'server-only'
import { getKitComposition } from './api/admin'
import type { AdminProduct } from './api/types'

/** Kits em que a cliente escolhe as cores: não existem nos marketplaces, ficam fora das exportações. */
export async function kitsWithChoices(products: AdminProduct[]): Promise<Set<string>> {
  const kits = products.filter((p) => p.category === 'kit')
  const compositions = await Promise.all(kits.map((k) => getKitComposition(k.id)))
  return new Set(kits.filter((_, i) => compositions[i].components.some((c) => c.groupId)).map((k) => k.id))
}
