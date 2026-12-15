import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useToast } from './use-toast';
import { applyPayment } from '@/lib/extractInstallments';

/** Records an approved payment on an extract; it is then deducted from the extract and the contractor balance. */
export function useExtractPayment() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, amount }: { id: string; amount: number }) => {
      // Read the saved extract first so the payment is checked against its current amounts.
      const { data: current, error: readError } = await supabase.from('extracts')
        .select('amount,payment_type,status,installments_approvals,updated_at').eq('id', id).single();
      if (readError || !current) throw new Error('تعذر قراءة المستخلص');
      const list = applyPayment(current as any, amount, user?.id || null, new Date().toISOString());
      const { data, error } = await supabase.from('extracts')
        .update({ payment_type: 'دفعات', installments_approvals: list as any, installments_count: list.length, installment_amount: list[0].amount })
        .eq('id', id).eq('updated_at', (current as any).updated_at).select('id');
      if (error) throw new Error('تعذر حفظ الدفعة؛ تحقق من صلاحية تعديل المستخلصات');
      if (!data?.length) throw new Error('تغيّر المستخلص أثناء التعميد أو لا تملك صلاحية تعديله؛ حدّث الصفحة وأعد المحاولة');
    },
    onSuccess: () => {
      ['extracts', 'contractor-dues', 'payment-party-balances'].forEach(k => queryClient.invalidateQueries({ queryKey: [k] }));
      toast({ title: 'تم تعميد الدفعة وخصمها من المستخلص' });
    },
    onError: (e: any) => toast({ title: 'لم تُحفظ الدفعة', description: e.message, variant: 'destructive' }),
  });
}
