import { installmentTotals } from '@/lib/extractInstallments';
import { printExtract } from '@/lib/extractPrint';
import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PermissionButton } from "@/components/PermissionButton";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  Plus, 
  Search, 
  Edit, 
  Trash2,
  FileText, 
  Calculator,
  TrendingUp,
  DollarSign,
  Download,
  Filter,
  Printer,
  CheckCircle2,
  ShieldCheck,
  Paperclip,
  Users
} from 'lucide-react';
import { useExtracts } from '@/hooks/useExtracts';
import { useAuth } from '@/hooks/useAuth';
import { useUserRole } from '@/hooks/useUserRole';
import { usePermissions } from '@/hooks/usePermissions';
import ExtractForm from '@/components/forms/ExtractForm';
import ExtractAttachmentsForm from '@/components/forms/ExtractAttachmentsForm';
import ExtractPrintView from '@/components/forms/ExtractPrintView';
import { ExtractsProjectSummary } from '@/components/reports/ExtractsProjectSummary';
import ContractorExtractsReport from '@/components/reports/ContractorExtractsReport';

const ExtractsPage = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingExtract, setEditingExtract] = useState<any>(null);
  const [printingExtract, setPrintingExtract] = useState<any>(null);
  const [showPrintView, setShowPrintView] = useState(false);
  const [attachmentsExtract, setAttachmentsExtract] = useState<any>(null);
  const [showAttachments, setShowAttachments] = useState(false);
  const [showContractorReport, setShowContractorReport] = useState(false);
  
  const { user } = useAuth();
  const { checkPermission } = usePermissions();
  const { userRole, isManager, isAdmin, isProjectManager, loading: roleLoading } = useUserRole();
  const canAttach = isAdmin || checkPermission('extracts', 'edit');
  const { extracts, isLoading, deleteExtract, approveExtract, revokeApprovalExtract, approveInstallment } = useExtracts();

  const handleDelete = (id: string) => {
    if (window.confirm('هل أنت متأكد من حذف هذا المستخلص؟')) {
      deleteExtract.mutate(id);
    }
  };

  // تصفية المستخصات بناءً على البحث
  const filteredExtracts = extracts.filter(extract =>
    extract.extract_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
    extract.project_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    extract.contractor_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // حساب الإحصائيات
  const totalExtracts = extracts.length;
  const totalAmount = extracts.reduce((sum, extract) => sum + (extract.amount || 0), 0);
  const totalPaidAmount = extracts.reduce((sum, extract) => sum + (extract.current_amount || 0), 0);
  const approvedExtracts = extracts.filter(extract => extract.status === 'معتمد').length;
  const pendingExtracts = extracts.filter(extract => extract.status === 'قيد المراجعة').length;

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      'قيد المراجعة': { variant: 'secondary', label: 'قيد المراجعة' },
      'معتمد': { variant: 'default', label: 'معتمد' },
      'مرفوض': { variant: 'destructive', label: 'مرفوض' },
      'مدفوع': { variant: 'success', label: 'مدفوع' }
    };
    
    const config = statusConfig[status] || { variant: 'secondary', label: status };
    return <Badge variant={config.variant as any}>{config.label}</Badge>;
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('ar-SA', {
      style: 'currency',
      currency: 'SAR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const handleEdit = (extract: any) => {
    setEditingExtract(extract);
    setShowForm(true);
  };

  const handlePrint = (extract: any) => {
    setPrintingExtract(extract);
    setShowPrintView(true);
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingExtract(null);
  };

  const quickStats = [
    {
      title: 'إجمالي المستخصات',
      value: totalExtracts,
      icon: FileText,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      title: 'المعتمدة',
      value: approvedExtracts,
      icon: TrendingUp,
      color: 'text-green-600',
      bgColor: 'bg-green-50'
    },
    {
      title: 'قيد المراجعة',
      value: pendingExtracts,
      icon: Calculator,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50'
    },
    {
      title: 'إجمالي المبالغ',
      value: formatCurrency(totalAmount),
      icon: DollarSign,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50'
    },
    {
      title: 'المبالغ المدفوعة',
      value: formatCurrency(totalPaidAmount),
      icon: DollarSign,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-50'
    }
  ];

  // إضافة تحقق من حالة المستخدم
  if (!user) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p>يجب تسجيل الدخول لعرض المستخلصات</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>جارٍ تحميل البيانات...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">المستخصات</h1>
          <p className="text-gray-600 mt-2">إدارة ومتابعة مستخصات المقاولين</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowContractorReport(true)}>
            <Users className="w-4 h-4 ml-2" />
            تقارير المقاولين
          </Button>
          <Button onClick={() => setShowForm(true)}>
            <Plus className="w-4 h-4 ml-2" />
            إضافة مستخص
          </Button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {quickStats.map((stat, index) => (
          <Card key={index}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${stat.color}`}>{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Project Summary */}
      <ExtractsProjectSummary extracts={extracts} />

      {/* Search and Filter */}
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex-1 relative">
              <Search className="absolute right-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="البحث في المستخصات..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pr-10"
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline">
                <Filter className="w-4 h-4 ml-2" />
                تصفية
              </Button>
              <Button variant="outline">
                <Download className="w-4 h-4 ml-2" />
                تصدير
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Extracts Table */}
      <Card>
        <CardHeader>
          <CardTitle>قائمة المستخصات</CardTitle>
          <CardDescription>
            عرض جميع المستخصات ({filteredExtracts.length})
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 md:p-6">
          <div className="overflow-x-auto w-full">
            <Table className="min-w-[1200px]">
              <TableHeader>
                <TableRow>
                  <TableHead>رقم المستخص</TableHead>
                  <TableHead>المشروع</TableHead>
                  <TableHead>المقاول</TableHead>
                  <TableHead>وصف الأعمال</TableHead>
                  <TableHead>التاريخ</TableHead>
                  <TableHead>نسبة الإنجاز</TableHead>
                  <TableHead>المبلغ المدفوع سابقاً</TableHead>
                  <TableHead>قيمة المستخلص الحالي</TableHead>
                  <TableHead>إجمالي المبلغ</TableHead>
                  <TableHead>نوع الدفع</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>التعميد</TableHead>
                  <TableHead>الملف المرفق</TableHead>
                  <TableHead>الإجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredExtracts.map((extract) => (
                  <TableRow key={extract.id}>
                    <TableCell className="font-medium">{extract.extract_number}</TableCell>
                    <TableCell>{extract.project_name}</TableCell>
                    <TableCell>{extract.contractor_name}</TableCell>
                    <TableCell className="max-w-[200px] truncate" title={extract.description || '-'}>{extract.description || '-'}</TableCell>
                    <TableCell>{new Date(extract.extract_date).toLocaleDateString('en-GB')}</TableCell>
                    <TableCell>{extract.percentage_completed}%</TableCell>
                    <TableCell className="font-semibold text-gray-600">{formatCurrency(extract.previous_amount || 0)}</TableCell>
                    <TableCell className="font-semibold text-blue-600">{formatCurrency(extract.current_amount || 0)}</TableCell>
                    <TableCell className="font-bold text-green-600">{formatCurrency(extract.amount)}</TableCell>
                    <TableCell>
                      {extract.payment_type === 'دفعات' ? (
                        <div className="flex flex-col gap-1 text-xs">
                          <Badge variant="outline">{(Array.isArray(extract.installments_approvals) ? extract.installments_approvals.length : 0) || extract.installments_count} دفعات</Badge>
                          <span className="text-green-700">إجمالي المدفوع: {formatCurrency(installmentTotals(extract).paid)}</span>
                          <span className="text-orange-600">المستخلص الحالي (لم يُدفع): {formatCurrency(installmentTotals(extract).remaining)}</span>
                        </div>
                      ) : (
                        <Badge variant="secondary">كامل</Badge>
                      )}
                    </TableCell>
                    <TableCell>{getStatusBadge(extract.status)}</TableCell>
                    <TableCell>
                      {extract.payment_type === 'دفعات' && Array.isArray(extract.installments_approvals) && extract.installments_approvals.length > 0 ? (
                        <div className="flex flex-col gap-1 min-w-[180px]">
                          {extract.installments_approvals.map((inst: any) => (
                            <div key={inst.index} className="flex items-center justify-between gap-2 border rounded px-2 py-1 bg-muted/30">
                              <span className="text-xs font-bold">دفعة {inst.index}: {formatCurrency(Number(inst.amount) || 0)}</span>
                              {inst.approved ? (
                                <div className="flex items-center gap-1">
                                  <Button variant="ghost" size="sm" className="h-5 px-1.5 text-[10px] text-blue-600" title="طباعة مستخلص هذه الدفعة"
                                    onClick={() => printExtract(extract, (extract.project_name || '').includes('سهيل') ? 'suhail' : 'tamlik', inst.index)}>
                                    🖨 مستخلص
                                  </Button>
                                  <Badge variant="default" className="bg-green-600 hover:bg-green-700 text-[10px] px-1.5 py-0">
                                    <CheckCircle2 className="w-3 h-3 ml-0.5" />
                                    معتمد
                                  </Badge>
                                  {isAdmin && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-5 px-1.5 text-[10px] text-red-500 hover:text-red-700"
                                      onClick={() => approveInstallment.mutateAsync({ id: extract.id, index: inst.index, approve: false })}
                                    >
                                      إلغاء
                                    </Button>
                                  )}
                                </div>
                              ) : isAdmin ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-5 px-1.5 text-[10px] text-amber-600 border-amber-300 hover:bg-amber-50"
                                  onClick={() => approveInstallment.mutateAsync({ id: extract.id, index: inst.index, approve: true })}
                                >
                                  <ShieldCheck className="w-3 h-3 ml-0.5" />
                                  تعميد
                                </Button>
                              ) : (
                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">بانتظار</Badge>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : extract.approved ? (
                        <div className="flex flex-col items-center gap-1">
                          <Badge variant="default" className="bg-green-600 hover:bg-green-700">
                            <CheckCircle2 className="w-3 h-3 ml-1" />
                            معتمد
                          </Badge>
                          {isAdmin && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-xs text-red-500 hover:text-red-700 h-6 px-2"
                              onClick={() => revokeApprovalExtract.mutateAsync(extract.id)}
                              title="إلغاء التعميد"
                            >
                              إلغاء التعميد
                            </Button>
                          )}
                        </div>
                      ) : isAdmin ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-amber-600 border-amber-300 hover:bg-amber-50"
                          onClick={() => approveExtract.mutateAsync(extract.id)}
                          title="تعميد المستخلص"
                        >
                          <ShieldCheck className="w-4 h-4 ml-1" />
                          تعميد
                        </Button>
                      ) : (
                        <Badge variant="secondary">
                          بانتظار التعميد
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {extract.attached_file_url && (
                          <Button variant="outline" size="sm" asChild title="المرفق الأول">
                            <a href={extract.attached_file_url} target="_blank" rel="noopener noreferrer">
                              <FileText className="w-4 h-4" />
                            </a>
                          </Button>
                        )}
                        {extract.attached_file_url_2 && (
                          <Button variant="outline" size="sm" asChild title="المرفق الثاني">
                            <a href={extract.attached_file_url_2} target="_blank" rel="noopener noreferrer">
                              <FileText className="w-4 h-4" />
                            </a>
                          </Button>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handlePrint(extract)}
                          title="طباعة المستخلص"
                        >
                          <Printer className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(extract)}
                          title="تعديل المستخلص"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        {canAttach && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => { setAttachmentsExtract(extract); setShowAttachments(true); }}
                            title="إضافة / تحديث المرفقات"
                          >
                            <Paperclip className="w-4 h-4" />
                          </Button>
                        )}
                        {(isAdmin || isManager) && (
                          <PermissionButton
                            pageName="extracts"
                            requirePermission="delete"
                            variant="outline"
                            size="sm"
                            onClick={() => handleDelete(extract.id)}
                            title="حذف المستخلص"
                            className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                          >
                            <Trash2 className="w-4 h-4" />
                          </PermissionButton>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          
          {filteredExtracts.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              {searchTerm ? 'لا توجد نتائج للبحث' : 'لا توجد مستخصات مسجلة'}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Form Dialog */}
      <ExtractForm
        open={showForm}
        onOpenChange={setShowForm}
        extract={editingExtract}
        onSuccess={handleFormSuccess}
        isProjectManager={isProjectManager}
      />

      {/* Print View Dialog */}
      <ExtractPrintView
        open={showPrintView}
        onOpenChange={setShowPrintView}
        extract={printingExtract}
      />

      {/* Attachments Dialog */}
      <ExtractAttachmentsForm
        open={showAttachments}
        onOpenChange={setShowAttachments}
        extract={attachmentsExtract}
      />

      {/* Contractor Report Dialog */}
      <ContractorExtractsReport
        open={showContractorReport}
        onOpenChange={setShowContractorReport}
        extracts={extracts}
      />
    </div>
  );
};

export default ExtractsPage;