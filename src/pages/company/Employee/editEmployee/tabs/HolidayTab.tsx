import React, { useState, useEffect, useMemo } from 'react';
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
import {
  createGridColumnHelper,
  DataGrid,
  DataGridMessage
} from '@/components/shared/data-grid';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { CalendarDays, Users, Edit2, Save, X, Info } from 'lucide-react';
import axiosInstance from '@/lib/axios';
import { useToast } from '@/components/ui/use-toast';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import { useParams } from 'react-router-dom';
import moment from '@/lib/moment-setup';
import { useSelector } from 'react-redux';

interface HolidayTabProps {
  formData?: any;
}

interface TableMeta {
  getStatusBadge: any;
  formatDate: (dateString: string) => string;
}

const columnHelper = createGridColumnHelper<Record<string, any>, TableMeta>();

const columns = columnHelper.columns([
  columnHelper.accessor((holiday) => holiday.status, {
    id: 'status',
    header: 'Status',
    cell: ({ row: { original: holiday }, table }) => {
      const { getStatusBadge } = table.options.meta!;

      return getStatusBadge(holiday.status);
    }
  }),
  columnHelper.accessor((holiday) => holiday.holidayType, {
    id: 'holidayType',
    header: 'Holiday Type',
    cell: ({ row: { original: holiday } }) =>
      holiday.holidayType.charAt(0).toUpperCase() +
        holiday.holidayType.slice(1) || '-'
  }),
  columnHelper.accessor((holiday) => holiday.startDate, {
    id: 'startDate',
    header: 'Start Date',
    cell: ({ row: { original: holiday }, table }) => {
      const { formatDate } = table.options.meta!;

      return formatDate(holiday.startDate);
    }
  }),
  columnHelper.accessor((holiday) => holiday.endDate, {
    id: 'endDate',
    header: 'End Date',
    cell: ({ row: { original: holiday }, table }) => {
      const { formatDate } = table.options.meta!;

      return formatDate(holiday.endDate);
    }
  }),
  columnHelper.accessor((holiday) => holiday.reason, {
    id: 'reason',
    header: 'Reason',
    cell: ({ row: { original: holiday } }) => holiday?.reason || '-',
    meta: {
      headerClassName: 'w-[30%]',
      cellClassName: 'w-[30%] whitespace-pre-wrap font-medium'
    }
  }),
  columnHelper.accessor((holiday) => holiday.hours, {
    id: 'hours',
    header: 'Hours',
    meta: { headerClassName: 'w-[10%]' }
  })
]);

