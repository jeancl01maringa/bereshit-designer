import { Router, type Express } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { PoolClient } from 'pg';
import { pool } from './db';
import { youtubeId } from '../shared/course-video';

const id = z.number().int().positive();
const section = z.enum(['principal','adicional','trilhas']);
const title = z.string().trim().min(1).max(240);
const change = z.object({
  version: z.number().int().nonnegative(),
  action: z.discriminatedUnion('kind', [
    z.object({kind:z.literal('module'), id:id.optional(), title, section}),
    z.object({kind:z.literal('deleteModule'), id}),
    z.object({kind:z.literal('deleteLesson'), id}),
    z.object({kind:z.literal('lesson'), id:id.optional(), moduleId:id, title,
      description:z.string().max(20000), content:z.string().trim().max(2048),
      duration:z.number().int().min(0).max(359999).nullable(), active:z.boolean(),
      keep:z.array(id)}),
    z.object({kind:z.literal('order'), section, modules:z.array(z.object({id, lessons:z.array(id)}))}),
    z.object({kind:z.literal('move'), ids:z.array(id).min(1), section})
  ])
});
const upload = multer({storage:multer.memoryStorage(),limits:{fileSize:4194304,files:1,fields:1}});
class Invalid extends Error {}

async function readTree(client: PoolClient, courseId: number) {
  const {rows} = await client.query(`
    select m.id, m.title, m.section, coalesce((
      select json_agg(json_build_object(
        'id', l.id, 'title', l.title, 'content', coalesce(l.content,''),
        'description', coalesce(l.description,''), 'active', l.is_active,
        'duration', l.duration_seconds, 'materials', coalesce((
          select json_agg(json_build_object('id',f.id,'name',f.name,'size',f.size) order by f.id)
          from course_materials f where f.lesson_id=l.id
        ), '[]'::json)
      ) order by l."order",l.id) from course_lessons l where l.module_id=m.id
    ),'[]'::json) as lessons from course_modules m
    where m.course_id=$1 order by m."order",m.id`,[courseId]);
  return rows;
}

