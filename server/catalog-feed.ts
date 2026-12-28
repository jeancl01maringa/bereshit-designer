import type { Request, Response } from 'express'
import { pool } from './db'

// Somente campos públicos dos cartões, sem dados de sessão ou links de edição.
export async function catalogFeed(_req: Request, res: Response) {
  try {
    const { rows } = await pool.query(`
      SELECT p.id, p.title, p.image_url AS "imageUrl", p.category_id AS "categoryId",
        c.name AS "categoryName", p.tags, p.formats, p.formato, p.license_type AS "licenseType",
        COALESCE(NULLIF(p.license_type, '') = 'premium', p.is_pro, false) AS "isPro", p.canva_url IS NOT NULL AND p.canva_url <> '' AS canva,
        p.format_data AS variants
      FROM posts p LEFT JOIN categories c ON c.id=p.category_id
      WHERE p.status='aprovado' AND p.is_visible IS NOT FALSE
      ORDER BY p.created_at DESC, p.id DESC
    `)
    const cards = rows.map(({ variants, canva, formats, ...card }) => {
      if (typeof variants === 'string') {
        try { variants = JSON.parse(variants) } catch { variants = [] }
      }
      const types = new Set(Array.isArray(formats) ? formats : [])
      if (canva) types.add('canva')
      for (const variant of Array.isArray(variants) ? variants : []) {
        for (const link of Array.isArray(variant?.links) ? variant.links : []) {
          if (link?.url && link.provider) types.add(link.provider)
        }
      }
      return { ...card, formats: [...types] }
    })
    res.set('Cache-Control','public, max-age=10')
    res.set('Vercel-CDN-Cache-Control','public, s-maxage=30, stale-while-revalidate=30')
    res.json(cards)
  } catch (error) {
    console.error('Falha ao carregar o catálogo', error)
    res.sendStatus(503)
  }
}
