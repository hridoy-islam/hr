import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select as ShadcnSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger
} from '@/components/ui/sheet';
import { Calendar, CalendarDays, Users, CheckCircle, Upload, FileText, Trash2 } from 'lucide-react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import ReactSelect from 'react-select';
import { z } from 'zod';
import axiosInstance from '@/lib/axios';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import moment from '@/lib/moment-setup';
import { useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { cn } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────

interface HolidayAPI {
  userId: string;
  startDate: Date;
  endDate: Date;
  reason: string;
  status?: 'pending' | 'approved' | 'rejected';
  holidayType?: string;
  title: string;
  holidayYear: string;
  totalDays?: number;
  totalHours?: number;
  documents?: string[];
  createdAt?: Date;
  updatedAt?: Date;
}

interface LeaveDayUI {
  leaveDate: Date;
  leaveType: string;
  duration: number | string; // Allows empty strings while typing safely
}

// ─── Zod Schema ───────────────────────────────────────────────────────────────

const holidayRequestSchema = z
  .object({
    holidayYear: z
      .string({ required_error: 'Holiday year is required' })
      .min(1, 'Holiday year is required'),
    reason: z.string({ required_error: 'Reason is required' }).optional(),
    holidayType: z
      .string({ required_error: 'Holiday type is required' })
      .min(1, 'Holiday type is required'),
    startDate: z.date({
      required_error: 'Please select a date range',
      invalid_type_error: 'Please select a date range'
    }),
    endDate: z.date({
      required_error: 'Please select a date range',
      invalid_type_error: 'Please select a date range'
    }),
    totalDays: z
      .number({
        required_error: 'Total days is required',
        invalid_type_error: 'Total days must be a number'
      })
      .min(0, 'Total days must be at least 0'),
    totalHours: z
      .number({
        required_error: 'Total hours is required',
        invalid_type_error: 'Total hours must be a number'
      })
      .min(0, 'Total hours must be at least 0')
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'End date must be on or after start date',
    path: ['startDate']
  })
  .refine((data) => data.holidayType !== 'holiday' || data.totalDays >= 0.5, {
    message: 'Total days must be at least 0.5 for holidays',
    path: ['totalDays']
  })
  .refine((data) => data.holidayType !== 'holiday' || data.totalHours >= 1, {
    message: 'Total hours must be at least 1 for holidays',
    path: ['totalHours']
  });

type HolidayFormErrors = Partial<
  Record<keyof z.infer<typeof holidayRequestSchema> | 'dateRange' | 'uploadedFiles', string>
>;

// ─── Constants ────────────────────────────────────────────────────────────────

const leaveTypeOptions = [
  { value: 'holiday', label: 'Holiday' },
  { value: 'absence', label: 'Absence' },
  { value: 'sick', label: 'Sick Leave' },
  { value: 'family', label: 'Family Leave' }
];

// ─── Component ────────────────────────────────────────────────────────────────

const HolidayPage: React.FC = () => {
  const getCurrentHolidayYear = () => {
    const year = moment().year();
    return `${year}-${year + 1}`;
  };

  // ── State ──
  const [selectedYear, setSelectedYear] = useState(getCurrentHolidayYear());
  const [selectedType, setSelectedType] = useState('');
  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = useState<Date | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  
  const [calculatedDays, setCalculatedDays] = useState<number | string>('');
  const [calculatedHours, setCalculatedHours] = useState<number | string>('');
  
  // State for Individual Day Durations 
  const [leaveDays, setLeaveDays] = useState<LeaveDayUI[]>([]);

  // File Upload State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; url: string }[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [formErrors, setFormErrors] = useState<HolidayFormErrors>({});

  // Loading States
  const [isInitialLoad, setIsInitialLoad] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const { toast } = useToast();
  const { id: companyId, eid } = useParams();
  const user = useSelector((state: any) => state.auth?.user) || null;
  const [holidays, setHolidays] = useState<any[]>([]);

  // Aligning state exactly with DB schema and adding hoursPerDay
  const [leaveAllowance, setLeaveAllowance] = useState({
    holidayAllowance: 0,
    holidayEntitlement: 0,
    carryForward: 0,
    holidayAccured: 0,
    usedHours: 0,
    bookedHours: 0,
    requestedHours: 0,
    remainingHours: 0,
    unpaidLeaveTaken: 0,
    unpaidBookedHours: 0,
    unpaidLeaveRequest: 0,
    hoursPerDay: 8 // default fallback
  });

  // ── Data Fetching ──
  const fetchHolidayAllowance = async () => {
    try {
      const response = await axiosInstance.get(
        `/hr/holidays?userId=${eid}&year=${selectedYear}&limit=all`
      );

      const responseData =
        response.data?.data?.result || response.data?.data || response.data;

      let holidayRecord = null;
      if (Array.isArray(responseData)) {
        holidayRecord = responseData.find(
          (item: any) => item.year === selectedYear
        );
      } else if (responseData?.year === selectedYear) {
        holidayRecord = responseData;
      }

      if (holidayRecord) {
        setLeaveAllowance({
          carryForward: holidayRecord.carryForward || 0,
          holidayEntitlement: holidayRecord.holidayEntitlement || 0,
          holidayAllowance: holidayRecord.holidayAllowance || 0,
          holidayAccured: holidayRecord.holidayAccured || 0,
          usedHours: holidayRecord.usedHours || 0,
          bookedHours: holidayRecord.bookedHours || 0,
          requestedHours: holidayRecord.requestedHours || 0,
          remainingHours: holidayRecord.remainingHours || 0,
          unpaidLeaveTaken: holidayRecord.unpaidLeaveTaken || 0,
          unpaidBookedHours: holidayRecord.unpaidBookedHours || 0,
          unpaidLeaveRequest: holidayRecord.unpaidLeaveRequest || 0,
          hoursPerDay: holidayRecord.hoursPerDay || 8
        });
      } else {
        setLeaveAllowance({
          carryForward: 0,
          holidayEntitlement: 0,
          holidayAllowance: 0,
          holidayAccured: 0,
          usedHours: 0,
          bookedHours: 0,
          requestedHours: 0,
          remainingHours: 0,
          unpaidLeaveTaken: 0,
          unpaidBookedHours: 0,
          unpaidLeaveRequest: 0,
          hoursPerDay: 8
        });
      }
    } catch (err: any) {
      console.error('Error fetching holiday allowance:', err);
    }
  };

  const fetchLeaveRequests = async () => {
    try {
      setError(null);
      const response = await axiosInstance.get(
        `/hr/leave?userId=${eid}&holidayYear=${selectedYear}&limit=all`
      );
      let data =
        response.data.data?.result || response.data.data || response.data || [];

      const filteredData = data.filter(
        (item: any) => item.holidayYear === selectedYear
      );
      const mappedHolidays = filteredData.map((item: any, idx: number) => ({
        id: idx + 1,
        status: mapStatus(item.status),
        startDate: item.startDate,
        endDate: item.endDate,
        title: item.title,
        reason: item.reason,
        holidayType: item.holidayType,
        hours: formatHours(item.totalHours || 0),
        holidayYear: item.holidayYear
      }));

      // Pending first, then Approved, then Rejected
      const statusOrder: Record<string, number> = {
        Pending: 0,
        Approved: 1,
        Rejected: 2
      };
      mappedHolidays.sort(
        (a: any, b: any) =>
          (statusOrder[a.status] ?? 0) - (statusOrder[b.status] ?? 0)
      );

      setHolidays(mappedHolidays);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load leave requests');
      console.error('Error fetching leave requests:', err);
    }
  };

  useEffect(() => {
    if (!eid) return;

    const fetchAllData = async () => {
      setError(null);
      try {
        await Promise.all([fetchHolidayAllowance(), fetchLeaveRequests()]);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Failed to load data');
      } finally {
        setIsInitialLoad(false);
      }
    };

    fetchAllData();
  }, [eid, selectedYear]);

  // ── File Upload Logic for Sick Leave ──
  const getFileNameFromUrl = (url: string) => {
    if (!url) return 'Document';
    try {
      const decoded = decodeURIComponent(url);
      const parts = decoded.split('/');
      const filenameWithPrefix = parts[parts.length - 1];
      const match = filenameWithPrefix.match(/^\d+-(.+)$/);
      return match ? match[1] : filenameWithPrefix;
    } catch (e) {
      return 'Document';
    }
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    for (const file of files) {
      if (file.size > 20 * 1024 * 1024) {
        setUploadError(`File too large: ${file.name}. Must be less than 20MB.`);
        return;
      }
    }

    setIsUploading(true);
    setUploadError(null);
    setFormErrors((prev) => ({ ...prev, uploadedFiles: undefined }));

    try {
      const uploadPromises = files.map(async (file) => {
        const formData = new FormData();
        formData.append('entityId', eid || '');
        formData.append('file_type', 'document');
        formData.append('file', file);

        const res = await axiosInstance.post('/documents', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        return { name: file.name, url: res.data?.data?.fileUrl };
      });

      const uploadedResults = await Promise.all(uploadPromises);
      setUploadedFiles((prev) => [...prev, ...uploadedResults]);
    } catch (err) {
      setUploadError('Failed to upload one or more documents.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = (indexToRemove: number) => {
    setUploadedFiles((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  const UploadSection = () => (
    <div className="space-y-2 mb-6">
      <Label className="text-sm font-semibold text-gray-700">
        Attachments 
      </Label>
      <div
        className={cn(
          'relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 sm:p-8 transition-all',
          isUploading
            ? 'border-theme bg-theme/5'
            : formErrors.uploadedFiles
              ? 'border-red-500 bg-red-50 hover:bg-red-100/50'
              : 'border-gray-300 bg-gray-50 hover:border-gray-400 hover:bg-gray-100/80'
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileSelect}
          className="absolute inset-0 z-10 cursor-pointer opacity-0"
          disabled={isUploading}
        />
        {isUploading ? (
          <div className="flex flex-col items-center gap-3">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-theme border-t-transparent"></div>
            <p className="text-sm font-medium text-theme">Uploading files...</p>
          </div>
        ) : (
          <div className="pointer-events-none flex flex-col items-center gap-2 text-center h-12">
            <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full ">
              <Upload
                className={cn(
                  'h-5 w-5',
                  formErrors.uploadedFiles ? 'text-red-500' : 'text-gray-500'
                )}
              />
            </div>
            <span
              className={cn(
                'text-sm font-semibold',
                formErrors.uploadedFiles ? 'text-red-600' : 'text-gray-700'
              )}
            >
              Click or drag to upload
            </span>
            <span className="text-xs text-gray-500">(Max 20MB)</span>
          </div>
        )}
      </div>

      {formErrors.uploadedFiles && !isUploading && (
        <p className="text-xs font-medium text-red-500">{formErrors.uploadedFiles}</p>
      )}

      {uploadError && (
        <p className="mt-2 flex items-center gap-1 text-sm font-medium text-red-500">
          <span className="h-1 w-1 rounded-full bg-red-500"></span> {uploadError}
        </p>
      )}

      {uploadedFiles.length > 0 && (
        <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50/50 p-2">
          <ul className="max-h-[140px] space-y-2 overflow-y-auto pr-1">
            {uploadedFiles.map((file, index) => (
              <li
                key={index}
                className="flex items-center justify-between rounded-md border border-gray-200 bg-white px-3 py-2 text-sm shadow-sm"
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <FileText className="h-4 w-4 flex-shrink-0 text-theme" />
                  <span className="truncate font-medium text-gray-700" title={file.name}>
                    {getFileNameFromUrl(file.url)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveFile(index)}
                  className="ml-3 text-gray-400 transition-colors hover:text-red-500"
                >
                  &times;
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );

  // ── Dynamic Date Picker & Type Auto-Calculator ──
  const calculateLeaveData = (start: Date | undefined, end: Date | undefined, type: string) => {
    if (start && end) {
      const isHoliday = type === 'holiday';
      const daysArr: LeaveDayUI[] = [];
      let current = new Date(start);
      let totalHrs = 0;
      let totalDaysCount = 0;

      while (current <= end) {
        const defaultDuration = isHoliday ? leaveAllowance.hoursPerDay : 0;
        daysArr.push({
          leaveDate: new Date(current),
          leaveType: isHoliday ? 'paid' : 'unpaid',
          duration: defaultDuration
        });
        if (isHoliday) totalHrs += defaultDuration;
        totalDaysCount++;
        current.setDate(current.getDate() + 1);
      }

      setLeaveDays(daysArr);

      // Days is always a whole number: the count of leave days
      setCalculatedDays(String(totalDaysCount));
      setCalculatedHours(isHoliday ? String(totalHrs) : '0');
    } else {
      setLeaveDays([]);
      setCalculatedDays('');
      setCalculatedHours('');
    }
  };

  // ── Handler for Modifying Specific Day Duration ──
  const handleDayDurationChange = (index: number, newDuration: string) => {
    let sanitized = newDuration;
    if (sanitized.includes('.')) {
      const [whole, decimal] = sanitized.split('.');
      if (decimal.length > 2) sanitized = `${whole}.${decimal.slice(0, 2)}`;
    }

    const updatedDays = [...leaveDays];
    updatedDays[index].duration = sanitized;

    const numericDuration = parseFloat(sanitized);
    const safeDuration = isNaN(numericDuration) ? 0 : Math.max(0, numericDuration);

    updatedDays[index].leaveType = safeDuration === 0 ? 'dayoff' : 'paid';

    setLeaveDays(updatedDays);

    const totalHrs = updatedDays.reduce((acc, curr) => {
      const d = parseFloat(String(curr.duration));
      return acc + (isNaN(d) ? 0 : d);
    }, 0);

    setCalculatedHours(String(totalHrs));
    setCalculatedDays(String(updatedDays.length));
    setFormErrors((prev) => ({ ...prev, totalHours: undefined }));
  };

  // Drop one day from the request; dates, days and hours follow the days left
  const handleRemoveLeaveDay = (index: number) => {
    if (leaveDays.length <= 1) return;
    const updatedDays = leaveDays.filter((_, i) => i !== index);
    setLeaveDays(updatedDays);

    const times = updatedDays.map((d) => new Date(d.leaveDate).getTime());
    setStartDate(new Date(Math.min(...times)));
    setEndDate(new Date(Math.max(...times)));

    if (selectedType === 'holiday') {
      const totalHrs = updatedDays.reduce((acc, curr) => {
        const d = parseFloat(String(curr.duration));
        return acc + (isNaN(d) ? 0 : d);
      }, 0);
      setCalculatedHours(String(totalHrs));
    }
    setCalculatedDays(String(updatedDays.length));
    clearError('totalDays');
    clearError('totalHours');
  };

  // ── Handlers for Manual Totals Override (Days & Hours) ──
  const handleDaysChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Whole days only: keep the part before any decimal point
    const value = e.target.value.split(/[.,]/)[0].replace(/[^0-9]/g, '');

    setCalculatedDays(value);
    clearError('totalDays');

    const parsedDays = parseFloat(value);

    if (isNaN(parsedDays) || parsedDays < 0) {
      if (selectedType === 'holiday') setCalculatedHours('');
      return;
    }

    if (startDate) {
      const addedDays = Math.max(0, Math.ceil(parsedDays) - 1);
      const newEndDate = new Date(startDate);
      newEndDate.setDate(newEndDate.getDate() + addedDays);
      setEndDate(newEndDate);

      if (selectedType === 'holiday') {
        const newHours = parsedDays * leaveAllowance.hoursPerDay;
        setCalculatedHours(String(newHours));

        const daysArr: LeaveDayUI[] = [];
        let current = new Date(startDate);
        const numDays = addedDays + 1;
        const hrsPerDay = newHours / numDays;

        while (current <= newEndDate) {
          daysArr.push({
            leaveDate: new Date(current),
            leaveType: hrsPerDay === 0 ? 'dayoff' : 'paid',
            duration: parseFloat(hrsPerDay.toFixed(2))
          });
          current.setDate(current.getDate() + 1);
        }
        setLeaveDays(daysArr);
      } else {
        setCalculatedHours('0');
        const daysArr: LeaveDayUI[] = [];
        let current = new Date(startDate);
        while (current <= newEndDate) {
          daysArr.push({
            leaveDate: new Date(current),
            leaveType: 'unpaid',
            duration: 0
          });
          current.setDate(current.getDate() + 1);
        }
        setLeaveDays(daysArr);
      }
    }
  };

  const handleHoursChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value;

    if (value.includes('.')) {
      const [whole, decimal] = value.split('.');
      if (decimal.length > 2) value = `${whole}.${decimal.slice(0, 2)}`;
    }

    setCalculatedHours(value);
    clearError('totalHours');

    const parsedHours = parseFloat(value);

    if (isNaN(parsedHours) || parsedHours < 0) {
      if (leaveDays.length > 0) {
        setLeaveDays(leaveDays.map((day) => ({ ...day, duration: '', leaveType: 'dayoff' })));
      }
      return;
    }

    if (leaveDays.length > 0) {
      setCalculatedDays(String(leaveDays.length));
      const hrsPerDay = parsedHours / leaveDays.length;
      setLeaveDays(leaveDays.map((day) => ({
        ...day,
        duration: parseFloat(hrsPerDay.toFixed(2)),
        leaveType: hrsPerDay === 0 ? 'dayoff' : 'paid'
      })));
    }
  };

  const clearError = (field: keyof HolidayFormErrors) => {
    setFormErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  // ── Helpers ──
  const mapStatus = (status: string): string => {
    switch (status?.toLowerCase()) {
      case 'approved':
        return 'Approved';
      case 'pending':
        return 'Pending';
      case 'rejected':
        return 'Rejected';
      default:
        return 'Pending';
    }
  };

  const formatHours = (hours: number): string => {
    if (!hours) return '0 h';
    return `${hours.toFixed(1)} h`;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Approved':
        return (
          <Badge variant="default" className="bg-green-100 text-green-800">
            Approved
          </Badge>
        );
      case 'Pending':
        return (
          <Badge variant="default" className="bg-yellow-100 text-yellow-800">
            Pending
          </Badge>
        );
      case 'Rejected':
        return (
          <Badge variant="destructive" className="bg-red-100 text-red-800">
            Rejected
          </Badge>
        );
      default:
        return <Badge variant="destructive">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const generateHolidayYears = (backward = 20, forward = 50) => {
    const currentYear = moment().year();
    const years: string[] = [];
    for (let i = backward; i > 0; i--) {
      const start = currentYear - i;
      years.push(`${start}-${start + 1}`);
    }
    years.push(`${currentYear}-${currentYear + 1}`);
    for (let i = 1; i <= forward; i++) {
      const start = currentYear + i;
      years.push(`${start}-${start + 1}`);
    }
    return years;
  };

  const holidayYears = useMemo(() => generateHolidayYears(20, 50), []);

  // Total Allowance = A + C | Eligible Position = A + C − D − E − F
  // Balance Remaining = A + B − D − E − F (the label still shows the C)
  const totalAllowance =
    leaveAllowance.carryForward + leaveAllowance.holidayAccured;
  const usedAndPending =
    leaveAllowance.usedHours +
    leaveAllowance.bookedHours +
    leaveAllowance.requestedHours;
  const eligiblePosition = totalAllowance - usedAndPending;
  const balanceRemaining =
    leaveAllowance.carryForward +
    leaveAllowance.holidayEntitlement -
    usedAndPending;

  const allowanceStatsList: {
    label: string;
    code?: string;
    formula?: string;
    value: number;
    color: string;
    isBold?: boolean;
  }[] = useMemo(
    () => [
      {
        label: 'Carry Forward From Last Year',
        code: 'A',
        value: leaveAllowance.carryForward,
        color: 'text-gray-800'
      },
      {
        label: 'Present Year Holiday Entitlement',
        code: 'B',
        value: leaveAllowance.holidayEntitlement,
        color: 'text-gray-800'
      },
      {
        label: 'Holiday Accrued',
        code: 'C',
        value: leaveAllowance.holidayAccured,
        color: 'text-gray-800'
      },
      {
        label: 'Taken',
        code: 'D',
        value: leaveAllowance.usedHours,
        color: 'text-green-600'
      },
      {
        label: 'Booked',
        code: 'E',
        value: leaveAllowance.bookedHours,
        color: 'text-orange-600'
      },
      {
        label: 'Requested',
        code: 'F',
        value: leaveAllowance.requestedHours,
        color: 'text-yellow-600'
      },
      {
        label: 'Balance Remaining',
        code: 'BR',
        formula: 'A + B − D − E − F',
        value: balanceRemaining,
        color: 'text-red-600',
        isBold: true
      },
      {
        label: 'Unpaid Leave Taken',
        value: leaveAllowance.unpaidLeaveTaken,
        color: 'text-cyan-600'
      },
      {
        label: 'Unpaid Booked',
        value: leaveAllowance.unpaidBookedHours,
        color: 'text-blue-600'
      },
      {
        label: 'Unpaid Requested',
        value: leaveAllowance.unpaidLeaveRequest,
        color: 'text-theme'
      }
    ],
    [leaveAllowance, balanceRemaining]
  );

  // ── Submit ──
  const handleSubmitRequest = async () => {
   
    const formData = {
      holidayYear: selectedYear,
      reason,
      holidayType: selectedType,
      startDate: startDate as Date,
      endDate: endDate as Date,
      totalDays: parseFloat(String(calculatedDays)) || 0,
      totalHours: selectedType === 'holiday' ? parseFloat(String(calculatedHours)) || 0 : 0
    };

    const result = holidayRequestSchema.safeParse(formData);

    if (!result.success) {
      const errors: HolidayFormErrors = {};
      result.error.errors.forEach((err) => {
        const field = err.path[0] as string;
        if (field === 'startDate' || field === 'endDate') {
          if (!errors.dateRange) errors.dateRange = err.message;
        } else if (field && !errors[field as keyof HolidayFormErrors]) {
          (errors as any)[field] = err.message;
        }
      });
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    setIsSubmitting(true);

    try {
      const dbLeaveDays = leaveDays.map((day) => ({
        leaveDate: day.leaveDate,
        leaveType: selectedType === 'holiday' ? day.leaveType : 'unpaid',
        duration: (selectedType === 'holiday' || selectedType === 'sick') 
          ? (isNaN(parseFloat(String(day.duration))) ? 0 : parseFloat(String(day.duration)))
          : 0
      }));

      await axiosInstance.post(`/hr/leave`, {
        holidayYear: selectedYear,
        userId: eid,
        startDate,
        endDate,
        reason,
        companyId,
        holidayType: selectedType,
        totalDays: result.data.totalDays,
        totalHours: result.data.totalHours,
        leaveDays: dbLeaveDays, 
        documents: uploadedFiles.map(f => f.url),
        status: 'pending',
        title: title || `${selectedType} Request`,
        actionUserId: user?._id
      });

      toast({ title: 'Leave request submitted successfully!' });

      setStartDate(undefined);
      setEndDate(undefined);
      setTitle('');
      setReason('');
      setSelectedType('');
      setCalculatedDays('');
      setCalculatedHours('');
      setLeaveDays([]);
      setUploadedFiles([]);
      setFormErrors({});
      setIsDrawerOpen(false);

      await fetchHolidayAllowance();
      await fetchLeaveRequests();
    } catch (err: any) {
      toast({
        title: err.response?.data?.message || 'Submission failed',
        className: 'bg-destructive text-white border-none'
      });
      console.error('Error submitting leave:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Render Guards ──
  if (isInitialLoad) {
    return (
      <div className="flex justify-center py-12">
        <BlinkingDots size="large" color="bg-theme" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center">
        <div className="mb-4 text-red-600">Error: {error}</div>
        <Button
          onClick={() => {
            fetchLeaveRequests();
            fetchHolidayAllowance();
          }}
        >
          Retry
        </Button>
      </div>
    );
  }

  // ── JSX ──
  return (
    <div className="min-h-screen bg-gray-50 ">
      <div className="mx-auto">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
          {/* ── Left: Leave Requests Table ── */}
          <div className="lg:col-span-2">
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex flex-row items-center gap-4">
                    <CalendarDays className="h-5 w-5 text-theme" />
                    My Leave Requests
                  </div>
                  
                  <Sheet open={isDrawerOpen} onOpenChange={(val) => {
                      setIsDrawerOpen(val);
                      if (val) {
                          setUploadedFiles([]);
                          setFormErrors({});
                      }
                  }}>
                    <SheetTrigger asChild>
                      <Button className="w-full sm:w-auto">Create Leave Request</Button>
                    </SheetTrigger>

                    <SheetContent className="flex h-full w-full flex-col gap-0 p-0 sm:max-w-[760px]">
                      {/* Header */}
                      <SheetHeader className="space-y-1 border-b border-gray-200 px-6 py-5 text-left">
                        <SheetTitle className="flex items-center gap-2 text-lg font-semibold text-black">
                          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-theme/10">
                            <Calendar className="h-4 w-4 text-theme" />
                          </span>
                          New Leave Request
                        </SheetTitle>
                        <p className="text-sm text-black">
                          Pick the dates, then adjust or remove individual days.
                        </p>
                      </SheetHeader>

                      {/* Body */}
                      <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
                        {/* Section: request details */}
                        <section className="space-y-4">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-black">
                            Request Details
                          </h3>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                              <Label htmlFor="holiday-year" className="text-sm font-medium text-black">
                                Holiday Year
                              </Label>
                              <ShadcnSelect
                                value={selectedYear}
                                onValueChange={(val) => {
                                  setSelectedYear(val);
                                  clearError('holidayYear');
                                }}
                              >
                                <SelectTrigger
                                  id="holiday-year"
                                  className={`h-10 w-full ${formErrors.holidayYear ? 'border-red-500' : ''}`}
                                >
                                  <SelectValue placeholder="Select year" />
                                </SelectTrigger>
                                <SelectContent>
                                  {holidayYears.map((year) => (
                                    <SelectItem key={year} value={year}>
                                      {year}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </ShadcnSelect>
                              {formErrors.holidayYear && (
                                <p className="text-xs text-red-500">{formErrors.holidayYear}</p>
                              )}
                            </div>

                            <div className="space-y-1.5">
                              <Label htmlFor="type" className="text-sm font-medium text-black">
                                Leave Type
                              </Label>
                              <ReactSelect
                                inputId="type"
                                options={leaveTypeOptions}
                                value={leaveTypeOptions.find((opt) => opt.value === selectedType) || null}
                                onChange={(option) => {
                                  const newType = option?.value || '';
                                  setSelectedType(newType);
                                  clearError('holidayType');
                                  calculateLeaveData(startDate, endDate, newType);
                                }}
                                placeholder="Select type"
                                styles={{
                                  control: (base) => ({
                                    ...base,
                                    minHeight: '40px',
                                    borderRadius: '6px',
                                    fontSize: '14px',
                                    borderColor: formErrors.holidayType ? '#ef4444' : base.borderColor
                                  }),
                                  menu: (base) => ({ ...base, zIndex: 9999 })
                                }}
                              />
                              {formErrors.holidayType && (
                                <p className="text-xs text-red-500">{formErrors.holidayType}</p>
                              )}
                            </div>

                            <div className="space-y-1.5 sm:col-span-2">
                              <Label className="text-sm font-medium text-black">Leave Period</Label>
                              <DatePicker
                                selectsRange
                                startDate={startDate}
                                endDate={endDate}
                                onChange={(dates) => {
                                  const [start, end] = dates;
                                  const safeStart = start
                                    ? new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12, 0, 0)
                                    : undefined;
                                  const safeEnd = end
                                    ? new Date(end.getFullYear(), end.getMonth(), end.getDate(), 12, 0, 0)
                                    : undefined;
                                  setStartDate(safeStart);
                                  setEndDate(safeEnd);
                                  clearError('dateRange');
                                  calculateLeaveData(safeStart, safeEnd, selectedType);
                                }}
                                isClearable
                                placeholderText="DD-MM-YYYY – DD-MM-YYYY"
                                className={`h-10 w-full rounded-md border px-3 text-sm focus:border-theme focus:outline-none focus:ring-1 focus:ring-theme ${
                                  formErrors.dateRange ? 'border-red-500' : 'border-gray-300'
                                }`}
                                wrapperClassName="w-full"
                                dateFormat="dd-MM-yyyy"
                              />
                              {formErrors.dateRange && (
                                <p className="text-xs text-red-500">{formErrors.dateRange}</p>
                              )}
                            </div>
                          </div>
                        </section>

                        {/* Section: leave days */}
                        {selectedType && leaveDays.length > 0 && (
                          <section className="space-y-4">
                            <div>
                              <h3 className="text-xs font-semibold uppercase tracking-wider text-black">
                                Leave Days
                              </h3>
                              <p className="mt-1 text-sm text-black">
                                {leaveDays.length} day{leaveDays.length === 1 ? '' : 's'}
                                {selectedType === 'holiday' &&
                                  ` · ${Number(calculatedHours) || 0}h in total`}
                                {leaveDays.length > 1 && ' · remove any day you don’t need'}
                              </p>
                            </div>

                            <div className="grid max-h-80 grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-4">
                              {leaveDays.map((day, idx) => (
                                <div
                                  key={moment(day.leaveDate).format('YYYY-MM-DD')}
                                  className="relative rounded-lg border border-gray-200 bg-white p-3 transition-colors hover:border-theme/60"
                                >
                                  {leaveDays.length > 1 && (
                                    <button
                                      type="button"
                                      title="Remove this day"
                                      onClick={() => handleRemoveLeaveDay(idx)}
                                      className="absolute right-2 top-2 rounded-md p-1 text-red-500 transition-colors hover:bg-red-50"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-theme">
                                    {moment(day.leaveDate).format('ddd')}
                                  </p>
                                  <p className="text-sm font-semibold text-black">
                                    {moment(day.leaveDate).format('DD MMM YYYY')}
                                  </p>
                                  <div className="mt-2">
                                    {selectedType === 'holiday' ? (
                                      <div className="flex items-center gap-1.5">
                                        <Input
                                          type="number"
                                          step="0.5"
                                          min="0"
                                          max="24"
                                          className="h-8 w-20 text-center text-sm font-semibold"
                                          value={day.duration}
                                          onChange={(e) => handleDayDurationChange(idx, e.target.value)}
                                        />
                                        <span className="text-xs text-black">hours</span>
                                      </div>
                                    ) : (
                                      <span className="inline-block rounded bg-theme/10 px-2 py-0.5 text-xs font-medium text-theme">
                                        Full day
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </section>
                        )}

                        {/* Section: duration */}
                        {selectedType && (
                          <section className="space-y-4">
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-black">
                              Duration
                            </h3>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              <div className="space-y-1.5">
                                <Label htmlFor="duration-days" className="text-sm font-medium text-black">
                                  Days
                                </Label>
                                <Input
                                  id="duration-days"
                                  type="number"
                                  min="1"
                                  step="1"
                                  value={calculatedDays}
                                  onChange={handleDaysChange}
                                  placeholder="e.g. 2"
                                  className={`h-10 ${formErrors.totalDays ? 'border-red-500' : ''}`}
                                />
                                {formErrors.totalDays && (
                                  <p className="text-xs text-red-500">{formErrors.totalDays}</p>
                                )}
                              </div>
                              {selectedType === 'holiday' && (
                                <div className="space-y-1.5">
                                  <Label htmlFor="duration-hours" className="text-sm font-medium text-black">
                                    Hours
                                  </Label>
                                  <Input
                                    id="duration-hours"
                                    type="number"
                                    min="1"
                                    step="0.5"
                                    value={calculatedHours}
                                    onChange={handleHoursChange}
                                    placeholder="e.g. 16"
                                    className={`h-10 ${formErrors.totalHours ? 'border-red-500' : ''}`}
                                  />
                                  {formErrors.totalHours && (
                                    <p className="text-xs text-red-500">{formErrors.totalHours}</p>
                                  )}
                                </div>
                              )}
                            </div>
                          </section>
                        )}

                        {/* Section: notes */}
                        <section className="space-y-4">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-black">
                            Notes
                          </h3>
                          <div className="space-y-1.5">
                            <Label htmlFor="create-reason" className="text-sm font-medium text-black">
                              Reason
                            </Label>
                            <Textarea
                              id="create-reason"
                              placeholder="Reason for leave (optional)"
                              value={reason}
                              onChange={(e) => {
                                setReason(e.target.value);
                                clearError('reason');
                              }}
                              className={`min-h-[90px] resize-none ${formErrors.reason ? 'border-red-500' : ''}`}
                            />
                            {formErrors.reason && (
                              <p className="text-xs text-red-500">{formErrors.reason}</p>
                            )}
                          </div>
                          {selectedType === 'sick' && <UploadSection />}
                        </section>
                      </div>

                      {/* Footer */}
                      <div className="flex items-center justify-end gap-3 border-t border-gray-200 bg-white px-6 py-4">
                        <Button
                          variant="outline"
                          onClick={() => setIsDrawerOpen(false)}
                          disabled={isSubmitting}
                        >
                          Cancel
                        </Button>
                        <Button onClick={handleSubmitRequest} disabled={isSubmitting || isUploading}>
                          <CheckCircle className="mr-2 h-4 w-4" />
                          {isSubmitting ? 'Submitting...' : 'Submit Request'}
                        </Button>
                      </div>
                    </SheetContent>
                  </Sheet>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col items-start justify-between sm:flex-row sm:items-center">
                  <div className="mb-4 flex flex-col items-start justify-start gap-2 sm:flex-row sm:items-center sm:gap-4 w-full">
                    <span className="font-semibold text-gray-700 whitespace-nowrap">
                      Holiday Year:
                    </span>
                    <ShadcnSelect
                      value={selectedYear}
                      onValueChange={setSelectedYear}
                    >
                      <SelectTrigger className="w-full sm:w-48">
                        <SelectValue placeholder="Select year" />
                      </SelectTrigger>
                      <SelectContent>
                        {holidayYears.map((year) => (
                          <SelectItem key={year} value={year}>
                            {year}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </ShadcnSelect>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 rounded-lg bg-blue-50 p-4 md:grid-cols-5">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-gray-800">
                        {totalAllowance.toFixed(1)} h
                      </div>
                      <div className="text-sm text-gray-600">
                        Total Allowance (A+C)
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">
                        {leaveAllowance.usedHours.toFixed(1)} h
                      </div>
                      <div className="text-sm text-gray-600">Taken (D)</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-orange-600">
                        {leaveAllowance.bookedHours.toFixed(1)} h
                      </div>
                      <div className="text-sm text-gray-600">Booked (E)</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-yellow-600">
                        {leaveAllowance.requestedHours.toFixed(1)} h
                      </div>
                      <div className="text-sm text-gray-600">Requested (F)</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-purple-600">
                        {eligiblePosition.toFixed(1)} h
                      </div>
                      <div className="text-sm text-gray-600">
                        Eligible Position (A+C−D−E−F)
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto w-full">
                    <Table className="min-w-[600px]">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Status</TableHead>
                          <TableHead>Holiday Type</TableHead>
                          <TableHead>Start Date</TableHead>
                          <TableHead>End Date</TableHead>
                          <TableHead className="w-[30%]">Reason</TableHead>
                          <TableHead className="w-[10%]">Hours</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {holidays.length > 0 ? (
                          holidays.map((holiday, index) => (
                            <TableRow
                              key={`${holiday.startDate}-${holiday.title}-${index}`}
                            >
                              <TableCell>
                                {getStatusBadge(holiday.status)}
                              </TableCell>
                              <TableCell>
                                {holiday.holidayType.charAt(0).toUpperCase() +
                                  holiday.holidayType.slice(1) || '-'}
                              </TableCell>
                              <TableCell>
                                {formatDate(holiday.startDate)}
                              </TableCell>
                              <TableCell>
                                {formatDate(holiday.endDate)}
                              </TableCell>
                              <TableCell className="w-[30%] whitespace-pre-wrap font-medium">
                                {holiday?.reason || '-'}
                              </TableCell>
                              <TableCell>{holiday.hours}</TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow>
                            <TableCell
                              colSpan={6}
                              className="text-center text-gray-500"
                            >
                              No leave requests found for {selectedYear}.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── Right: Allowance ── */}
          <div className="space-y-6">
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  <div className="flex flex-row items-center gap-2">
                    <Users className="h-5 w-5 text-green-600" />
                    My Leave Allowance
                  </div>
                </CardTitle>
              </CardHeader>

              <CardContent>
                <div className="space-y-4">
                  {/* <div className="rounded-lg border border-gray-200 bg-white p-3 text-xs leading-relaxed text-black">
                    <p>
                      <span className="font-semibold">Calculation:</span>{' '}
                      Carry Forward = A | Entitlement = B | Holiday Accrued = C
                      | Taken = D | Booked = E | Requested = F
                    </p>
                    <p className="mt-1.5">
                      <span className="font-semibold">
                        Total Allowance = A + C
                      </span>
                    </p>
                    <p className="mt-1">
                      <span className="font-semibold">
                        Eligible Position = A + C − D − E − F
                      </span>
                    </p>
                    <p className="mt-1">
                      <span className="font-semibold">
                        Balance Remaining = A + B + C − D − E − F
                      </span>
                    </p>
                  </div> */}

                  {allowanceStatsList.map(({ label, code, formula, value, color }) => (
                    <div
                      key={label}
                      className="flex items-start justify-between gap-2 border-b border-gray-300 py-2 text-sm sm:text-base"
                    >
                      <span className="max-w-[65%]">
                        <span
                          className={`text-gray-600 ${label === 'Balance Remaining' ? 'font-bold text-gray-900' : ''}`}
                        >
                          {label}
                        </span>
                        {code && (
                          <span className="font-semibold text-gray-900">
                            {' '}
                            ({code})
                          </span>
                        )}
                        {formula && (
                          <span className="block text-xs text-gray-700">
                            {code} = {formula}
                          </span>
                        )}
                      </span>
                      <span className={`font-semibold ${color}`}>
                        {value.toFixed(1)} h
                      </span>
                    </div>
                  ))}

                  <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between rounded-md border-b border-gray-300 bg-gray-50 px-3 py-3 gap-2">
                    <span className="font-medium text-gray-700 text-sm sm:text-base">
                      Hours Per Day
                    </span>
                    <span className="font-bold text-gray-900">
                      {leaveAllowance.hoursPerDay} h
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HolidayPage;