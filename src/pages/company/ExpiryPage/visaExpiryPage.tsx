import { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Calendar, // Changed from ShieldCheck to Calendar for Visa context
  Upload,
  FileText,
  X,
  AlertCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  createGridColumnHelper,
  DataGrid,
  DataGridMessage
} from '@/components/shared/data-grid';
import { Badge } from '@/components/ui/badge';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import axiosInstance from '@/lib/axios';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { useSelector } from 'react-redux';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import moment from '@/lib/moment-setup';
import { useScheduleStatus } from '@/context/scheduleStatusContext';

// --- Interfaces ---

interface ComplianceRow {
  _id: string; // User ID
  visaRecordId?: string; // Document ID (optional if missing)
  email: string;
  firstName: string;
  lastName: string;
  visaExpiry: string | null;
  visaStartDate: string | null;
  // Status calculated on-the-fly
  status?: 'missing' | 'expired' | 'expiring-soon' | 'active';
}

interface TableMeta {
  formatDate: (dateString: string | null) => string;
  getStatusBadge: any;
  getComplianceStatus: (
    dateString: string | null
  ) => 'missing' | 'expired' | 'expiring-soon' | 'active';
  handleUpdateClick: any;
}

const columnHelper = createGridColumnHelper<ComplianceRow, TableMeta>();

const columns = columnHelper.columns([
  columnHelper.accessor((emp) => `${emp.firstName ?? ''} ${emp.lastName ?? ''}`.trim(), {
    id: 'employee',
    header: 'Employee',
    cell: ({ row: { original: emp } }) => (
      <>
        <p className="font-medium text-gray-900">
          {emp.firstName} {emp.lastName}
        </p>
        <p className="text-sm text-gray-500">{emp.email}</p>
      </>
    )
  }),
  columnHelper.accessor((emp) => emp.visaStartDate, {
    id: 'startDate',
    header: 'Start Date',
    cell: ({ row: { original: emp }, table }) => {
      const { formatDate } = table.options.meta!;

      return formatDate(emp.visaStartDate);
    },
    meta: { cellClassName: 'font-medium text-gray-600' }
  }),
  columnHelper.accessor((emp) => emp.visaExpiry, {
    id: 'expiryDate',
    header: 'Expiry Date',
    cell: ({ row: { original: emp }, table }) => {
      const { formatDate } = table.options.meta!;

      return formatDate(emp.visaExpiry);
    },
    meta: { cellClassName: 'font-medium' }
  }),
  columnHelper.accessor((emp) => emp.visaExpiry, {
    id: 'status',
    header: 'Status',
    cell: ({ row: { original: emp }, table }) => {
      const { getStatusBadge, getComplianceStatus } = table.options.meta!;
      const status = getComplianceStatus(emp.visaExpiry);
      return getStatusBadge(status);
    }
  }),
  columnHelper.display({
    id: 'action',
    header: 'Action',
    cell: ({ row: { original: emp }, table }) => {
      const { handleUpdateClick, getComplianceStatus } = table.options.meta!;
      const status = getComplianceStatus(emp.visaExpiry);
      return (
        <Button
          size="sm"
          onClick={(e) => handleUpdateClick(e, emp, status)}
          className="bg-theme hover:bg-theme/90 text-white"
        >
          Update
        </Button>
      );
    },
    meta: { headerClassName: 'text-right', cellClassName: 'text-right' }
  })
]);

