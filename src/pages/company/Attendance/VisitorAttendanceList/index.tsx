import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import moment from '@/lib/moment-setup';
import {
  Search,
  Calendar as CalendarIcon,
  Loader2,
  RotateCcw,
  Eye,
  Pencil,
  Check,
  X as XIcon,
  History // <-- Added History Icon
} from 'lucide-react';

// Shadcn UI Imports
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  createGridColumnHelper,
  DataGrid,
  useServerSort,
  type ServerSort
} from '@/components/shared/data-grid';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'; // <-- Added Sheet Imports

// Custom Imports
import axiosInstance from '@/lib/axios';
import { useNavigate, useParams } from 'react-router-dom';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import { DynamicPagination } from '@/components/shared/DynamicPagination';
import { useToast } from '@/components/ui/use-toast';

// --- Types ---
interface RootState {
  auth: {
    user: {
      _id: string;
      companyId: string;
      role: string;
    } | null;
  };
}

interface EditFormState {
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
}

// --- Helpers ---
const calculateDuration = (
  startDate: string,
  startTime: string,
  endDate: string,
  endTime: string
) => {
  // Normalize Time to "HH:mm"
  const normalizeTime = (t: string) => {
    if (!t || t === '--') return null;
    if (t.includes('T')) return moment(t).format('HH:mm');
    // Handle cases like "0930" -> "09:30"
    if (!t.includes(':') && t.length >= 3) {
      const m = moment(t, ['HHmm', 'Hmm']);
      if (m.isValid()) return m.format('HH:mm');
    }
    if (t.includes(':')) return t.substring(0, 5);
    return t;
  };

  const cleanSTime = normalizeTime(startTime);
  const cleanETime = normalizeTime(endTime);

  if (!startDate || !endDate || !cleanSTime || !cleanETime) {
    return { display: '--', minutes: 0 };
  }

  const start = moment(`${startDate} ${cleanSTime}`, 'YYYY-MM-DD HH:mm');
  const end = moment(`${endDate} ${cleanETime}`, 'YYYY-MM-DD HH:mm');

  if (!start.isValid() || !end.isValid()) {
    return { display: '--', minutes: 0 };
  }

  const diffMs = end.diff(start);
  const duration = moment.duration(diffMs);
  const totalMinutes = duration.asMinutes();

  // If negative or zero, return invalid
  if (totalMinutes <= 0) {
    return { display: '--', minutes: 0 };
  }

  const hours = Math.floor(duration.asHours());
  const mins = duration.minutes();

  // Format with leading zeros: HH:mm (e.g., 01:05)
  const display = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  return { display, minutes: totalMinutes };
};

const isSameDay = (a: Date | null, b: Date | null) => {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
};

