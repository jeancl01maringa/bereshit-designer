import type { Express, RequestHandler } from 'express';
import { pool } from './db';

const positiveId = (n: number) => Number.isInteger(n) && n > 0 && n <= 2147483647;

export function registerLessonActivity(app: Express, subscription: (user: Express.User) => boolean) {
  // A lesson ID alone never grants access. Match the catalog and the private PDF route.
  const access: RequestHandler = async (req, res, next) => {
    res.set('Cache-Control','private, no-store');
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (req.method === 'POST' && !req.is('application/json')) return res.sendStatus(415);
    const lessonId = req.params.id ? Number(req.params.id) : req.body?.lessonId;
    if (!positiveId(lessonId)) return res.sendStatus(400);
    const user = req.user;
    try {
      const {rowCount} = await pool.query(`
        SELECT 1 FROM course_lessons l
        JOIN course_modules m ON m.id=l.module_id
        JOIN courses c ON c.id=m.course_id
        WHERE l.id=$1 AND l.is_active AND m.is_active AND (c.is_active OR $2)
          AND ($3 OR EXISTS (SELECT 1 FROM course_enrollments
            WHERE course_id=c.id AND user_id=$4 AND is_active))`,
        [lessonId, !!user.isAdmin, subscription(user), user.id]);
      if (!rowCount) return res.sendStatus(404);
      res.locals.ids = [lessonId,user.id];
      next();
    } catch {res.sendStatus(503)}
  };

  app.post('/api/lessons/:id/play', access, async (_req,res) => {
    try {
      // A playback never overwrites an existing completion or its timestamp.
      const result = await pool.query(`
        INSERT INTO course_progress(lesson_id,user_id,is_completed,last_played_at)
        SELECT id,$2,false,now() FROM course_lessons WHERE id=$1 AND type='video'
        ON CONFLICT (user_id,lesson_id) DO UPDATE SET last_played_at=now()`,
        res.locals.ids);
      res.sendStatus(result.rowCount ? 204 : 404);
    } catch {res.sendStatus(503)}
  });

  app.post('/api/course-progress', access, async (req,res) => {
    const done = req.body.isCompleted;
    if (typeof done !== 'boolean') return res.sendStatus(400);
    try {
      const {rows} = await pool.query(`
        INSERT INTO course_progress(lesson_id,user_id,is_completed,completed_at)
        VALUES ($1,$2,$3,CASE WHEN $3 THEN now() END)
        ON CONFLICT (user_id,lesson_id) DO UPDATE SET
          is_completed=excluded.is_completed, completed_at=excluded.completed_at
        RETURNING *`, [...res.locals.ids,done]);
      res.json(rows[0]);
    } catch {res.sendStatus(503)}
  });

  app.post('/api/lessons/:id/rating', access, async (req,res) => {
    const rating = req.body.rating;
    if (!Number.isInteger(rating) || rating<1 || rating>5) return res.sendStatus(400);
    try {
      await pool.query(`
        INSERT INTO lesson_ratings(lesson_id,user_id,rating) VALUES ($1,$2,$3)
        ON CONFLICT (user_id,lesson_id) DO UPDATE SET rating=excluded.rating,updated_at=now()`,
        [...res.locals.ids,rating]);
      res.json({success:true,rating});
    } catch {res.sendStatus(503)}
  });
  app.get('/api/lessons/:id/rating', access, async (_req,res) => {
    try {
      const {rows} = await pool.query(`
        SELECT coalesce(avg(rating),0) AS average_rating, count(*) AS rating_count,
          max(rating) FILTER (WHERE user_id=$2) AS rating
        FROM lesson_ratings WHERE lesson_id=$1`,res.locals.ids);
      res.json(rows[0]);
    } catch {res.sendStatus(503)}
  });

  app.post('/api/lessons/:id/comments', access, async (req,res) => {
    const text = req.body.comment;
    if (typeof text!=='string' || !text.trim() || text.length>2000) return res.sendStatus(400);
    try {
      const {rows} = await pool.query(`
        INSERT INTO lesson_comments(lesson_id,user_id,comment,status) VALUES ($1,$2,$3,'pending')
        RETURNING id,status`,[...res.locals.ids,text.trim()]);
      res.status(201).json({...rows[0],success:true});
    } catch {res.sendStatus(503)}
  });
  app.get('/api/lessons/:id/comments', access, async (req,res) => {
    const before = req.query.before === undefined ? null : Number(req.query.before);
    if (before!==null && !positiveId(before)) return res.sendStatus(400);
    try {
      const {rows} = await pool.query(`
        SELECT lc.id,lc.comment,lc.created_at,u.username,u.profile_image,
                 lc.reply,lc.replied_at,staff.username as reply_author
          FROM lesson_comments lc JOIN users u ON u.id=lc.user_id
          LEFT JOIN users staff ON staff.id=lc.replied_by
          WHERE lc.status='approved' AND lc.lesson_id=$1 AND ($2::int IS NULL OR lc.id<$2)
          ORDER BY lc.id DESC LIMIT 21`,[res.locals.ids[0],before]);
      const count = await pool.query("SELECT count(*)::int AS total FROM lesson_comments WHERE lesson_id=$1 AND status='approved'",[res.locals.ids[0]]);
      res.set('X-Total-Count',String(count.rows[0].total)).set('X-Has-More',String(rows.length>20));
      res.json(rows.slice(0,20));
    } catch {res.sendStatus(503)}
  });

  // These routes also run behind the global /api/admin guard.
  const base = '/api/admin/courses/:courseId/comments';
  app.get(base, async (req,res) => {
    res.set('Cache-Control','private, no-store');
    if (!req.isAuthenticated() || !req.user.isAdmin) return res.sendStatus(403);
    const courseId = Number(req.params.courseId);
    const status = String(req.query.status || 'all');
    const page = Number(req.query.page || 1);
    const search = String(req.query.q || '').trim();
    if (!positiveId(courseId) || !positiveId(page) || page>1000000 || search.length>160 ||
        !['all','approved','pending','rejected'].includes(status)) return res.sendStatus(400);
    try {
      const result = await pool.query(`
        WITH items AS (
          SELECT lc.id, lc.status, lc.comment, lc.reply, lc.revision, lc.created_at, lc.replied_at,
                 u.username, l.title AS lesson, l.id AS lesson_id, m.title AS module, staff.username AS reply_author
          FROM lesson_comments lc
          JOIN course_lessons l ON l.id=lc.lesson_id
          JOIN course_modules m ON m.id=l.module_id
          JOIN users u ON u.id=lc.user_id
          LEFT JOIN users staff ON staff.id=lc.replied_by
          WHERE m.course_id=$1 AND ($3='' OR strpos(lower(concat_ws(' ',u.username,lc.comment,lc.reply,l.title,m.title)),lower($3))>0)
        )
        SELECT count(*)::int AS total,
               (count(*) FILTER (WHERE status='pending'))::int AS pending,
               (count(*) FILTER (WHERE status='approved'))::int AS approved,
               (count(*) FILTER (WHERE status='rejected'))::int AS rejected,
               coalesce((SELECT json_agg(batch) FROM (
                 SELECT * FROM items WHERE $2='all' OR status=$2
                 ORDER BY id DESC LIMIT 20 OFFSET $4
               ) batch),'[]'::json) AS items
        FROM items`,[courseId,status,search,(page-1)*20]);
      res.json(result.rows[0]);
    } catch {res.sendStatus(503)}
  });

  app.patch(base+'/:id', async (req,res) => {
    res.set('Cache-Control','private, no-store');
    if (!req.isAuthenticated() || !req.user.isAdmin) return res.sendStatus(403);
    if (!req.is('application/json')) return res.sendStatus(415);
    const courseId = Number(req.params.courseId), id = Number(req.params.id);
    const {revision,action,reply} = req.body || {};
    if (!positiveId(courseId) || !positiveId(id) || !Number.isInteger(revision) || revision<0) return res.sendStatus(400);
    // Scope each write to the course and the exact revision seen in the panel.
    const where = `WHERE lc.id=$1 AND lc.revision=$2 AND EXISTS (
      SELECT 1 FROM course_lessons l JOIN course_modules m ON m.id=l.module_id
      WHERE l.id=lc.lesson_id AND m.course_id=$3)`;
    const args: (number|string)[] = [id,revision,courseId];
    let change;
    switch (action) {
      case 'approve':
      case 'reject':
        args.push(action==='approve'?'approved':'rejected');
        change='status=$4';
        break;
      case 'reply':
        if (typeof reply!=='string' || !reply.trim() || reply.length>2000) return res.sendStatus(400);
        args.push(reply.trim(),req.user.id);
        change='reply=$4, replied_by=$5, replied_at=now()';
        break;
      case 'removeReply':
        change='reply=null, replied_by=null, replied_at=null';
        break;
      case 'delete': break;
      default: return res.sendStatus(400);
    }
    try {
      const result = await pool.query(action==='delete' ? 'DELETE FROM lesson_comments lc '+where :
        'UPDATE lesson_comments lc SET '+change+',revision=revision+1,updated_at=now() '+where,args);
      if (!result.rowCount) return res.sendStatus(409);
      res.sendStatus(204);
    } catch {res.sendStatus(503)}
  });
}