const VisaExpiryPage = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { user } = useSelector((state: any) => state.auth);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {id} = useParams()
  const { refetchStatus } = useScheduleStatus();
  
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<ComplianceRow[]>([]);

  // Schedule Settings - Default to 0
  const [visaCheckInterval, setVisaCheckInterval] = useState<number>(0);

  // Modal & Form State
  const [selectedEmployee, setSelectedEmployee] =
    useState<ComplianceRow | null>(null);
  
  const [newStartDate, setNewStartDate] = useState<Date | null>(null);
  const [newExpiryDate, setNewExpiryDate] = useState<Date | null>(null);

  // File Upload State
  const [uploadedFileUrl, setUploadedFileUrl] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // --- 1. Fetch Schedule Settings ---
  const fetchScheduleSettings = async () => {
    if (!id) return;
    try {
      const res = await axiosInstance.get(
        `/schedule-check?companyId=${id}`
      );
      const result = res.data?.data?.result;
      if (result && result.length > 0) {
        // Use visaCheckDate from settings
        setVisaCheckInterval(result[0].visaCheckDate || 0);
      }
    } catch (err) {
      console.error('Error fetching schedule settings:', err);
    }
  };

  // --- 2. Helper: Calculate Status ---
 const getComplianceStatus = (dateString: string | null) => {
  if (!dateString) return 'missing';

  const now = moment().startOf('day');
  const expiry = moment(dateString).startOf('day');
  const daysUntilExpiry = expiry.diff(now, 'days');

  if (daysUntilExpiry < 0) {
    return 'expired';
  } else if (visaCheckInterval > 0 && daysUntilExpiry <= visaCheckInterval) {
    return 'expiring-soon';
  } else {
    return 'active';
  }
};

  // --- 3. Fetch Employees ---
  const fetchEmployees = async () => {
    const companyId =  id|| user?.company ;
    if (!companyId) return;

    setLoading(true);
    try {
      // Endpoint adapted for Visa: /schedule-status/{companyId}/visa
      const response = await axiosInstance.get(
        `/schedule-status/${companyId}/visa`
      );

      const rawData = response.data.data;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mappedData: ComplianceRow[] = rawData.map((item: any) => {
        const userObj = item.employeeId || item;

        return {
          _id: userObj._id,
          visaRecordId: item._id !== userObj._id ? item._id : undefined,
          firstName: userObj.firstName || 'Unknown',
          lastName: userObj.lastName || '',
          email: userObj.email || '',
          visaExpiry: item.expiryDate || null, 
          visaStartDate: item.startDate || null,
        };
      });

      setEmployees(mappedData);
    } catch (error) {
      console.error('Failed to fetch Visa list:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScheduleSettings();
    fetchEmployees();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // --- 4. Helpers ---
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'missing':
        return (
          <Badge className="bg-red-600 text-white hover:bg-red-700">
            Missing
          </Badge>
        );
      case 'expired':
        return (
          <Badge className="bg-red-500 text-white hover:bg-red-600">
            Expired
          </Badge>
        );
      case 'expiring-soon':
        return (
          <Badge className="bg-yellow-500 text-white hover:bg-yellow-600">
            Expiring Soon
          </Badge>
        );
      case 'active':
        return <Badge className="bg-green-500 text-white">Active</Badge>;
      default:
        return <Badge className="bg-gray-500 text-white">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return moment(dateString).format('DD/MM/YYYY');
  };

  // --- 5. Handlers ---

  const handleUpdateClick = (
    e: React.MouseEvent,
    employee: ComplianceRow,
    currentStatus: string
  ) => {
    e.stopPropagation();

    // If missing, redirect to profile (activates Visa tab logic)
    if (!employee.visaRecordId || currentStatus === 'missing') {
      navigate(`/company/${id}/employee/${employee._id}`, {
        state: { activeTab: 'visa' }
      });
      return;
    }

    // Otherwise open modal
    setSelectedEmployee(employee);
    
    // Pre-fill existing dates
    setNewStartDate(
      employee.visaStartDate ? new Date(employee.visaStartDate) : null
    );
    setNewExpiryDate(
      employee.visaExpiry ? new Date(employee.visaExpiry) : null
    );

    // Reset file state
    setUploadedFileUrl(null);
    setSelectedFileName(null);
    setUploadError(null);
  };

  const handleEmployeeClick = (employeeId: string) => {
    navigate(`/company/${id}/employee/${employeeId}`, {
      state: { activeTab: 'visa' }
    });
  };

  // --- File Upload Logic ---
  const handleFileSelect = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file || !id) return;

    const validTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!validTypes.includes(file.type)) {
      setUploadError('Only PDF, JPEG, or PNG files are allowed.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setUploadError('File must be less than 20MB.');
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    setSelectedFileName(file.name);

    const formData = new FormData();
    formData.append('entityId', user._id);
    formData.append('file_type', 'document');
    formData.append('file', file);

    try {
      const res = await axiosInstance.post('/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setUploadedFileUrl(res.data?.data?.fileUrl);
    } catch (err) {
      setUploadError('Failed to upload document.');
      setUploadedFileUrl(null);
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveFile = () => {
    setUploadedFileUrl(null);
    setSelectedFileName(null);
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // --- Submit Update ---
  const handleSubmitUpdate = async () => {
    if (
      !selectedEmployee ||
      !newExpiryDate ||
      !newStartDate ||
      !uploadedFileUrl
    )
      return;

    setIsSubmitting(true);
    try {
      const url = `/visa/${selectedEmployee.visaRecordId}`;

      const payload = {
        updatedBy: user._id,
        title: 'Visa Renewed/Updated',
        document: uploadedFileUrl,
        startDate: moment(newStartDate).toISOString(),
        expiryDate: moment(newExpiryDate).toISOString(),
        employeeId: selectedEmployee._id,
        // date: new Date().toISOString() // Optional based on backend requirement for logs
      };

      await axiosInstance.patch(url, payload);
      refetchStatus();
      toast({
        title: 'Success',
        description: 'Visa details updated successfully',
        className: 'bg-theme text-white'
      });

      setSelectedEmployee(null);
      await fetchEmployees();
    } catch (err: any) {
      console.error(err);
      toast({
        title: 'Error',
        description: err.response?.data?.message || 'Failed to update Visa',
        variant: 'destructive'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="">
      <div className="space-y-3">
        {/* Header */}
        <div className="space-y-3 rounded-xl bg-white p-4 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="rounded-lg bg-blue-100 p-2">
                <Calendar className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Visa Status
                </h1>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(-1)}
              className="bg-theme hover:bg-theme/90 flex items-center space-x-2 border-none text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Button>
          </div>

          {/* Data Table */}
          {loading ? (
            <div className="flex justify-center py-12">
              <BlinkingDots size="large" color="bg-theme" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <DataGrid
                columns={columns}
                data={employees}
                meta={{
                  formatDate,
                  getStatusBadge,
                  getComplianceStatus,
                  handleUpdateClick
                }}
                getRowId={(emp) => emp._id}
                rowClassName="cursor-pointer transition-colors hover:bg-gray-50"
                rowProps={(emp) => ({ onClick: () => handleEmployeeClick(emp._id) })}
                headerRowClassName="bg-gray-50"
                placeholder={
                  employees.length === 0 ? (
                    <DataGridMessage className="py-8 text-center text-gray-500">
                      No non-compliant employees found.
                    </DataGridMessage>
                  ) : null
                }
              />
            </div>
          )}
        </div>
      </div>

      {/* Update Dialog */}
     <Dialog
        open={!!selectedEmployee}
        onOpenChange={() => setSelectedEmployee(null)}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              Renew Visa for{' '}
              <span className="text-theme">
                {selectedEmployee?.firstName} {selectedEmployee?.lastName}
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Context Alert */}
            {selectedEmployee?.visaExpiry && (
              <div className="flex items-start gap-2 rounded-md bg-blue-50 p-3 text-sm text-blue-700">
                <AlertCircle className="mt-0.5 h-4 w-4" />
                <p>
                  Current Visa expires on{' '}
                  <span className="font-semibold">
                    {moment(selectedEmployee.visaExpiry).format('DD MMM YYYY')}
                  </span>
                  .
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              {/* Start Date Picker */}
              <div className="flex flex-col space-y-2">
                <Label className="text-sm font-medium text-gray-700">
                  Visa Start Date <span className="text-red-500">*</span>
                </Label>
                <DatePicker
                  selected={newStartDate}
                  onChange={(date) => setNewStartDate(date)}
                  dateFormat="dd-MM-yyyy"
                  placeholderText="Select start date"
                  wrapperClassName="w-full"
                  showYearDropdown
                  showMonthDropdown
                  dropdownMode="select"
                  // Suggestion: New start date usually after previous expiry
                  // minDate={
                  //   selectedEmployee?.visaExpiry
                  //     ? new Date(selectedEmployee.visaExpiry)
                  //     : undefined
                  // }
                 
                  className="focus:ring-theme w-full rounded-md border border-gray-300 p-2.5 outline-none focus:border-transparent focus:ring-2"
                  preventOpenOnFocus
                />
                {/* Helper Text */}
                {selectedEmployee?.visaExpiry && (
                  <p className="text-xs text-gray-500">
                    Must be on or after{' '}
                    {moment(selectedEmployee.visaExpiry).format('DD MMM YYYY')}
                  </p>
                )}
              </div>

              {/* Expiry Date Picker */}
              <div className="flex flex-col space-y-2">
                <Label className="text-sm font-medium text-gray-700">
                  New Expiry Date <span className="text-red-500">*</span>
                </Label>
                <DatePicker
                  selected={newExpiryDate}
                  onChange={(date) => setNewExpiryDate(date)}
                  dateFormat="dd-MM-yyyy"
                  placeholderText="Select new expiry date"
                  wrapperClassName="w-full"
                  showYearDropdown
                  showMonthDropdown
                  dropdownMode="select"
                  // Expiry must be after start date
                  // minDate={newStartDate || undefined}
                  className="focus:ring-theme w-full rounded-md border border-gray-300 p-2.5 outline-none focus:border-transparent focus:ring-2"
                  preventOpenOnFocus
                />
              </div>
            </div>

            {/* Document Upload Area */}
            <div className="space-y-2 pt-2">
              <Label className="text-sm font-medium text-gray-700">
                Supporting Document <span className="text-red-500">*</span>
              </Label>
              <div
                className={cn(
                  'relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 transition-colors',
                  uploadedFileUrl
                    ? 'border-green-500 bg-green-50'
                    : isUploading
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-300 bg-gray-50 hover:bg-gray-100'
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf,image/*"
                  onChange={handleFileSelect}
                  className="absolute inset-0 cursor-pointer opacity-0"
                  disabled={isUploading}
                />

                {isUploading ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"></div>
                    <p className="text-xs text-blue-600">Uploading...</p>
                  </div>
                ) : uploadedFileUrl ? (
                  <div className="flex w-full items-center justify-between">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText className="h-5 w-5 flex-shrink-0 text-green-600" />
                      <div className="overflow-hidden">
                        <p className="text-sm font-medium text-green-700">
                          File attached
                        </p>
                        <p className="max-w-[150px] truncate text-xs text-gray-500">
                          {selectedFileName}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveFile();
                      }}
                      className="h-8 w-8 hover:bg-red-50 hover:text-red-600"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-center">
                    <Upload className="h-6 w-6 text-gray-400" />
                    <span className="text-sm font-medium text-gray-600">
                      Upload Copy
                    </span>
                    <span className="text-xs text-gray-400">
                      PDF/Image (Max 20MB)
                    </span>
                  </div>
                )}
              </div>
              {uploadError && (
                <p className="text-xs text-red-500">{uploadError}</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSelectedEmployee(null)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitUpdate}
              disabled={
                isSubmitting ||
                !newExpiryDate ||
                !newStartDate ||
                !uploadedFileUrl
              }
              className="bg-theme hover:bg-theme/90 text-white"
            >
              {isSubmitting ? 'Updating...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VisaExpiryPage;