const VisitorAttendancePage = () => {
  const user = useSelector((state: RootState) => state.auth?.user) || null;
  const navigate = useNavigate();
  const { id } = useParams();
  const { toast } = useToast();

  // State: Default range is Full Current Month
  const [dateRange, setDateRange] = useState<[Date | null, Date | null]>([
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)
  ]);
  const [startDate, endDate] = dateRange;
  const [attendanceData, setAttendanceData] = useState<any[]>([]);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(100);
  const { sort, serverSort } = useServerSort({
    columns,
    currentPage,
    totalPages,
    setCurrentPage
  });
  const [isLoading, setIsLoading] = useState(false);

  // New Date Buttons State
  const [activeDateBtn, setActiveDateBtn] = useState<'today' | 'yesterday' | null>(null);

  // Reconcile/Edit States
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<EditFormState>({
    startDate: '',
    endDate: '',
    startTime: '',
    endTime: ''
  });
  const [editError, setEditError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  // State for controlling the History Sidebar
  const [historyRecord, setHistoryRecord] = useState<any | null>(null);

  // Fetch Attendance Data
  const fetchAttendance = async (
    page: number,
    limit: number,
    fromOverride?: Date,
    toOverride?: Date
  ) => {
    if (!id) return;

    const from = fromOverride ?? startDate;
    const to = toOverride ?? endDate;

    setIsLoading(true);
    try {
      const params = {
        companyId: id,
        page,
        limit,
        sort,
        userType: 'visitor', // Crucial: Only fetch visitors
        fromDate: from
          ? `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-${String(from.getDate()).padStart(2, '0')}`
          : undefined,
        toDate: to
          ? `${to.getFullYear()}-${String(to.getMonth() + 1).padStart(2, '0')}-${String(to.getDate()).padStart(2, '0')}`
          : undefined
      };

      const res = await axiosInstance.get(`/hr/attendance`, { params });
      const apiResponse = res.data;

      if (apiResponse.success && apiResponse.data) {
        setAttendanceData(apiResponse.data.result || []);
        setTotalPages(apiResponse.data.meta?.totalPage || 1);
      }
    } catch (error) {
      console.error('Error fetching attendance:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendance(currentPage, entriesPerPage);
  }, [id, currentPage, entriesPerPage, sort]);

  const handleToday = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    setDateRange([today, today]);
    setActiveDateBtn('today');
    fetchAttendance(1, entriesPerPage, today, today);
  };

  const handleYesterday = () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    setDateRange([yesterday, yesterday]);
    setActiveDateBtn('yesterday');
    fetchAttendance(1, entriesPerPage, yesterday, yesterday);
  };

  // Reset Filters
  const handleReset = () => {
    setDateRange([
      new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)
    ]);
    setActiveDateBtn(null);
  };

  const formatDisplayDate = (date: Date) =>
    date
      .toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
      .replace(',', '');

  // --- Inline Edit Handlers ---
  const handleEditClick = (record: any) => {
    setEditingRecordId(record._id);

    const extractDate = (val: string, fallback: string) =>
      val ? moment(val).format('YYYY-MM-DD') : fallback;

    const extractTime = (val: string) => {
      if (!val) return '';
      if (val.includes('T')) return moment(val).format('HH:mm');
      if (val.length >= 5) return val.substring(0, 5);
      return val;
    };

    setEditForm({
      startDate: extractDate(record.clockInDate, moment().format('YYYY-MM-DD')),
      endDate: extractDate(record.clockOutDate, moment().format('YYYY-MM-DD')),
      startTime: extractTime(record.clockIn),
      endTime: extractTime(record.clockOut)
    });
    setEditError(null);
  };

  const handleCancelEdit = () => {
    setEditingRecordId(null);
    setEditForm({ startDate: '', endDate: '', startTime: '', endTime: '' });
    setEditError(null);
  };

  const handleFormChange = (field: keyof EditFormState, value: string) => {
    let processedValue = value;

    if (field === 'startTime' || field === 'endTime') {
      processedValue = processedValue.replace(/[^0-9:]/g, '').slice(0, 5);
      if (
        processedValue.length === 2 &&
        editForm[field].length === 1 &&
        !processedValue.includes(':')
      ) {
        processedValue += ':';
      }
    }

    setEditForm({ ...editForm, [field]: processedValue });
    setEditError(null);
  };

  const handleTimeBlur = (field: keyof EditFormState, value: string) => {
    let cleanValue = value.trim();
    if (cleanValue) {
      const m = moment(cleanValue, ['HH:mm', 'H:mm', 'HHmm', 'Hmm', 'H']);
      if (m.isValid()) {
        cleanValue = m.format('HH:mm');
      }
    }
    setEditForm((prev) => ({ ...prev, [field]: cleanValue }));
  };

  const handleSaveEdit = async () => {
    if (!editingRecordId) return;
    setIsUpdating(true);
    setEditError(null);

    try {
      const clockInMoment = moment(
        `${editForm.startDate} ${editForm.startTime}`,
        'YYYY-MM-DD HH:mm'
      );
      const clockOutMoment = moment(
        `${editForm.endDate} ${editForm.endTime}`,
        'YYYY-MM-DD HH:mm'
      );

      const isoPayload = {
        clockInDate: moment(editForm.startDate, 'YYYY-MM-DD')
          .startOf('day')
          .toISOString(),
        clockOutDate: moment(editForm.endDate, 'YYYY-MM-DD')
          .startOf('day')
          .toISOString(),
          actionUserId: user?._id,
        clockIn: clockInMoment.toISOString(),
        clockOut: clockOutMoment.toISOString()
      };

      await axiosInstance.patch(
        `/hr/attendance/${editingRecordId}`,
        isoPayload
      );

      setAttendanceData((prevData) =>
        prevData.map((record) =>
          record._id === editingRecordId ? { ...record, ...isoPayload } : record
        )
      );

      handleCancelEdit();
      toast({ title: 'Attendance Updated Successfully' });

      // Re-fetch to get updated history array
      fetchAttendance(currentPage, entriesPerPage);
    } catch (error: any) {
      setEditError(
        error?.response?.data?.message || 'Failed to update attendance record'
      );
      toast({
        title:
          error?.response?.data?.message ||
          'Failed to update attendance record',
        variant: 'destructive'
      });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-3">
      <Card className="w-full bg-white shadow-md">
        <CardContent className="space-y-3 pt-4">
          {/* Filters Row */}
          <div className="grid grid-cols-1 items-end gap-3 lg:grid-cols-5 ">
            <label className="mb-2 block text-xl font-bold  ">
              Visitor Attendance
            </label>
            {/* Date Range */}
            <div className="w-full ">
              <div className="relative w-full">
                <DatePicker
                  selectsRange={true}
                  startDate={startDate}
                  endDate={isSameDay(startDate, endDate) ? null : endDate}
                  onChange={(update) => {
                    setDateRange(update);
                    setActiveDateBtn(null);
                  }}
                  isClearable={true}
                  className="flex h-10 w-full rounded-md border-2 border-gray-600 px-3 py-2 pl-8 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholderText="Select range"
                  wrapperClassName="w-full"
                  dateFormat="dd-MM-yyyy"
                />
                <CalendarIcon className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
              </div>
            </div>

            {/* Search & Reset Buttons */}
            <div className="flex flex-wrap gap-2 lg:col-span-3">
              <Button
                onClick={() => fetchAttendance(currentPage, entriesPerPage)}
                disabled={isLoading}
                className="h-10"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="mr-2 h-4 w-4" />
                )}
                Search
              </Button>

              <Button
                variant="outline"
                onClick={handleReset}
                title="Reset Filters"
                className="h-10"
              >
                <RotateCcw className="mr-2 h-4 w-4" /> Reset To Current Month
              </Button>
            </div>
          </div>

          {/* Table Header Summary */}
          <div className="mt-2 flex flex-row items-center justify-between text-lg font-semibold text-gray-600">
            <div>
              Attendance:{' '}
              <span>{startDate ? formatDisplayDate(startDate) : '...'}</span>
              {endDate && !isSameDay(startDate, endDate) && (
                <span> - {formatDisplayDate(endDate)}</span>
              )}
            </div>
            <div className="flex flex-row items-center gap-2">
              <Button
                variant={activeDateBtn === 'today' ? 'default' : 'outline'}
                onClick={handleToday}
              >
                Today
              </Button>
              <Button
                variant={activeDateBtn === 'yesterday' ? 'default' : 'outline'}
                onClick={handleYesterday}
              >
                Yesterday
              </Button>
            </div>
          </div>

          <div className="rounded-md">
            <TableSection
              data={attendanceData}
              serverSort={serverSort}
              loading={isLoading}
              entriesPerPage={entriesPerPage}
              setEntriesPerPage={setEntriesPerPage}
              currentPage={currentPage}
              totalPages={totalPages}
              setCurrentPage={setCurrentPage}
              editingRecordId={editingRecordId}
              editForm={editForm}
              editError={editError}
              isUpdating={isUpdating}
              onEditClick={handleEditClick}
              onCancelEdit={handleCancelEdit}
              onSaveEdit={handleSaveEdit}
              onFormChange={handleFormChange}
              onTimeBlur={handleTimeBlur}
              onViewHistory={(record) => setHistoryRecord(record)} // Pass record to open Sidebar
            />
          </div>
        </CardContent>
      </Card>

      {/* --- History Sidebar (Sheet) --- */}
      <Sheet
        open={!!historyRecord}
        onOpenChange={(open) => !open && setHistoryRecord(null)}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader className="mb-4">
            <SheetTitle>Attendance History</SheetTitle>
          </SheetHeader>

          {historyRecord && (
            <div className="space-y-6">
              {/* Context / Details */}
              <div className="rounded-lg border border-gray-200 bg-theme/5 p-4 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <span className="font-medium">Visitor:</span>
                  <span className="font-semibold text-gray-900">
                    {historyRecord.visitorName || '--'}
                  </span>

                  <span className="font-medium">Date:</span>
                  <span className="text-gray-900">
                    {moment(
                      historyRecord.clockInDate || historyRecord.date
                    ).format('DD MMM YYYY')}
                  </span>

                  <span className="font-medium">Reason:</span>
                  <span className="text-gray-900">
                    {historyRecord.visitReason || '--'}
                  </span>

                  {/* Clock In */}
                  <span className="font-medium">Clock In:</span>
                  <span className="text-gray-900">
                    {historyRecord.clockIn
                      ? historyRecord.clockIn.includes('T')
                        ? moment(historyRecord.clockIn).format('DD MMM YYYY, HH:mm')
                        : historyRecord.clockIn
                      : '--'}
                  </span>

                  {/* Clock Out */}
                  <span className="font-medium">Clock Out:</span>
                  <span className="text-gray-900">
                    {historyRecord.clockOut
                      ? historyRecord.clockOut.includes('T')
                        ? moment(historyRecord.clockOut).format('DD MMM YYYY, HH:mm')
                        : historyRecord.clockOut
                      : '--'}
                  </span>
                </div>
              </div>

              {/* History Timeline */}
              <div>
                <h4 className="mb-4 border-b border-gray-200 pb-2 font-semibold text-gray-900">
                  Activity Logs
                </h4>

                {historyRecord.history && historyRecord.history.length > 0 ? (
                  <div className="space-y-4">
                    {[...historyRecord.history]
                      // Sort Latest First
                      .sort(
                        (a, b) =>
                          new Date(b.createdAt).getTime() -
                          new Date(a.createdAt).getTime()
                      )
                      .map((item: any, index: number) => (
                        <div key={index} className="flex gap-3">
                          <div className="flex flex-col items-center">
                            <div className="mt-1.5 h-2 w-2 rounded-full bg-theme" />
                          </div>
                          <div className="pb-2">
                            <p className="text-sm font-medium text-gray-800">
                              {item.message}{' '}
                              <span className="ml-1">
                                {moment(item.createdAt).format(
                                  'hh:mm A, DD MMM YYYY'
                                )}
                              </span>
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="py-4 text-center text-sm text-gray-500">
                    No history available for this record.
                  </p>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

const displayTime = (t: string) => {
  if (!t || t === '--') return '--';
  if (t.includes('T')) return moment(t).format('HH:mm');
  if (t.length >= 5) return t.substring(0, 5);
  return t;
};

const displayDate = (d: string) => {
  return d ? moment(d).format('DD-MM-YYYY') : '--';
};

interface TableMeta {
  editForm: EditFormState;
  onFormChange: (field: keyof EditFormState, value: string) => void;
  datePickerClass: string;
  editingRecordId: string | null;
  onTimeBlur: (field: keyof EditFormState, value: string) => void;
  onCancelEdit: () => void;
  isUpdating: boolean;
  onSaveEdit: () => void;
  onViewHistory: (record: any) => void;
  onEditClick: (rec: any) => void;
}

const columnHelper = createGridColumnHelper<Record<string, any>, TableMeta>();

const columns = columnHelper.columns([
  columnHelper.accessor((record) => record.visitorName, {
    id: 'visitorName',
    meta: { sortKey: 'visitorName' },
    header: 'Visitor Name',
    cell: ({ row: { original: record } }) => {
      const visitorName = record.visitorName || 'Unknown';
      return <span className="text-sm font-medium">{visitorName}</span>;
    }
  }),
  columnHelper.accessor((record) => record.visitReason, {
    id: 'reasonForVisit',
    header: 'Reason For Visit',
    cell: ({ row: { original: record } }) => {
      const visitReason = record.visitReason || '--';
      return visitReason;
    },
    meta: {
      sortKey: 'visitReason',
      headerClassName: 'w-[30%]',
      cellClassName: 'max-w-[150px] truncate text-xs'
    }
  }),
  columnHelper.accessor((record) => record.clockInDate || record.date, {
    id: 'startDate',
    header: 'Start Date',
    cell: ({ row: { original: record }, table }) => {
      const { editForm, onFormChange, datePickerClass, editingRecordId } =
        table.options.meta!;
      const isEditing = editingRecordId === record._id;
      const startDate = record.clockInDate || record.date;
      return isEditing ? (
        <div className="relative">
          <DatePicker
            selected={
              editForm.startDate ? moment(editForm.startDate).toDate() : null
            }
            onChange={(date: Date | null) => {
              const val = date ? moment(date).format('YYYY-MM-DD') : '';
              onFormChange('startDate', val);
            }}
            dateFormat="dd-MM-yyyy"
            className={datePickerClass}
            placeholderText="Start Date"
            portalId="root"
          />
        </div>
      ) : (
        displayDate(startDate)
      );
    },
    meta: { sortKey: 'clockInDate', headerClassName: 'w-[10%]', cellClassName: 'text-sm' }
  }),
  columnHelper.accessor((record) => displayTime(record.clockIn), {
    id: 'startTime',
    header: 'Start Time',
    cell: ({ row: { original: record }, table }) => {
      const { editForm, onFormChange, onTimeBlur, editingRecordId } =
        table.options.meta!;
      const isEditing = editingRecordId === record._id;
      const rStartTime = record.clockIn || '--';
      return isEditing ? (
        <Input
          value={editForm.startTime}
          onChange={(e) => onFormChange('startTime', e.target.value)}
          onBlur={(e) => onTimeBlur('startTime', e.target.value)}
          placeholder="HH:mm"
          className="h-8 w-20 font-mono text-xs"
          maxLength={5}
        />
      ) : (
        displayTime(rStartTime)
      );
    },
    meta: { sortKey: 'startTime', headerClassName: 'w-[10%]', cellClassName: 'font-mono text-sm' }
  }),
  columnHelper.accessor((record) => record.clockOutDate || record.date, {
    id: 'endDate',
    header: 'End Date',
    cell: ({ row: { original: record }, table }) => {
      const { editForm, onFormChange, datePickerClass, editingRecordId } =
        table.options.meta!;
      const isEditing = editingRecordId === record._id;
      const endDate = record.clockOutDate || record.date;
      return isEditing ? (
        <div className="relative">
          <DatePicker
            selected={
              editForm.endDate ? moment(editForm.endDate).toDate() : null
            }
            onChange={(date: Date | null) => {
              const val = date ? moment(date).format('YYYY-MM-DD') : '';
              onFormChange('endDate', val);
            }}
            dateFormat="dd-MM-yyyy"
            className={datePickerClass}
            placeholderText="End Date"
            portalId="root"
            // minDate={
            //   editForm.startDate
            //     ? moment(editForm.startDate).toDate()
            //     : null
            // }
          />
        </div>
      ) : (
        displayDate(endDate)
      );
    },
    meta: { sortKey: 'clockOutDate', headerClassName: 'w-[10%]', cellClassName: 'text-sm' }
  }),
  columnHelper.accessor((record) => displayTime(record.clockOut), {
    id: 'endTime',
    header: 'End Time',
    cell: ({ row: { original: record }, table }) => {
      const { editForm, onFormChange, onTimeBlur, editingRecordId } =
        table.options.meta!;
      const isEditing = editingRecordId === record._id;
      const rEndTime = record.clockOut || '--';
      return isEditing ? (
        <Input
          value={editForm.endTime}
          onChange={(e) => onFormChange('endTime', e.target.value)}
          onBlur={(e) => onTimeBlur('endTime', e.target.value)}
          placeholder="HH:mm"
          className="h-8 w-20 font-mono text-xs"
          maxLength={5}
        />
      ) : (
        displayTime(rEndTime)
      );
    },
    meta: { sortKey: 'endTime', headerClassName: 'w-[10%]', cellClassName: 'font-mono text-sm' }
  }),
  columnHelper.accessor((record) => calculateDuration(record.clockInDate || record.date, record.clockIn || '--', record.clockOutDate || record.date, record.clockOut || '--').minutes, {
    id: 'duration',
    header: 'Duration',
    cell: ({ row: { original: record }, table }) => {
      const { editingRecordId, editForm } = table.options.meta!;
      const isEditing = editingRecordId === record._id;
      const startDate = record.clockInDate || record.date;
      const endDate = record.clockOutDate || record.date;
      const rStartTime = record.clockIn || '--';
      const rEndTime = record.clockOut || '--';
      const dCalc = isEditing
        ? calculateDuration(
            editForm.startDate,
            editForm.startTime,
            editForm.endDate,
            editForm.endTime
          )
        : calculateDuration(startDate, rStartTime, endDate, rEndTime);
      if (dCalc && dCalc.minutes < 1) {
        dCalc.display = '00:00';
      }
      const isDurationValid = dCalc.minutes > 0;
      return (
        <div
          className={`flex items-center gap-1 font-mono text-sm ${
            !isDurationValid && isEditing
              ? 'font-bold text-red-500'
              : 'text-black'
          }`}
        >
          {dCalc.display}
        </div>
      );
    },
    meta: { sortKey: 'duration', headerClassName: 'w-[10%]', cellClassName: 'text-sm' }
  }),
  columnHelper.display({
    id: 'action',
    header: 'Action',
    cell: ({ row: { original: record }, table }) => {
      const {
        onCancelEdit,
        isUpdating,
        onSaveEdit,
        onViewHistory,
        onEditClick,
        editingRecordId,
        editForm
      } = table.options.meta!;
      const isEditing = editingRecordId === record._id;
      const startDate = record.clockInDate || record.date;
      const endDate = record.clockOutDate || record.date;
      const rStartTime = record.clockIn || '--';
      const rEndTime = record.clockOut || '--';
      const dCalc = isEditing
        ? calculateDuration(
            editForm.startDate,
            editForm.startTime,
            editForm.endDate,
            editForm.endTime
          )
        : calculateDuration(startDate, rStartTime, endDate, rEndTime);
      if (dCalc && dCalc.minutes < 1) {
        dCalc.display = '00:00';
      }
      const isDurationValid = dCalc.minutes > 0;
      return (
        <div className="flex items-center justify-end gap-2">
          {isEditing ? (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={onCancelEdit}
                disabled={isUpdating}
                className="h-8 px-2"
              >
                <XIcon className="mr-1 h-3 w-3" />
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={onSaveEdit}
                disabled={isUpdating || !isDurationValid}
                className="h-8 px-2"
              >
                {isUpdating ? (
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                ) : (
                  <Check className="mr-1 h-3 w-3" />
                )}
                Save
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              {/* Show History Button if History exists */}
              {record.history && record.history.length > 0 && (
                <Button
                  size="sm"
                  onClick={() => onViewHistory(record)}
                  title="View History"
                >
                  <History className="h-4 w-4" />
                </Button>
              )}

              {/* Reconcile Button */}
              <Button
                size="sm"
                variant="outline"
                onClick={() => onEditClick(record)}
                className="h-8 px-2"
              >
                Reconcile
              </Button>
            </div>
          )}
        </div>
      );
    },
    meta: { headerClassName: 'text-right', cellClassName: 'text-right' }
  })
]);

// Reusable Table Section
const TableSection = ({
  data,
  serverSort,
  loading,
  entriesPerPage,
  setEntriesPerPage,
  currentPage,
  totalPages,
  setCurrentPage,
  editingRecordId,
  editForm,
  editError,
  isUpdating,
  onEditClick,
  onCancelEdit,
  onSaveEdit,
  onFormChange,
  onTimeBlur,
  onViewHistory
}: {
  serverSort: ServerSort;
  data: any[];
  loading: boolean;
  entriesPerPage: number;
  setEntriesPerPage: (val: number) => void;
  currentPage: number;
  totalPages: number;
  setCurrentPage: (val: number) => void;
  editingRecordId: string | null;
  editForm: EditFormState;
  editError: string | null;
  isUpdating: boolean;
  onEditClick: (rec: any) => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onFormChange: (field: keyof EditFormState, value: string) => void;
  onTimeBlur: (field: keyof EditFormState, value: string) => void;
  onViewHistory: (record: any) => void; // <-- Added
}) => {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <BlinkingDots size="large" color="bg-theme" />
      </div>
    );
  }
  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center py-12 text-center">
        <div className="mb-4 rounded-full bg-gray-50 p-4">
          <Search className="h-8 w-8 text-gray-400" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900">
          No records found
        </h3>
        <p className="max-w-3xl text-sm text-gray-700">
          Try adjusting your filters or date range.
        </p>
      </div>
    );
  }

  const datePickerClass =
    'flex h-8 w-28 rounded-md border border-gray-300 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-theme';

  return (
    <div className="space-y-2">
      <DataGrid
        columns={columns}
        data={data}
        serverSort={serverSort}
        meta={{
          editForm,
          onFormChange,
          datePickerClass,
          editingRecordId,
          onTimeBlur,
          onCancelEdit,
          isUpdating,
          onSaveEdit,
          onViewHistory,
          onEditClick
        }}
        getRowId={(record) => record._id}
      />

      {/* Pagination & Editing Error Display */}
      <div className="flex flex-col gap-2">
        {editError && (
          <div className="rounded border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-500">
            {editError}
          </div>
        )}

        {totalPages > 1 && (
          <DynamicPagination
            pageSize={entriesPerPage}
            setPageSize={setEntriesPerPage}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        )}
      </div>
    </div>
  );
};

export default VisitorAttendancePage;