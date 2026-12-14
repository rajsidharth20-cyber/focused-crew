CREATE OR REPLACE FUNCTION public.planner_startup(_today date)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$ SELECT jsonb_build_object(
 'subjects', (SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.sort_order), '[]'::jsonb) FROM (SELECT id,name,color,sort_order FROM public.subjects WHERE user_id=auth.uid()) r),
 'weekly_targets', (SELECT coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) FROM (SELECT id,subject_id,target,completed,deadline,progress_notes FROM public.weekly_targets WHERE user_id=auth.uid() AND (deadline IS NULL OR deadline>=_today)) r),
 'objectives', (SELECT coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) FROM (SELECT id,subject_id,task,estimated_minutes,completed,progress_notes,date,deadline,priority,recurring_days,is_template,template_id,skipped FROM public.daily_objectives WHERE user_id=auth.uid() AND date=_today AND is_template=false) r),
 'templates', (SELECT coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) FROM (SELECT id,subject_id,task,estimated_minutes,completed,progress_notes,date,deadline,priority,recurring_days,is_template,template_id,skipped FROM public.daily_objectives WHERE user_id=auth.uid() AND is_template=true) r),
 'commitments', (SELECT coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) FROM (SELECT id,title,start_time,end_time,type,date,recurring_days FROM public.commitments WHERE user_id=auth.uid() AND (date=_today OR recurring_days IS NOT NULL)) r),
 'events', (SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.event_date ASC NULLS LAST), '[]'::jsonb) FROM (SELECT id,title,event_date,start_time,end_time,description,recurring_days FROM public.events WHERE user_id=auth.uid() AND (event_date>=_today OR recurring_days IS NOT NULL)) r)
); $$;
REVOKE ALL ON FUNCTION public.planner_startup(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.planner_startup(date) TO authenticated;
CREATE OR REPLACE FUNCTION public.study_startup(_cutoff timestamptz, _timezone text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$ SELECT jsonb_build_object(
 'tags', (SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at), '[]'::jsonb) FROM (SELECT id,name,color,created_at FROM public.study_tags WHERE user_id=auth.uid()) r),
 'sessions', (SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.started_at DESC,r.id), '[]'::jsonb) FROM (SELECT id,tag_id,subject_id,topic,type,duration_seconds,planned_seconds,started_at,ended_at,notes,delay_minutes FROM public.study_sessions WHERE user_id=auth.uid() AND started_at>=_cutoff) r),
 'older_day_totals', (SELECT coalesce(jsonb_object_agg(day,seconds), '{}'::jsonb) FROM public.study_day_totals(_cutoff,_timezone))
); $$;
REVOKE ALL ON FUNCTION public.study_startup(timestamptz,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.study_startup(timestamptz,text) TO authenticated;