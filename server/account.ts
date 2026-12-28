import { Router, type ErrorRequestHandler } from 'express'
import { randomUUID } from 'crypto'
import { z } from 'zod'
import { pool } from './db'
import { hashPassword, comparePasswords } from './auth'
import { supabase } from './supabase-client'

export const account = Router()
account.use((req,res,next) => {
  res.set('Cache-Control','private, no-store')
  if (!req.isAuthenticated()) return res.sendStatus(401)
  // Prevent a tab from writing to a different session after an account switch.
  if (req.get('X-Account') !== String(req.user.id)) return res.sendStatus(409)
  res.locals.uid = req.user.id
  next()
})

account.get('/library', async (_req,res,next) => {
  try {
    const {rows} = await pool.query(`
      select u.id, p.name as plan,
        array(select post_id from post_likes where user_id=u.id order by created_at desc,id desc) as "like",
        array(select post_id from post_saves where user_id=u.id order by created_at desc,id desc) as save,
        array(select author_id from account_follows where user_id=u.id order by created_at desc) as follow,
        array(select post_id from account_edits where user_id=u.id order by created_at desc limit 50) as edit
      from users u left join plans p on p.id::text=u.plano_id where u.id=$1`,[res.locals.uid])
    if (!rows.length) return res.sendStatus(401)
    res.json(rows[0])
  } catch(e) { next(e) }
})

const collections = new Map([
  ['like','post_likes'], ['save','post_saves'], ['edit','account_edits'], ['follow','account_follows']
])
account.put('/:kind/:id', async (req,res,next) => {
  const {uid} = res.locals
  const id = Number(req.params.id)
  const kind = req.params.kind
  const table = collections.get(kind)
  const active = req.body?.active
  if (!table || !Number.isSafeInteger(id) || id<1 || id>2147483647 || typeof active !== 'boolean')
    return res.sendStatus(400)
  const following = kind==='follow'
  if (following && id===uid) return res.sendStatus(400)
  const key = following ? 'author_id' : 'post_id'
  try {
    if (active) {
      const target = following ? 'user_id' : 'id'
      const change = kind==='edit' ? 'update set created_at=now()' : 'nothing'
      await pool.query(`insert into ${table}(user_id,${key})
        select $1,$2 where exists(select 1 from posts where ${target}=$2
        and status='aprovado' and is_visible is not false)
        on conflict(user_id,${key}) do ${change}`,[uid,id])
    } else {
      await pool.query(`delete from ${table} where user_id=$1 and ${key}=$2`,[uid,id])
    }
    const {rows} = await pool.query(`select exists(select from ${table} where user_id=$1 and ${key}=$2) as active
      ${kind==='like' ? ', (select count(*)::int from post_likes where post_id=$2) as count' : ''}`,[uid,id])
    if (rows[0].active!==active) return res.sendStatus(404)
    res.json(rows[0])
  } catch(e) { next(e) }
})

account.patch('/profile', async (req,res,next) => {
  const data = z.object({
    username:z.string().trim().min(2).max(80), telefone:z.string().trim().max(25),
    bio:z.string().trim().max(400), photo:z.string().max(500000).optional()
  }).safeParse(req.body)
  if (!data.success) return res.sendStatus(400)
  const {username,telefone,bio,photo} = data.data
  try {
    let url = null
    if (photo) {
      const bytes = Buffer.from(photo,'base64')
      if (bytes.subarray(0,3).toString('hex')!=='ffd8ff') return res.sendStatus(400)
      const bucket = supabase.storage.from('images')
      const path = 'avatars/'+randomUUID()+'.jpg'
      const {error} = await bucket.upload(path,bytes,{contentType:'image/jpeg'})
      if (error) throw error
      url = bucket.getPublicUrl(path).data.publicUrl
    }
    await pool.query('update users set username=$2,telefone=$3,bio=$4,profile_image=coalesce($5,profile_image) where id=$1',
      [res.locals.uid,username,telefone||null,bio||null,url])
    res.sendStatus(204)
  } catch(e) { next(e) }
})

account.patch('/password', async (req,res,next) => {
  const data = z.object({current:z.string().min(1).max(256),password:z.string().min(8).max(256)}).safeParse(req.body)
  if (!data.success) return res.sendStatus(400)
  try {
    const {uid} = res.locals
    const {rows} = await pool.query('select password from users where id=$1',[uid])
    if (!rows.length || !await comparePasswords(data.data.current,rows[0].password)) return res.sendStatus(403)
    const result = await pool.query('update users set password=$2 where id=$1 and password=$3',
      [uid,await hashPassword(data.data.password),rows[0].password])
    res.sendStatus(result.rowCount ? 204 : 403)
  } catch(e) { next(e) }
})

const fail:ErrorRequestHandler = (_error,_req,res,_next) => { res.sendStatus(500) }
account.use(fail)
