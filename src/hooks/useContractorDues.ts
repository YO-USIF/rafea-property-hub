import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useUserRole } from './useUserRole';
import type { ContractorWork } from '@/lib/contractorDues';
import type { ScheduledPayment } from '@/lib/paymentSchedule';

export function useContractorDues() {
  const { user } = useAuth();
  const { isAdmin, isManager, loading } = useUserRole();
  return useQuery({
    queryKey: ['contractor-dues', user?.id, isAdmin, isManager],
    enabled: !!user && !loading,
    queryFn: async () => {
      // Fetch all visible pages, never silently truncate balances at the API row limit.
      const fetchAll = async (table: 'extracts' | 'assignment_orders' | 'weekly_payment_schedules', columns: string) => {
        const rows: any[] = [];
        for (let offset = 0; ; offset += 500) {
          let q = supabase.from(table).select(columns).order('id').range(offset, offset + 499);
          if (!isAdmin && !isManager) q = q.eq('user_id', user!.id);
          const { data, error } = await q;
          if (error) throw new Error('تعذر تحميل الكشف كاملاً؛ تحقق من صلاحيات المستخلصات وأوامر التكليف وجدولة الدفعات ثم أعد المحاولة');
          rows.push(...(data || []));
          if (!data || data.length < 500) return rows;
        }
      };
      const [extracts, orders, schedules] = await Promise.all([
        fetchAll('extracts', 'id,contractor_name,project_id,project_name,amount,extract_number,extract_date,description,status'),
        fetchAll('assignment_orders', 'id,contractor_name,project_id,project_name,amount,order_number,order_date,description'),
        fetchAll('weekly_payment_schedules', 'id,payments'),
      ]);
      const works: ContractorWork[] = [
        ...extracts.map(r => ({ ...r, kind: 'extract' as const, number: r.extract_number, date: r.extract_date })),
        ...orders.map(r => ({ ...r, kind: 'assignment' as const, number: r.order_number, date: r.order_date })),
      ];
      return { works, payments: schedules.flatMap(r => r.payments as ScheduledPayment[]) };
    },
    refetchOnWindowFocus: true,
  });
}
