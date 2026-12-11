const API_IMAGE = /^https?:\/\/[^/]+\/api\/v1\/images\/([0-9a-f-]{36})$/i

/**
 * A API grava o link completo da foto no banco, com o domínio que ela tinha no dia do upload.
 * Se a API muda de endereço, esses links param de abrir: aqui toda foto hospedada na API
 * passa a usar o endereço público atual. Links de outros sites ficam como estão.
 */
export function withCurrentImageHost(_key: string, value: unknown): unknown {
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '')
  if (!base || typeof value !== 'string') return value
  const id = value.match(API_IMAGE)?.[1]
  return id ? `${base}/images/${id}` : value
}
