CREATE OR REPLACE FUNCTION public.validate_weekly_payment_schedule()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE p jsonb; o jsonb; seen text[] := '{}'; k text; mgr boolean := public.is_manager_or_admin();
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
  IF NOT mgr THEN
   o := NULL;
   IF TG_OP='UPDATE' THEN SELECT value INTO o FROM jsonb_array_elements(OLD.payments) WHERE value->>'id' = p->>'id' LIMIT 1; END IF;
   IF coalesce((p->>'transferred')::boolean,false) IS DISTINCT FROM coalesce((o->>'transferred')::boolean,false) THEN RAISE EXCEPTION 'تعميد التحويل للمدير أو مدير النظام فقط'; END IF;
   IF coalesce((o->>'transferred')::boolean,false) AND (p->'amount' IS DISTINCT FROM o->'amount' OR p->>'party_id' IS DISTINCT FROM o->>'party_id' OR p->>'kind' IS DISTINCT FROM o->>'kind') THEN RAISE EXCEPTION 'لا يمكن تعديل دفعة معمّدة'; END IF;
  END IF;
 END LOOP;
 IF TG_OP='UPDATE' AND NOT mgr THEN
  FOR o IN SELECT value FROM jsonb_array_elements(OLD.payments) WHERE coalesce((value->>'transferred')::boolean,false) LOOP
   IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.payments) n WHERE n.value->>'id' = o->>'id') THEN RAISE EXCEPTION 'لا يمكن حذف دفعة معمّدة'; END IF;
  END LOOP;
 END IF;
 NEW.updated_at := clock_timestamp();
 RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_delete_transferred_schedule()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $$
BEGIN
 IF NOT public.is_manager_or_admin() AND EXISTS (SELECT 1 FROM jsonb_array_elements(OLD.payments) v WHERE coalesce((v.value->>'transferred')::boolean,false)) THEN
  RAISE EXCEPTION 'لا يمكن حذف جدول يحتوي دفعات معمّدة';
 END IF;
 RETURN OLD;
END; $$;
DROP TRIGGER IF EXISTS prevent_delete_transferred_schedule ON public.weekly_payment_schedules;
CREATE TRIGGER prevent_delete_transferred_schedule BEFORE DELETE ON public.weekly_payment_schedules FOR EACH ROW EXECUTE FUNCTION public.prevent_delete_transferred_schedule();