const HolidayTab: React.FC<HolidayTabProps> = ({ formData }) => {
  const { user } = useSelector((state: any) => state.auth);
  const isAdminView =
    user?.role === 'admin' || user?.role === 'company' || user?.role === 'companyAdmin';
  const [showEquation, setShowEquation] = useState(false);

  const getCurrentHolidayYear = () => {
    const year = moment().year();
    return `${year}-${year + 1}`;
  };

  // ── State ──
  const [selectedYear, setSelectedYear] = useState(getCurrentHolidayYear());
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const { toast } = useToast();
  const { id, eid } = useParams();

  const [holidays, setHolidays] = useState<any[]>([]);
  const [holidayRecordId, setHolidayRecordId] = useState<string | null>(null);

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
    hoursPerDay: 8 // 🚀 Added default hoursPerDay
  });

  // ── Edit Dialog State ──
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editEntitlement, setEditEntitlement] = useState<number | string>(0);
  const [editCarryForward, setEditCarryForward] = useState<number | string>(0);
  const [editHoursPerDay, setEditHoursPerDay] = useState<number | string>(8); // 🚀 Added state for hoursPerDay
  const [carryForwardError, setCarryForwardError] = useState<string>('');
  const [previousYearRemainingHours, setPreviousYearRemainingHours] =
    useState<number>(0);
  const [isUpdating, setIsUpdating] = useState(false);

  // ── Fetch previous year's remaining hours for carry forward validation ──
  const fetchPreviousYearRemainingHours = async () => {
    try {
      const [startYear] = selectedYear.split('-').map(Number);
      const prevYear = `${startYear - 1}-${startYear}`;

      const response = await axiosInstance.get(
        `/hr/holidays?userId=${eid}&year=${prevYear}&limit=all`
      );

      const responseData =
        response.data?.data?.result || response.data?.data || response.data;

      let prevRecord = null;
      if (Array.isArray(responseData)) {
        prevRecord = responseData.find((item: any) => item.year === prevYear);
      } else if (responseData?.year === prevYear) {
        prevRecord = responseData;
      }

      const prevRemaining = prevRecord?.remainingHours ?? 0;
      setPreviousYearRemainingHours(Math.max(0, prevRemaining));
    } catch (err) {
      console.error('Error fetching previous year holiday:', err);
      setPreviousYearRemainingHours(0);
    }
  };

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
        setHolidayRecordId(holidayRecord._id);
        setLeaveAllowance({
          holidayAllowance: holidayRecord.holidayAllowance || 0,
          holidayEntitlement: holidayRecord.holidayEntitlement || 0,
          carryForward: holidayRecord.carryForward || 0,
          holidayAccured: holidayRecord.holidayAccured || 0,
          usedHours: holidayRecord.usedHours || 0,
          bookedHours: holidayRecord.bookedHours || 0,
          requestedHours: holidayRecord.requestedHours || 0,
          remainingHours: holidayRecord.remainingHours || 0,
          unpaidLeaveTaken: holidayRecord.unpaidLeaveTaken || 0,
          unpaidBookedHours: holidayRecord.unpaidBookedHours || 0,
          unpaidLeaveRequest: holidayRecord.unpaidLeaveRequest || 0,
          hoursPerDay: holidayRecord.hoursPerDay || 8 // 🚀 Added to state
        });
        setEditEntitlement(holidayRecord.holidayEntitlement || 0);
        setEditCarryForward(holidayRecord.carryForward || 0);
        setEditHoursPerDay(holidayRecord.hoursPerDay || 8); // 🚀 Added to edit state
      } else {
        setHolidayRecordId(null);
        setLeaveAllowance({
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
          hoursPerDay: 8
        });
        setEditEntitlement(0);
        setEditCarryForward(0);
        setEditHoursPerDay(8);
      }
    } catch (err: any) {
      console.error('Error fetching holiday allowance:', err);
    }
  };

  const fetchLeaveRequests = async () => {
    try {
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
    if (id) {
      setLoading(true);
      Promise.all([fetchHolidayAllowance(), fetchLeaveRequests()])
        .catch(console.error)
        .finally(() => setLoading(false));
    }
  }, [id, selectedYear]);

  // ── Open dialog: reset fields from current data + fetch prev year ──
  const handleOpenEditDialog = async () => {
    setEditEntitlement(leaveAllowance.holidayEntitlement);
    setEditCarryForward(leaveAllowance.carryForward);
    setEditHoursPerDay(leaveAllowance.hoursPerDay); // 🚀 Initialize hoursPerDay field
    setCarryForwardError('');
    await fetchPreviousYearRemainingHours();
    setIsEditDialogOpen(true);
  };

  // ── Carry forward change with live validation ──
  const handleCarryForwardChange = (value: string) => {
    setEditCarryForward(value);
    const numValue = Number(value);

    if (numValue < 0) {
      setCarryForwardError('Carry forward cannot be negative.');
    } else {
      setCarryForwardError('');
    }
  };

  // ── Save dialog ──
  const handleUpdateAllowance = async () => {
    if (!holidayRecordId) {
      toast({
        title: 'No holiday record exists for this year to update yet.',
        variant: 'destructive'
      });
      return;
    }

    if (carryForwardError) return;

    const carryForwardNum = Math.max(0, Number(editCarryForward));
    const entitlementNum = Number(editEntitlement);
    const hoursPerDayNum = Number(editHoursPerDay); // 🚀 Parse hoursPerDay

    setIsUpdating(true);
    try {
      await axiosInstance.patch(`/hr/holidays/${holidayRecordId}`, {
        holidayEntitlement: entitlementNum,
        carryForward: carryForwardNum,
        hoursPerDay: hoursPerDayNum // 🚀 Pass to backend
      });

      toast({ title: 'Holiday allowance updated successfully!' });
      setIsEditDialogOpen(false);
      await fetchHolidayAllowance();
    } catch (err: any) {
      toast({
        title: err.response?.data?.message || 'Failed to update allowance',
        variant: 'destructive'
      });
      console.error('Error updating allowance:', err);
    } finally {
      setIsUpdating(false);
    }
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
        return <Badge className="bg-green-100 text-green-800">Approved</Badge>;
      case 'Pending':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>;
      case 'Rejected':
        return <Badge className="bg-red-100 text-red-800">Rejected</Badge>;
      default:
        return <Badge variant="destructive">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB', {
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
      years.push(`${currentYear - i}-${currentYear - i + 1}`);
    }
    years.push(`${currentYear}-${currentYear + 1}`);
    for (let i = 1; i <= forward; i++) {
      years.push(`${currentYear + i}-${currentYear + i + 1}`);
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
        color: 'text-black'
      },
      {
        label: 'Present Year Holiday Entitlement',
        code: 'B',
        value: leaveAllowance.holidayEntitlement,
        color: 'text-black'
      },
      {
        label: 'Holiday Accrued',
        code: 'C',
        value: leaveAllowance.holidayAccured,
        color: 'text-black'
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

  if (loading) {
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
            fetchHolidayAllowance();
            fetchLeaveRequests();
          }}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* ── Left: Leave Requests Table ── */}
        <div className="lg:col-span-2">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-theme" />
                {`${formData?.firstName || 'User'}'s`} Leave Requests
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-4 flex items-center justify-start gap-4">
                <span className="font-semibold text-gray-700">
                  Holiday Year:
                </span>
                <ShadcnSelect
                  value={selectedYear}
                  onValueChange={setSelectedYear}
                >
                  <SelectTrigger className="w-48">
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

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 rounded-lg bg-blue-50 p-4 md:grid-cols-5">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-gray-800">
                      {totalAllowance.toFixed(2)} h
                    </div>
                    <div className="text-sm text-gray-600">Total Allowance (A+C)</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">
                      {leaveAllowance.usedHours.toFixed(2)} h
                    </div>
                    <div className="text-sm text-gray-600">Taken (D)</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-orange-600">
                      {leaveAllowance.bookedHours.toFixed(2)} h
                    </div>
                    <div className="text-sm text-gray-600">Booked (E)</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-yellow-600">
                      {leaveAllowance.requestedHours.toFixed(2)} h
                    </div>
                    <div className="text-sm text-gray-600">Requested (F)</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-purple-600">
                      {eligiblePosition.toFixed(2)} h
                    </div>
                    <div className="text-sm text-gray-600">
                      Eligible Position (A+C−D−E−F)
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <DataGrid
                    columns={columns}
                    data={holidays}
                    meta={{ getStatusBadge, formatDate }}
                    getRowId={(holiday, index) =>
                      `${holiday.startDate}-${holiday.title}-${index}`
                    }
                    placeholder={
                      holidays.length > 0 ? null : (
                        <DataGridMessage className="text-center text-gray-500">
                          No leave requests found for {selectedYear}.
                        </DataGridMessage>
                      )
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ── Right: Allowance Card ── */}
        <div className="space-y-6">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2">
                <div className="flex flex-row items-center gap-2">
                  <Users className="h-5 w-5 text-green-600" />
                  Leave Allowance
                </div>
                <Button size="sm" onClick={handleOpenEditDialog}>
                  Edit
                </Button>
              </CardTitle>
            </CardHeader>

            <CardContent>
              <div className="space-y-4">
                {isAdminView && (
                  <div className="flex items-start justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3">
                    <p className="text-xs leading-relaxed text-black">
                      <span className="font-semibold">Calculation:</span>{' '}
                      Carry Forward = A | Entitlement = B | Holiday Accrued = C |
                      Taken = D | Booked = E | Requested = F | Balance Remaining
                      = A + B + C − D − E − F
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowEquation((prev) => !prev)}
                      className="shrink-0 rounded-full border border-gray-300 bg-white p-1 text-black shadow-sm transition-colors hover:bg-gray-100"
                      title={
                        showEquation
                          ? 'Hide formula'
                          : 'Show holiday balance formula'
                      }
                      aria-label="Show holiday balance formula"
                    >
                      <Info className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {isAdminView && showEquation && (
                  <div className="rounded-lg border border-gray-300 bg-gray-50 p-3 text-xs text-black">
                    <p className="font-semibold text-black">
                      Holiday Balance Calculation
                    </p>
                    <p className="mt-1.5">
                      <span className="font-semibold">
                        A + C = Total Allowance
                      </span>{' '}
                      &rarr; Carry Forward + Holiday Accrued.
                    </p>
                    <p className="mt-1">
                      <span className="font-semibold">
                        A + C − D − E − F = Eligible Position
                      </span>{' '}
                      &rarr; Total Allowance − (Taken + Booked + Requested).
                    </p>
                    <p className="mt-1">
                      <span className="font-semibold">
                        A + B + C − D − E − F = Balance Remaining
                      </span>{' '}
                      &rarr; Carry Forward + Entitlement + Accrued − (Taken +
                      Booked + Requested).
                    </p>
                  </div>
                )}

                {allowanceStatsList.map(({ label, code, formula, value, color }) => (
                  <div
                    key={label}
                    className="flex items-start justify-between gap-2 border-b border-gray-300 py-2"
                  >
                    <span className="max-w-[65%]">
                      <span
                        className={`text-black ${label === 'Balance Remaining' ? 'font-bold' : ''}`}
                      >
                        {label}
                      </span>
                      {code && (
                        <span className="font-semibold text-black">
                          {' '}
                          ({code})
                        </span>
                      )}
                      {formula && (
                        <span className="block text-xs text-black">
                          {code} = {formula}
                        </span>
                      )}
                    </span>
                    <span className={`shrink-0 font-semibold ${color}`}>
                      {value.toFixed(2)} h
                    </span>
                  </div>
                ))}
               
              </div>
            </CardContent>
          </Card>

        </div>
      </div>

      {/* ── Edit Dialog ── */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Holiday Allowance {selectedYear}</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="carryForward">
                Carry Forward from Last Year (hours)
              </Label>
              <Input
                id="carryForward"
                type="number"
                min={0}
                step={0.01}
                value={editCarryForward}
                onChange={(e) => handleCarryForwardChange(e.target.value)}
                disabled={isUpdating}
              />
              {carryForwardError && (
                <p className="text-xs font-medium text-red-600">
                  {carryForwardError}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="entitlement">
                Present Year Holiday Entitlement (hours)
              </Label>
              <Input
                id="entitlement"
                type="number"
                min={0}
                step={1}
                value={editEntitlement}
                onChange={(e) => setEditEntitlement(e.target.value)}
                disabled={isUpdating}
              />
            </div>

            {/* 🚀 ADDED: Hours Per Day Edit Field */}
            <div className="space-y-1.5">
              <Label htmlFor="hoursPerDay">
                Hours Per Day
              </Label>
              <Input
                id="hoursPerDay"
                type="number"
                min={1}
                step={0.5}
                value={editHoursPerDay}
                onChange={(e) => setEditHoursPerDay(e.target.value)}
                disabled={isUpdating}
              />
              <p className="text-xs text-gray-500">
                This is used to calculate the standard daily deduction for leave requests.
              </p>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setIsEditDialogOpen(false)}
              disabled={isUpdating}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdateAllowance}
              disabled={isUpdating || !!carryForwardError}
            >
              {isUpdating ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default HolidayTab;