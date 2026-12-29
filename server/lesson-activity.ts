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
        INSERT INTO lesson_comments(lesson_id,user_id,comment) VALUES ($1,$2,$3)
        RETURNING id,created_at,comment`,[...res.locals.ids,text.trim()]);
      res.status(201).json({...rows[0],createdAt:rows[0].created_at,success:true});
    } catch {res.sendStatus(503)}
  });
  app.get('/api/lessons/:id/comments', access, async (req,res) => {
    const before = req.query.before === undefined ? null : Number(req.query.before);
    if (before!==null && !positiveId(before)) return res.sendStatus(400);
    try {
      const {rows} = await pool.query(`
        SELECT lc.id,lc.comment,lc.created_at,u.username,u.profile_image
          FROM lesson_comments lc JOIN users u ON u.id=lc.user_id
          WHERE lc.lesson_id=$1 AND ($2::int IS NULL OR lc.id<$2)
          ORDER BY lc.id DESC LIMIT 21`,[res.locals.ids[0],before]);
      const count = await pool.query('SELECT count(*)::int AS total FROM lesson_comments WHERE lesson_id=$1',[res.locals.ids[0]]);
      res.set('X-Total-Count',String(count.rows[0].total)).set('X-Has-More',String(rows.length>20));
      res.json(rows.slice(0,20));
    } catch {res.sendStatus(503)}
  });
}