export function registerCourseEditor(app: Express, subscription: (user: Express.User)=>boolean) {
  // Mounted after the admin guard. All mutations lock the course and check the editor version.
  const editor = Router({mergeParams:true});
  app.use('/api/admin/courses/:courseId/content', editor);
  editor.use((_req,res,next)=>{res.set('Cache-Control','private, no-store');next()});
  editor.post('/',(req,res,next)=>upload.single('pdf')(req,res,error=>{
    if (error) return res.status(400).json({message:'Envie um PDF de até 4 MB por vez.'});
    next();
  }));
  editor.all('/', async (req,res)=>{
    const courseId = Number((req.params as Record<string,string>).courseId);
    if (!Number.isSafeInteger(courseId)) return res.sendStatus(400);
    const write = req.method === 'POST';
    if (!write && req.method !== 'GET') return res.sendStatus(405);
    let client: PoolClient | undefined;
    try {
      let input;
      if (write) {
        try {input = change.parse(req.is('application/json') ? req.body : JSON.parse(req.body.data))}
        catch {throw new Invalid('Verifique o título e os dados preenchidos.')}
      }
      client = await pool.connect();
      await client.query('BEGIN');
      const course = (await client.query(`select id,title,is_active as active,content_version as version
        from courses where id=$1 for ${write?'update':'share'}`,[courseId])).rows[0];
      if (!course) {await client.query('ROLLBACK');return res.sendStatus(404)}
      const modules = await readTree(client,courseId);
      if (!input) {await client.query('COMMIT');return res.json({...course,modules})}
      if (input.version !== course.version) {
        await client.query('ROLLBACK');
        return res.status(409).json({message:'O curso foi alterado em outra janela. Copie suas alterações e recarregue a página.'});
      }
      const a = input.action;
      const moduleIds = new Set(modules.map(m=>m.id));
      const lessonIds = new Set(modules.flatMap(m=>m.lessons.map((l:{id:number})=>l.id)));
      const invalid = () => new Invalid('Esse conteúdo não pertence ao curso.');
      if ('id' in a && a.id && !(a.kind==='module'||a.kind==='deleteModule'?moduleIds:lessonIds).has(a.id)) throw invalid();
      let savedId;
      if (a.kind==='module') {
        if (a.id) {
          await client.query('update course_modules set title=$1,section=$2 where id=$3',[a.title,a.section,a.id]);
          savedId = a.id;
        } else {
          savedId = (await client.query(`insert into course_modules(course_id,title,section,"order")
            select $1,$2,$3,coalesce(max("order"),-1)+1 from course_modules where course_id=$1 returning id`,
            [courseId,a.title,a.section])).rows[0].id;
        }
      } else if (a.kind==='lesson') {
        if (!moduleIds.has(a.moduleId)) throw invalid();
        if ((a.active || a.content) && !youtubeId(a.content)) throw new Invalid('Informe um link válido do YouTube.');
        const args = [a.moduleId,a.title,a.description,a.content,a.active,a.duration];
        if (a.id) {
          await client.query(`update course_lessons set title=$2,description=$3,content=$4,is_active=$5,
            duration_seconds=$6 where id=$7 and module_id=$1`,[...args,a.id]).then(result=>{
              if (!result.rowCount) throw invalid();
            });
          savedId = a.id;
          await client.query('delete from course_materials where lesson_id=$1 and not (id=any($2::int[]))',[a.id,a.keep]);
        } else {
          savedId = (await client.query(`insert into course_lessons(module_id,title,description,content,is_active,duration_seconds,type,"order")
            select $1,$2,$3,$4,$5,$6,'video',coalesce(max("order"),-1)+1 from course_lessons where module_id=$1 returning id`,args)).rows[0].id;
        }
        if (req.file) {
          if (req.file.buffer.toString('ascii',0,5)!=='%PDF-') throw new Invalid('Selecione um arquivo PDF válido.');
          const name = Buffer.from(req.file.originalname,'latin1').toString('utf8').replace(/[\x00-\x1f/\\]/g,'_').slice(0,240);
          await client.query('insert into course_materials(lesson_id,name,pdf) values($1,$2,$3)',[savedId,name,req.file.buffer]);
        }
      } else if (a.kind==='order') {
        const current = modules.filter(m=>m.section===a.section);
        const same = (ids:number[], expected:number[]) => ids.length===expected.length &&
          new Set(ids).size===ids.length && expected.every(x=>ids.includes(x));
        if (!same(a.modules.map(m=>m.id),current.map(m=>m.id)) ||
            !same(a.modules.flatMap(m=>m.lessons),current.flatMap(m=>m.lessons.map((l:{id:number})=>l.id)))) throw invalid();
        await client.query(`update course_modules set "order"=s.n from unnest($1::int[]) with ordinality s(id,n)
          where course_modules.id=s.id`,[a.modules.map(m=>m.id)]);
        const lessons = a.modules.flatMap(m=>m.lessons.map((id,i)=>({id,i,mid:m.id})));
        await client.query(`update course_lessons set "order"=s.i,module_id=s.mid
          from json_to_recordset($1::json) as s(id int,i int,mid int) where course_lessons.id=s.id`,[JSON.stringify(lessons)]);
      } else if (a.kind==='move') {
        if (!a.ids.every(x=>moduleIds.has(x))) throw invalid();
        await client.query('update course_modules set section=$1 where id=any($2::int[])',[a.section,a.ids]);
      } else if (a.kind==='deleteModule') {
        await client.query('delete from course_modules where id=$1',[a.id]);
      } else {
        await client.query('delete from course_lessons where id=$1',[a.id]);
      }
      await client.query('update courses set content_version=content_version+1,updated_at=now() where id=$1',[courseId]);
      const updated = await readTree(client,courseId);
      await client.query('COMMIT');
      res.json({...course,version:course.version+1,modules:updated,savedId});
    } catch (e) {
      await client?.query('ROLLBACK').catch(()=>{});
      if (e instanceof Invalid) return res.status(400).json({message:e.message});
      console.error('course-editor', (e as {code?:string}).code);
      res.status(500).json({message:'Não foi possível acessar o conteúdo. Tente novamente.'});
    } finally {client?.release()}
  });

  app.get('/api/course-materials/:id',async (req,res)=>{
    res.set('Cache-Control','private, no-store');
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (!/^\d+$/.test(req.params.id)) return res.sendStatus(404);
    try {
      const file = (await pool.query(`select f.name,f.pdf from course_materials f
        join course_lessons l on f.lesson_id=l.id join course_modules m on m.id=l.module_id
        join courses c on c.id=m.course_id where f.id=$1 and ($2 or
          (c.is_active and m.is_active and l.is_active and ($3 or exists (
            select 1 from course_enrollments where course_id=c.id and user_id=$4 and is_active
          ))))`, [req.params.id,!!req.user.isAdmin,subscription(req.user),req.user.id])).rows[0];
      if (!file) return res.sendStatus(404);
      res.attachment(file.name).type('application/pdf').set('X-Content-Type-Options','nosniff').send(file.pdf);
    } catch {res.sendStatus(503)}
  });
}
