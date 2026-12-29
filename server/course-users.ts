import type { Express } from "express";
import { pool } from "./db";

// Same access rules as the classroom. A user with multiple grants occupies one row.
export const courseAccess = `case
  when u.is_admin then 'Administrador'
  when c.is_active and exists (
    select 1 from course_enrollments e
    where e.course_id=c.id and e.user_id=u.id and e.is_active
  ) then 'Matrícula'
  when c.is_active and u.tipo='premium' and u.active
    and (u.data_vencimento is null or u.data_vencimento > now() at time zone 'UTC')
    then 'Premium'
end`;

const report = `
  with eligible as (
    select u.id,u.username,u.email,${courseAccess} as access
    from courses c cross join users u
    where c.id=$1 and ($2::int is null or u.id=$2)
      and ($3='' or strpos(lower(concat_ws(' ',u.username,u.email)),lower($3))>0)
  ), members as (
    select * from eligible where access is not null
  ), page as (
    select * from members order by lower(username),id limit 20 offset $4
  ), lessons as (
    select l.id, l.title, m.title as module, m.id as module_id, m.section,
      m."order" as module_order, l."order" as lesson_order
    from course_lessons l join course_modules m on m.id=l.module_id
    where m.course_id=$1 and m.is_active and l.is_active
  ), activity as (
    select p.id as user_id,l.id,l.title,l.module,l.module_id,l.section,l.module_order,l.lesson_order,
           cp.last_played_at as played, coalesce(cp.is_completed,false) as completed,
           cp.completed_at at time zone 'UTC' as completed_at,r.rating
    from page p cross join lessons l
    left join course_progress cp on cp.user_id=p.id and cp.lesson_id=l.id
    left join lesson_ratings r on r.user_id=p.id and r.lesson_id=l.id
  ), summary as (
    select user_id, count(*) filter(where completed) as completed,
      count(*) filter(where played is not null) as played,
      round(avg(rating),1) as rating, count(rating) as ratings,
      max(played) as last_played,
      (array_agg(title order by played desc,id) filter(where played is not null))[1] as last_title,
      case when $2 is not null then json_agg(json_build_object(
        'id',id,'title',title,'module',module,'moduleId',module_id,'section',section,
        'played',played,'completed',completed,'completedAt',completed_at,'rating',rating
      ) order by case section when 'principal' then 1 when 'adicional' then 2 else 3 end,
        module_order,module_id,lesson_order,id) filter(where $2 is not null) end as lessons
    from activity group by user_id
  )
  select (select count(*)::int from members) as total,
         (select count(*)::int from lessons) as lessons,
         coalesce(json_agg(json_build_object(
           'id',p.id,'name',p.username,'email',p.email,'access',p.access,
           'completed',coalesce(s.completed,0),'played',coalesce(s.played,0),
           'lastPlayed',s.last_played,'lastTitle',s.last_title,'rating',s.rating,
           'ratings',coalesce(s.ratings,0),'details',s.lessons
         ) order by lower(p.username),p.id),'[]'::json) as users
    from page p left join summary s on p.id=s.user_id
`;

export function registerCourseUsers(app: Express) {
  app.get('/api/admin/courses/:courseId/users', async (req,res) => {
    res.set('Cache-Control','private, no-store');
    if (!req.isAuthenticated() || !req.user.isAdmin) return res.sendStatus(403);
    const courseId = Number(req.params.courseId);
    const userId = req.query.userId===undefined ? null : Number(req.query.userId);
    const page = Number(req.query.page ?? 1);
    const search = String(req.query.q ?? '').trim();
    const validId = (id:number) => Number.isInteger(id) && id>0 && id<=2147483647;
    if(!validId(courseId) || (userId!==null && !validId(userId)) ||
       !validId(page) || page>1000000 || search.length>160) return res.sendStatus(400);
    try {
      const {rows} = await pool.query(report,[courseId,userId,userId ? '' : search,userId ? 0 : (page-1)*20]);
      if(userId && !rows[0].users.length) return res.sendStatus(404);
      res.json(rows[0]);
    } catch {
      res.status(503).json({message:'Não foi possível consultar os usuários deste curso.'});
    }
  });
}
