/** Sugestões de modelo: produtos soltos cujo nome começa com a mesma palavra (ex.: "Rotineira Preta", "Rotineira Roxa"). */
export function suggestModels<T extends { id: string; name: string; category: string }>(
  products: T[],
  groupedIds: Set<string>,
): { name: string; products: T[] }[] {
  const byPrefix = new Map<string, T[]>()
  for (const p of products) {
    if (groupedIds.has(p.id) || p.category === 'kit') continue
    const first = p.name.trim().split(/\s+/)[0]
    if (!first || first.length < 3) continue
    const key = first.toLocaleLowerCase('pt-BR')
    byPrefix.set(key, [...(byPrefix.get(key) ?? []), p])
  }
  return [...byPrefix.values()]
    .filter((list) => list.length >= 2)
    .map((list) => ({ name: list[0].name.trim().split(/\s+/)[0], products: list }))
    .sort((a, b) => b.products.length - a.products.length)
}
