CREATE TABLE public.weekly_payment_schedules (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 week_start date NOT NULL,
 budget numeric(14,2) NOT NULL DEFAULT 200000,
 payments jsonb NOT NULL DEFAULT '[]'::jsonb,
 notes text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id, week_start)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.weekly_payment_schedules TO authenticated;
GRANT ALL ON public.weekly_payment_schedules TO service_role;
ALTER TABLE public.weekly_payment_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Schedules view" ON public.weekly_payment_schedules FOR SELECT TO authenticated USING (public.check_user_permission((select auth.uid()), 'payment_schedules', 'view') AND (user_id=(select auth.uid()) OR (select public.is_manager_or_admin())));
CREATE POLICY "Schedules create" ON public.weekly_payment_schedules FOR INSERT TO authenticated WITH CHECK (user_id=(select auth.uid()) AND public.check_user_permission((select auth.uid()), 'payment_schedules', 'create'));
CREATE POLICY "Schedules edit" ON public.weekly_payment_schedules FOR UPDATE TO authenticated USING (public.check_user_permission((select auth.uid()), 'payment_schedules', 'edit') AND (user_id=(select auth.uid()) OR (select public.is_manager_or_admin()))) WITH CHECK (public.check_user_permission((select auth.uid()), 'payment_schedules', 'edit') AND (user_id=(select auth.uid()) OR (select public.is_manager_or_admin())));
CREATE POLICY "Schedules delete" ON public.weekly_payment_schedules FOR DELETE TO authenticated USING (public.check_user_permission((select auth.uid()), 'payment_schedules', 'delete') AND (user_id=(select auth.uid()) OR (select public.is_manager_or_admin())));
CREATE INDEX weekly_payment_schedules_week_idx ON public.weekly_payment_schedules(week_start);
CREATE OR REPLACE FUNCTION public.validate_weekly_payment_schedule() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE p jsonb; seen text[] := '{}'; k text;
BEGIN
 IF TG_OP='UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN RAISE EXCEPTION 'لا يمكن تغيير منشئ الجدول'; END IF;
 IF extract(dow FROM NEW.week_start) <> 0 THEN RAISE EXCEPTION 'يجب أن يبدأ الأسبوع يوم الأحد'; END IF;
 IF NEW.budget < 0 OR NEW.budget::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'الميزانية غير صالحة'; END IF;
 IF jsonb_typeof(NEW.payments) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'الدفعات غير صالحة'; END IF;
 FOR p IN SELECT value FROM jsonb_array_elements(NEW.payments) LOOP
  IF p->>'kind' IS NULL OR p->>'kind' NOT IN ('contractor','supplier') OR coalesce(trim(p->>'name'),'')='' OR coalesce(p->>'party_id','')='' OR jsonb_typeof(p->'amount') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'اختر المقاول أو المورد وحدد المبلغ'; END IF;
  IF (p->>'amount')::numeric <= 0 OR (p->>'amount')::numeric <> round((p->>'amount')::numeric,2) THEN RAISE EXCEPTION 'يجب أن يكون مبلغ الدفعة موجباً وبمنزلتين عشريتين كحد أقصى'; END IF;
  k := (p->>'kind') || ':' || (p->>'party_id');
  IF k = ANY(seen) THEN RAISE EXCEPTION 'لا يمكن تكرار المستفيد في الجدول'; END IF;
  seen := array_append(seen,k);
 END LOOP;
 NEW.updated_at := clock_timestamp();
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.validate_weekly_payment_schedule() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER validate_weekly_payment_schedule BEFORE INSERT OR UPDATE ON public.weekly_payment_schedules FOR EACH ROW EXECUTE FUNCTION public.validate_weekly_payment_schedule();