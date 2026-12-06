import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { validatePayments, type ScheduledPayment } from '@/lib/paymentSchedule';
import type { Json } from '@/integrations/supabase/types';

export interface PaymentSchedule {
  id: string; user_id: string; week_start: string; budget: number;
  payments: ScheduledPayment[]; notes: string; created_at: string; updated_at: string;
}
export function usePaymentSchedules(week: string) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['weekly-payment-schedules', user?.id, week],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from('weekly_payment_schedules').select('*').eq('week_start', week).order('created_at');
      if (error) throw error;
      return (data || []).map(row => ({ ...row, payments: row.payments as unknown as ScheduledPayment[] })) as PaymentSchedule[];
    },
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: ['weekly-payment-schedules'] });
  const save = useMutation({
    mutationFn: async ({ existing, budget, payments, notes }: { existing: PaymentSchedule | null; budget: number; payments: ScheduledPayment[]; notes: string }) => {
      if (!user) throw new Error('يرجى تسجيل الدخول');
      const invalid = validatePayments(payments, budget);
      if (invalid) throw new Error(invalid);
      if (!payments.length) throw new Error('أضف دفعة واحدة على الأقل');
      const values = { budget, payments: payments as unknown as Json, notes };
      const request = existing
        ? supabase.from('weekly_payment_schedules').update(values).eq('id', existing.id).eq('updated_at', existing.updated_at)
        : supabase.from('weekly_payment_schedules').insert({ ...values, week_start: week, user_id: user.id });
      const { data, error } = await request.select().maybeSingle();
      if (error?.code === '23505') throw new Error('لديك جدول محفوظ لهذا الأسبوع؛ عدّله بدلاً من إضافة جدول آخر');
      if (error) throw error;
      if (!data) throw new Error('تغيّر الجدول أو لا تملك صلاحية تعديله؛ حدّث الصفحة وحاول مجدداً');
      return data;
    },
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: async (schedule: PaymentSchedule) => {
      const { data, error } = await supabase.from('weekly_payment_schedules').delete().eq('id', schedule.id).eq('updated_at', schedule.updated_at).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('تغيّر الجدول أو لا تملك صلاحية حذفه');
    },
    onSuccess: invalidate,
  });
  const setTransferred = useMutation({
    mutationFn: async ({ schedule, paymentId, value }: { schedule: PaymentSchedule; paymentId: string; value: boolean }) => {
      if (!user) throw new Error('يرجى تسجيل الدخول');
      const payments = schedule.payments.map(p => p.id === paymentId ? { ...p, transferred: value, transferred_at: value ? new Date().toISOString() : null, transferred_by: value ? user.id : null } : p);
      const { data, error } = await supabase.from('weekly_payment_schedules').update({ payments: payments as unknown as Json }).eq('id', schedule.id).eq('updated_at', schedule.updated_at).select().maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('تغيّر الجدول؛ حدّث الصفحة وحاول مجدداً');
      return { ...data, payments: data.payments as unknown as ScheduledPayment[] } as PaymentSchedule;
    },
    onSuccess: () => { invalidate(); qc.invalidateQueries({ queryKey: ['payment-party-balances'] }); },
  });
  return { ...query, schedules: query.data || [], save, remove, setTransferred };
}
