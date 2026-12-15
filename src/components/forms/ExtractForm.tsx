import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FileUpload } from '@/components/ui/file-upload';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { useExtracts } from '@/hooks/useExtracts';
import { useProjects } from '@/hooks/useProjects';
import { useContractors } from '@/hooks/useContractors';
import { extractFormSchema, type ExtractFormData } from '@/lib/validationSchemas';
import { ZodError } from 'zod';

interface Extract {
  id?: string;
  extract_number: string;
  contractor_name: string;
  project_name: string;
  project_id?: string;
  amount: number;
  description: string;
  extract_date: string;
  status: string;
  percentage_completed?: number;
  current_amount?: number;
  previous_amount?: number;
  attached_file_url?: string;
  attached_file_name?: string;
  attached_file_url_2?: string;
  attached_file_name_2?: string;
  tax_included?: boolean;
  tax_amount?: number;
  amount_before_tax?: number;
  is_external_project?: boolean;
  payment_type?: string;
  installments_count?: number;
  installment_amount?: number;
  zone?: string | null;
}

interface ExtractFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  extract?: Extract;
  onSuccess: () => void;
  isProjectManager?: boolean;
}

const ExtractForm = ({ open, onOpenChange, extract, onSuccess, isProjectManager = false }: ExtractFormProps) => {
  const { toast } = useToast();
  const { createExtract, updateExtract } = useExtracts();
  const { projects } = useProjects();
  const { contractors } = useContractors();
  const [loading, setLoading] = useState(false);
  const installmentMode = 'manual' as 'auto' | 'manual';
  const savedInstallments: any[] = Array.isArray((extract as any)?.installments_approvals) ? (extract as any).installments_approvals : [];
  const [installmentAmounts, setInstallmentAmounts] = useState<number[]>(savedInstallments.map(i => Number(i.amount) || 0));
  // Saved index each row came from (null = new row), so approval follows the payment when rows are deleted.
  const [installmentOrigins, setInstallmentOrigins] = useState<(number | null)[]>(savedInstallments.map(i => i.index ?? null));
  const rowApproved = (i: number) => installmentOrigins[i] != null && !!savedInstallments.find(x => x.index === installmentOrigins[i])?.approved;
  useEffect(() => {
    const list: any[] = Array.isArray((extract as any)?.installments_approvals) ? (extract as any).installments_approvals : [];
    setInstallmentAmounts(list.map(i => Number(i.amount) || 0));
    setInstallmentOrigins(list.map(i => i.index ?? null));
  }, [extract]);
  const [formData, setFormData] = useState<Extract>({
    extract_number: extract?.extract_number || '',
    contractor_name: extract?.contractor_name || '',
    project_name: extract?.project_name || '',
    project_id: extract?.project_id || "none",
    amount: extract?.amount || 0,
    description: extract?.description || '',
    extract_date: extract?.extract_date || new Date().toISOString().split('T')[0],
    status: extract?.status || 'قيد المراجعة',
    percentage_completed: extract?.percentage_completed || 0,
    current_amount: extract?.current_amount || 0,
    previous_amount: extract?.previous_amount || 0,
    attached_file_url: extract?.attached_file_url || '',
    attached_file_name: extract?.attached_file_name || '',
    attached_file_url_2: extract?.attached_file_url_2 || '',
    attached_file_name_2: extract?.attached_file_name_2 || '',
    tax_included: extract?.tax_included || false,
    tax_amount: extract?.tax_amount || 0,
    amount_before_tax: extract?.amount_before_tax || 0,
    is_external_project: extract?.is_external_project || false,
    payment_type: extract?.payment_type || 'كامل',
    installments_count: extract?.installments_count || 1,
    installment_amount: extract?.installment_amount || 0,
    zone: extract?.zone ?? null,
  });

  // تحديث البيانات عند تغيير العنصر المرسل للتعديل
  useEffect(() => {
    if (extract) {
      const isExternal = !extract.project_id || extract.project_id === "none" || extract.project_id === "external";
      setFormData({
        extract_number: extract.extract_number || '',
        contractor_name: extract.contractor_name || '',
        project_name: extract.project_name || '',
        project_id: isExternal ? "external" : (extract.project_id || "none"),
        amount: extract.amount || 0,
        description: extract.description || '',
        extract_date: extract.extract_date || new Date().toISOString().split('T')[0],
        status: extract.status || 'قيد المراجعة',
        percentage_completed: extract.percentage_completed || 0,
        current_amount: extract.current_amount || 0,
        previous_amount: extract.previous_amount || 0,
        attached_file_url: extract.attached_file_url || '',
        attached_file_name: extract.attached_file_name || '',
        attached_file_url_2: extract.attached_file_url_2 || '',
        attached_file_name_2: extract.attached_file_name_2 || '',
        tax_included: extract.tax_included || false,
        tax_amount: extract.tax_amount || 0,
        amount_before_tax: extract.amount_before_tax || 0,
        is_external_project: isExternal && extract.project_name ? true : false,
        payment_type: extract.payment_type || 'كامل',
        installments_count: extract.installments_count || 1,
        installment_amount: extract.installment_amount || 0,
        zone: extract.zone ?? null,
      });
    } else {
      setFormData({
        extract_number: '',
        contractor_name: '',
        project_name: '',
        project_id: "none",
        amount: 0,
        description: '',
        extract_date: new Date().toISOString().split('T')[0],
        status: 'قيد المراجعة',
        percentage_completed: 0,
        current_amount: 0,
        previous_amount: 0,
        attached_file_url: '',
        attached_file_name: '',
        attached_file_url_2: '',
        attached_file_name_2: '',
        tax_included: false,
        tax_amount: 0,
        amount_before_tax: 0,
        is_external_project: false,
        payment_type: 'كامل',
        installments_count: 1,
        installment_amount: 0,
        zone: null,
      });
    }
  }, [extract]);

  // حساب المبلغ قبل الضريبة = قيمة المستخلص الحالي - المبلغ المدفوع سابقاً
  // ثم حساب الضريبة وإجمالي المبلغ
  useEffect(() => {
    const amountBeforeTax = Math.max(0, (formData.current_amount || 0) - (formData.previous_amount || 0));
    
    let total: number;
    if (formData.tax_included && amountBeforeTax > 0) {
      const taxAmount = amountBeforeTax * 0.15;
      total = Math.round((amountBeforeTax + taxAmount) * 100) / 100;
      setFormData(prev => ({
        ...prev,
        amount_before_tax: Math.round(amountBeforeTax * 100) / 100,
        tax_amount: Math.round(taxAmount * 100) / 100,
        amount: total,
        installment_amount: installmentMode === 'auto' && prev.payment_type === 'دفعات' && (prev.installments_count || 1) > 0 
          ? Math.round((total / (prev.installments_count || 1)) * 100) / 100 : prev.installment_amount
      }));
    } else {
      total = amountBeforeTax;
      setFormData(prev => ({
        ...prev,
        amount_before_tax: amountBeforeTax,
        tax_amount: 0,
        amount: amountBeforeTax,
        installment_amount: installmentMode === 'auto' && prev.payment_type === 'دفعات' && (prev.installments_count || 1) > 0 
          ? Math.round((amountBeforeTax / (prev.installments_count || 1)) * 100) / 100 : prev.installment_amount
      }));
    }
  }, [formData.previous_amount, formData.current_amount, formData.tax_included, installmentMode]);

  // While only the first payment exists and it is not approved, it follows the extract value.
  useEffect(() => {
    setInstallmentAmounts(prev => prev.length === 1 && !rowApproved(0) ? [Number(formData.amount) || 0] : prev);
  }, [formData.amount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const extractPayload = {
        extract_number: formData.extract_number && formData.extract_number.trim() !== '' ? formData.extract_number : undefined,
        contractor_name: (formData.contractor_name && formData.contractor_name.trim() !== '')
          ? formData.contractor_name
          : (extract?.contractor_name || ''),
        project_name: formData.project_name,
        project_id: formData.project_id === "none" || formData.project_id === "external" || formData.project_id === "multiple" || !formData.project_id ? null : formData.project_id,
        amount: Number(formData.amount || 0),
        amount_before_tax: formData.amount_before_tax !== undefined ? Number(formData.amount_before_tax) : 0,
        tax_amount: formData.tax_amount !== undefined ? Number(formData.tax_amount) : 0,
        tax_included: formData.tax_included,
        description: formData.description,
        extract_date: formData.extract_date,
        status: isProjectManager ? 'قيد المراجعة' : formData.status,
        percentage_completed: formData.percentage_completed !== undefined ? Number(formData.percentage_completed) : 0,
        current_amount: formData.current_amount !== undefined ? Number(formData.current_amount) : 0,
        previous_amount: formData.previous_amount !== undefined ? Number(formData.previous_amount) : 0,
        attached_file_url: formData.attached_file_url || '',
        attached_file_name: formData.attached_file_name || '',
        attached_file_url_2: formData.attached_file_url_2 || '',
        attached_file_name_2: formData.attached_file_name_2 || '',
        payment_type: formData.payment_type || 'كامل',
        installments_count: formData.payment_type === 'دفعات' ? Math.max(1, installmentAmounts.length) : 1,
        installment_amount: formData.payment_type === 'دفعات' ? Number(installmentAmounts[0] || 0) : 0,
        zone: formData.zone || null,
      };

      // التحقق من صحة البيانات باستخدام Zod
      const validatedData: any = extractFormSchema.parse(extractPayload);
      if (validatedData.payment_type === 'دفعات') {
        const entered = installmentAmounts.reduce((t, n) => t + (Number(n) || 0), 0);
        if (Number(validatedData.amount || 0) > 0 && entered - Number(validatedData.amount || 0) > 0.009) throw new Error('مجموع الدفعات يتجاوز قيمة المستخلص');
        validatedData.installment_amounts = installmentAmounts;
        validatedData.installment_origins = installmentAmounts.map((_, i) => installmentOrigins[i] ?? null);
      }

      if (extract?.id) {
        await updateExtract.mutateAsync({ id: extract.id, ...validatedData });
      } else {
        await createExtract.mutateAsync(validatedData);
      }
      
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      console.error('Error saving extract:', error);
      if (error.name === 'ZodError') {
        // عرض أخطاء التحقق للمستخدم
        const errorMessage = error.errors.map((err: any) => `${err.path.join('.')}: ${err.message}`).join('\n');
        toast({
          title: 'بيانات غير صحيحة',
          description: errorMessage,
          variant: 'destructive'
        });
      } else {
        toast({
          title: 'حدث خطأ أثناء حفظ البيانات',
          description: 'يرجى المحاولة مرة أخرى',
          variant: 'destructive'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {extract ? 'تعديل المستخلص' : 'إضافة مستخلص جديد'}
          </DialogTitle>
          <DialogDescription>
            {extract ? 'قم بتعديل بيانات المستخلص' : 'أدخل بيانات المستخلص الجديد'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="extract_number">رقم المستخلص</Label>
              <Input
                id="extract_number"
                value={formData.extract_number}
                onChange={(e) => setFormData(prev => ({ ...prev, extract_number: e.target.value }))}
                placeholder="سيتم إنشاؤه تلقائياً"
                disabled={!extract?.id}
              />
              <p className="text-xs text-muted-foreground">سيتم إنشاء الرقم تلقائياً عند الحفظ</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contractor_name">اسم المقاول</Label>
              <Select
                value={formData.contractor_name || undefined}
                onValueChange={(value) => { if (value) setFormData(prev => ({ ...prev, contractor_name: value })); }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="اختر المقاول" />
                </SelectTrigger>
                <SelectContent>
                  {/* Show current contractor name as option if not in the list */}
                  {formData.contractor_name && !contractors.some((c: any) => c.name === formData.contractor_name) && (
                    <SelectItem key="current" value={formData.contractor_name}>
                      {formData.contractor_name}
                    </SelectItem>
                  )}
                  {contractors.map((contractor: any) => (
                    <SelectItem key={contractor.id} value={contractor.name}>
                      {contractor.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="project">المشروع</Label>
              <Select
                value={formData.project_id}
                onValueChange={(value) => {
                  const selectedProject: any = projects.find((p: any) => p.id === value);
                  setFormData(prev => ({ 
                    ...prev, 
                    project_id: value === "none" ? "" : value,
                    project_name: value === "none" ? "" : value === "multiple" ? "المشروعين مع بعض" : value === "external" ? prev.project_name : (selectedProject ? selectedProject.name : ""),
                    is_external_project: value === "external",
                    zone: selectedProject?.zone ?? (value === "none" || value === "external" ? prev.zone : prev.zone) ?? null,
                  }));
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="اختر المشروع" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">بدون مشروع</SelectItem>
                  <SelectItem value="external">مشروع خارجي</SelectItem>
                  <SelectItem value="multiple">المشروعين مع بعض</SelectItem>
                  {projects.map((project: any) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {formData.project_id === "external" && (
              <div className="space-y-2">
                <Label htmlFor="external_project_name">اسم المشروع الخارجي</Label>
                <Input
                  id="external_project_name"
                  value={formData.project_name}
                  onChange={(e) => setFormData(prev => ({ ...prev, project_name: e.target.value }))}
                  placeholder="أدخل اسم المشروع الخارجي"
                  required
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="zone">النطاق (Zone)</Label>
              <Input
                id="zone"
                value={formData.zone || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, zone: e.target.value || null }))}
                placeholder="يُستمد من المشروع أو أدخل نطاقاً"
                list="extract-zones-list"
              />
              <datalist id="extract-zones-list">
                <option value="ZONE1" />
                <option value="ZONE2" />
              </datalist>
              <p className="text-xs text-muted-foreground">يدعم أي نطاق للمشاريع الحالية والقادمة</p>
            </div>

            <div className="space-y-2 md:col-span-2">
              <div className="flex items-center space-x-2 space-x-reverse">
                <Checkbox
                  id="tax_included"
                  checked={formData.tax_included}
                  onCheckedChange={(checked) => 
                    setFormData(prev => ({ ...prev, tax_included: checked as boolean }))
                  }
                />
                <Label htmlFor="tax_included" className="cursor-pointer">
                  شامل ضريبة القيمة المضافة 15%
                </Label>
              </div>
            </div>

            {formData.tax_included && formData.amount > 0 && (
              <>
                <div className="space-y-2">
                  <Label>المبلغ قبل الضريبة</Label>
                  <Input
                    type="number"
                    value={formData.amount_before_tax?.toFixed(2) || 0}
                    disabled
                    className="bg-muted"
                  />
                </div>

                <div className="space-y-2">
                  <Label>قيمة الضريبة (15%)</Label>
                  <Input
                    type="number"
                    value={formData.tax_amount?.toFixed(2) || 0}
                    disabled
                    className="bg-muted"
                  />
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label htmlFor="extract_date">تاريخ المستخلص</Label>
              <Input
                id="extract_date"
                type="date"
                value={formData.extract_date}
                onChange={(e) => setFormData(prev => ({ ...prev, extract_date: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="percentage_completed">نسبة الإنجاز (%)</Label>
              <Input
                id="percentage_completed"
                type="number"
                min="0"
                max="100"
                value={formData.percentage_completed}
                onChange={(e) => setFormData(prev => ({ ...prev, percentage_completed: parseFloat(e.target.value) || 0 }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="previous_amount">المبلغ المدفوع سابقاً</Label>
              <Input
                id="previous_amount"
                type="number"
                step="0.01"
                value={formData.previous_amount}
                onChange={(e) => setFormData(prev => ({ ...prev, previous_amount: parseFloat(e.target.value) || 0 }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="current_amount">قيمة المستخلص الحالي</Label>
              <Input
                id="current_amount"
                type="number"
                step="0.01"
                value={formData.current_amount}
                onChange={(e) => setFormData(prev => ({ ...prev, current_amount: parseFloat(e.target.value) || 0 }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">إجمالي المبلغ {formData.tax_included ? '(شامل الضريبة)' : ''}</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                value={formData.amount}
                disabled
                className="bg-muted/50 font-bold text-primary"
              />
              <p className="text-xs text-muted-foreground">
                {formData.tax_included 
                  ? 'يحسب تلقائياً: (المدفوع سابقاً + المستخلص الحالي) + ضريبة 15%'
                  : 'يحسب تلقائياً: المبلغ المدفوع سابقاً + قيمة المستخلص الحالي'}
              </p>
            </div>

            {/* نظام الدفعات */}
            <div className="space-y-2 md:col-span-2">
              <Label>نوع الدفع</Label>
              <Select
                value={formData.payment_type || 'كامل'}
                onValueChange={(value) => {
                  setFormData(prev => ({ ...prev, payment_type: value }));
                  if (value === 'دفعات' && installmentAmounts.length === 0) { setInstallmentAmounts([Number(formData.amount) || 0]); setInstallmentOrigins([null]); }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="كامل">دفعة كاملة</SelectItem>
                  <SelectItem value="دفعات">دفعات متعددة</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formData.payment_type === 'دفعات' && (() => {
              const entered = installmentAmounts.reduce((t, n) => t + (Number(n) || 0), 0);
              const diff = Math.round(((Number(formData.amount) || 0) - entered) * 100) / 100;
              return (
                <div className="space-y-2 md:col-span-2 rounded-md border p-3">
                  <Label>الدفعات (أدخل كل دفعة على حدة){formData.tax_included ? " — أدخل المبلغ قبل الضريبة وتُضاف 15% تلقائياً" : ""}</Label>
                  {installmentAmounts.map((amt, i) => {
                    const approved = rowApproved(i);
                    return (
                      <div key={i} className="flex items-center gap-2">
                        <span className="w-20 text-sm">دفعة {i + 1}</span>
                        <Input type="number" step="0.01" value={formData.tax_included ? Math.round(amt / 1.15 * 100) / 100 : amt} disabled={approved} className="font-semibold"
                          placeholder={formData.tax_included ? 'المبلغ قبل الضريبة' : undefined}
                          onChange={(e) => { const raw = parseFloat(e.target.value) || 0; const v = formData.tax_included ? Math.round(raw * 1.15 * 100) / 100 : raw; setInstallmentAmounts(prev => prev.map((x, j) => j === i ? v : x)); }} />
                        {formData.tax_included && <span className="text-xs text-muted-foreground whitespace-nowrap">+ ضريبة 15% = {Number(amt).toLocaleString('en-US')}</span>}
                        {approved ? <span className="text-xs text-green-600 whitespace-nowrap">✅ معمّدة</span> : (
                          installmentAmounts.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => { setInstallmentAmounts(prev => prev.filter((_, j) => j !== i)); setInstallmentOrigins(prev => prev.filter((_, j) => j !== i)); }}>حذف</Button>
                        )}
                      </div>
                    );
                  })}
                  <Button type="button" variant="outline" size="sm" disabled={installmentAmounts.length >= 24}
                    onClick={() => { setInstallmentAmounts(prev => [...prev, diff > 0 ? diff : 0]); setInstallmentOrigins(prev => [...prev, null]); }}>+ إضافة دفعة</Button>
                  <p className={`text-xs ${diff < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                    مجموع الدفعات: {entered.toLocaleString('en-US')} — {diff > 0 ? `غير مُدخل: ${diff.toLocaleString('en-US')}` : diff < 0 ? `يتجاوز قيمة المستخلص بـ ${Math.abs(diff).toLocaleString('en-US')}` : 'مطابق لقيمة المستخلص'}
                  </p>
                </div>
              );
            })()}

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="status">الحالة</Label>
              <Select
                value={formData.status}
                onValueChange={(value) => setFormData(prev => ({ ...prev, status: value }))}
                disabled={isProjectManager}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="قيد المراجعة">قيد المراجعة</SelectItem>
                  {!isProjectManager && (
                    <>
                      <SelectItem value="معتمد">معتمد</SelectItem>
                      <SelectItem value="مدفوع">مدفوع</SelectItem>
                      <SelectItem value="مرفوض">مرفوض</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">وصف الأعمال</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              rows={3}
              required
            />
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>المرفق الأول</Label>
              <FileUpload
                onFileUploaded={(fileUrl, fileName) => {
                  setFormData(prev => ({
                    ...prev,
                    attached_file_url: fileUrl,
                    attached_file_name: fileName
                  }));
                }}
                currentFileUrl={formData.attached_file_url}
                currentFileName={formData.attached_file_name}
                onFileRemoved={() => {
                  setFormData(prev => ({
                    ...prev,
                    attached_file_url: '',
                    attached_file_name: ''
                  }));
                }}
              />
            </div>
            <div className="space-y-2">
              <Label>المرفق الثاني (اختياري)</Label>
              <FileUpload
                onFileUploaded={(fileUrl, fileName) => {
                  setFormData(prev => ({
                    ...prev,
                    attached_file_url_2: fileUrl,
                    attached_file_name_2: fileName
                  }));
                }}
                currentFileUrl={formData.attached_file_url_2}
                currentFileName={formData.attached_file_name_2}
                onFileRemoved={() => {
                  setFormData(prev => ({
                    ...prev,
                    attached_file_url_2: '',
                    attached_file_name_2: ''
                  }));
                }}
              />
            </div>
          </div>


          <div className="flex justify-end space-x-2 space-x-reverse pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'جارٍ الحفظ...' : (extract ? 'تحديث' : 'إنشاء')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ExtractForm;