import { createHash } from 'node:crypto'
import { supabase } from './supabase-client'

// Immutable URLs allow the browser and the Storage CDN to reuse each size.
export async function storeCatalogImage(input: Buffer) {
  const { default: sharp } = await import('sharp')
  const image = sharp(input, { limitInputPixels: 40000000 })
  const metadata = await image.metadata()
  if (!['png', 'jpeg', 'webp'].includes(metadata.format || '') || (metadata.pages || 1) > 1) {
    throw new Error('Formato de capa inválido')
  }
  const hash = createHash('sha256').update(input).digest('hex')
  const bucket = supabase.storage.from('images')
  async function save(suffix: string, data: Buffer) {
    const key = 'catalogo/v2/' + hash + suffix + '.webp'
    const { error } = await bucket.upload(key, data, {
      contentType: 'image/webp', cacheControl: '31536000', upsert: false
    })
    if (error && !('statusCode' in error && String(error.statusCode) === '409')) throw error
    return bucket.getPublicUrl(key).data.publicUrl
  }
  const make = (width: number, quality: number) => image.clone().rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, effort: 4 }).toBuffer()
  const full = metadata.format === 'webp' && (metadata.orientation ?? 1) === 1
    ? input : await image.clone().rotate().webp({ quality: 91 }).toBuffer()
  const [url, feed, thumbnail] = await Promise.all([
    save('', full),
    make(480, 82).then(data => save('-480', data)),
    make(160, 77).then(data => save('-160', data))
  ])
  return { url, feed, thumbnail }
}
