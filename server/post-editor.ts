import type { RequestHandler } from 'express'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { pool } from './db'

const id = z.number().int().positive().max(2147483647)
const status = z.enum(['aprovado','rascunho','rejeitado'])
const batch = z.object({ids:z.array(id).nonempty(),status})

// Only change the rows explicitly selected in the list. A missing ID cancels the batch.
export const changePostStatus: RequestHandler = async (req,res) => {
  const parsed = batch.safeParse(req.body)
  if(!parsed.success) return res.sendStatus(400)
  const ids = Array.from(new Set(parsed.data.ids))
  try {
    const result = await pool.query(`
      WITH selected AS (
        SELECT id FROM posts WHERE id=ANY($1::int[]) ORDER BY id FOR UPDATE
      )
      UPDATE posts SET status=$2::post_status,
        published_at=CASE WHEN $2::post_status='aprovado' THEN
          CASE WHEN status='aprovado' THEN coalesce(published_at,now() at time zone 'UTC')
               ELSE now() at time zone 'UTC' END ELSE NULL END
      WHERE id IN (SELECT id FROM selected)
        AND (SELECT count(*) FROM selected)=cardinality($1::int[])
      RETURNING id`,[ids,parsed.data.status])
    if(result.rowCount!==ids.length) return res.sendStatus(409)
    res.json({ids,status:parsed.data.status})
  } catch {
    res.sendStatus(503)
  }
}

const edit = z.object({
  title:z.string().trim().min(1), categoryId:id, description:z.string().nullable(),
  licenseType:z.enum(['premium','free']), status, isVisible:z.boolean(),
  formatos:z.array(z.object({
    postId:id.optional(), formato:z.string().trim().min(1),
    imageUrl:z.string().regex(/^(https?:\/\/|\/[^/])/i),
    links:z.array(z.object({id:z.string().optional(),provider:z.string(),url:z.string().trim().regex(/^https?:\/\//i)}))
  })).nonempty()
})

class GroupChanged extends Error {}

// Lock in ID order even when the editor was opened from the second format.
export const savePostFormats: RequestHandler = async (req,res) => {
  const parsed = edit.safeParse(req.body)
  const targetId = Number(req.params.id)
  if(!id.safeParse(targetId).success || !parsed.success) return res.sendStatus(400)
  const data = parsed.data
  const key = (name:string)=>name.trim().toLowerCase()
  if(new Set(data.formatos.map(f=>key(f.formato))).size!==data.formatos.length) return res.sendStatus(400)
  const client = await pool.connect().catch(()=>null)
  if(!client) return res.sendStatus(503)
  try {
    await client.query('BEGIN')
    const {rows} = await client.query(`
      SELECT p.id,p.group_id,p.formato,p.user_id,p.author_name,p.author_profile_image,p.author_type
      FROM posts target JOIN posts p ON p.id=target.id OR p.group_id=nullif(target.group_id,'')
      WHERE target.id=$1 ORDER BY p.id FOR UPDATE OF p`,[targetId])
    const target = rows.find(p=>p.id===targetId)
    if(!target) throw new GroupChanged()
    const group = target.group_id || randomUUID()
    const ids:number[] = []
    for(const f of data.formatos){
      const current = rows.find(p=>key(p.formato || 'Feed')===key(f.formato))
      if(f.postId!==undefined && f.postId!==current?.id) throw new GroupChanged()
      const canva = f.links.find(link=>key(link.provider)==='canva')?.url || ''
      const metadata = JSON.stringify({formato:f.formato,imageUrl:f.imageUrl,links:f.links,canvaUrl:canva})
      const params = [data.title,data.description,data.categoryId,data.licenseType,data.isVisible,
        data.status,group,f.imageUrl,canva,metadata]
      if(current){
        await client.query(`
          UPDATE posts SET title=$1,titulo_base=$1,description=$2,category_id=$3,
            license_type=$4,is_pro=($4='premium'),is_visible=$5,status=$6::post_status,
            published_at=CASE WHEN $6::post_status='aprovado' THEN
              CASE WHEN status='aprovado' THEN coalesce(published_at,now() at time zone 'UTC')
                   ELSE now() at time zone 'UTC' END ELSE NULL END,
            group_id=$7,image_url=$8,canva_url=$9,formato_data=$10,format_data=$10
          WHERE id=$11`,[...params,current.id])
        ids.push(current.id)
      }else{
        const inserted=await client.query(`
          INSERT INTO posts(title,titulo_base,description,category_id,license_type,is_pro,is_visible,
            status,published_at,group_id,image_url,canva_url,formato_data,format_data,
            formato,unique_code,user_id,author_name,author_profile_image,author_type)
          VALUES($1,$1,$2,$3,$4,$4='premium',$5,$6::post_status,
            CASE WHEN $6::post_status='aprovado' THEN now() at time zone 'UTC' END,
            $7,$8,$9,$10,$10,$11,$12,$13,$14,$15,$16) RETURNING id`,
          [...params,f.formato,randomUUID(),target.user_id,target.author_name,target.author_profile_image,target.author_type])
        ids.push(inserted.rows[0].id)
      }
    }
    if(rows.some(row=>!ids.includes(row.id))) throw new GroupChanged()
    await client.query('COMMIT')
    res.json({id:targetId,ids,groupId:group,status:data.status})
  } catch(error) {
    await client.query('ROLLBACK').catch(()=>{})
    res.sendStatus(error instanceof GroupChanged ? 409 : 503)
  } finally {
    client.release()
  }
}
