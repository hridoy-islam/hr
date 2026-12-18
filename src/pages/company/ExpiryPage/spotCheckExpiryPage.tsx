import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ClipboardCheck, // Icon for Spot Check
  CalendarClock,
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

import 'react-datepicker/dist/react-datepicker.css';
import { useSelector } from 'react-redux';
import moment from '@/lib/moment-setup';

// --- Interfaces ---

interface ComplianceRow {
  _id: string; // User ID
  spotCheckRecordId?: string; // Document ID (optional if missing)
  email: string;
  firstName: string;
  lastName: string;
  scheduledDate: string | null;
  // Status calculated on-the-fly
  status?: 'not-scheduled' | 'overdue' | 'due-soon' | 'scheduled';
}

interface TableMeta {
  formatDate: (dateString: string | null) => string;
  getStatusBadge: any;
  getComplianceStatus: (
    dateString: string | null
  ) => 'not-scheduled' | 'overdue' | 'due-soon' | 'scheduled';
  handleEmployeeClick: (employeeId: string) => void;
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
  columnHelper.accessor((emp) => emp.scheduledDate, {
    id: 'scheduledDate',
    header: 'Scheduled Date',
    cell: ({ row: { original: emp }, table }) => {
      const { formatDate } = table.options.meta!;

      return formatDate(emp.scheduledDate);
    },
    meta: { cellClassName: 'font-medium text-gray-600' }
  }),
  columnHelper.accessor((emp) => emp.scheduledDate, {
    id: 'status',
    header: 'Status',
    cell: ({ row: { original: emp }, table }) => {
      const { getStatusBadge, getComplianceStatus } = table.options.meta!;
      const status = getComplianceStatus(emp.scheduledDate);
      return getStatusBadge(status);
    }
  }),
  columnHelper.display({
    id: 'action',
    header: 'Action',
    cell: ({ row: { original: emp }, table }) => {
      const { handleEmployeeClick } = table.options.meta!;

      return (
        <Button
          size="sm"
          onClick={(e) => handleEmployeeClick(emp?._id)}
          className="bg-theme hover:bg-theme/90 text-white"
        >
          View
        </Button>
      );
    },
    meta: { headerClassName: 'text-right', cellClassName: 'text-right' }
  })
]);

const SpotCheckExpiryPage = () => {
  const navigate = useNavigate();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { user } = useSelector((state: any) => state.auth);
  const {id} = useParams()
  
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<ComplianceRow[]>([]);

  // Schedule Settings - Default to 30
  const [checkInterval, setCheckInterval] = useState<number>(30);


  // --- 1. Fetch Schedule Settings ---
  const fetchScheduleSettings = async () => {
    if (!id) return;
    try {
      const res = await axiosInstance.get(
        `/schedule-check?companyId=${id}`
      );
      const result = res.data?.data?.result;
      if (result && result.length > 0) {
        // Use spotCheckDate from settings
        setCheckInterval(result[0].spotCheckDate || 30);
      }
    } catch (err) {
      console.error('Error fetching schedule settings:', err);
    }
  };

  // --- 2. Helper: Calculate Status ---
  const getComplianceStatus = (dateString: string | null) => {
    if (!dateString) return 'not-scheduled';

    const now = moment().startOf('day');
    const target = moment(dateString).startOf('day');
    const diffDays = target.diff(now, 'days');

    if (now.isAfter(target, 'day')) {
      return 'overdue';
    } else if (checkInterval > 0 && diffDays <= checkInterval) {
      return 'due-soon';
    } else {
      return 'scheduled';
    }
  };

  // --- 3. Fetch Employees ---
  const fetchEmployees = async () => {
    const companyId = id || user?.company;
    if (!companyId) return;

    setLoading(true);
    try {
      // Endpoint adapted for Spot Check
      const response = await axiosInstance.get(
        `/schedule-status/${companyId}/spot-check`
      );

      const rawData = response.data.data;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mappedData: ComplianceRow[] = rawData.map((item: any) => {
        const userObj = item.employeeId || item;

        return {
          _id: userObj._id,
          spotCheckRecordId: item._id !== userObj._id ? item._id : undefined,
          firstName: userObj.firstName || 'Unknown',
          lastName: userObj.lastName || '',
          email: userObj.email || '',
          scheduledDate: item.scheduledDate || null, 
        };
      });

      setEmployees(mappedData);
    } catch (error) {
      console.error('Failed to fetch Spot Check list:', error);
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
      case 'not-scheduled':
        return <Badge className="bg-gray-500 text-white">Not Scheduled</Badge>;
      case 'overdue':
        return <Badge className="bg-red-600 text-white hover:bg-red-700">Overdue</Badge>;
      case 'due-soon':
        return <Badge className="bg-amber-500 text-white hover:bg-amber-600">Due Soon</Badge>;
      case 'scheduled':
        return <Badge className="bg-blue-500 text-white">Scheduled</Badge>;
      default:
        return <Badge className="bg-gray-500 text-white">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return moment(dateString).format('DD MMM YYYY');
  };

  // --- 5. Handlers ---

  const handleUpdateClick = (
    e: React.MouseEvent,
    employee: ComplianceRow,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _currentStatus: string
  ) => {
    e.stopPropagation();

    // If missing record, redirect to profile to create first one
    if (!employee.spotCheckRecordId) {
      navigate(`/company/${id}/employee/${employee._id}`, {
        state: { activeTab: 'spotcheck' }
      });
      return;
    }

    // Otherwise open modal to Reschedule
    
  };

  const handleEmployeeClick = (employeeId: string) => {
    navigate(`/company/${id}/employee/${employeeId}`, {
      state: { activeTab: 'spotcheck' }
    });
  };

  // --- Submit Update (Reschedule) ---
//   const handleSubmitUpdate = async () => {
//     if (!selectedEmployee || !newScheduledDate || !id) return;

//     setIsSubmitting(true);
//     try {
//       const url = `/spot-check/${selectedEmployee.spotCheckRecordId}`;

//       const payload = {
//         updatedBy: user._id,
//         title: 'Spot Check Rescheduled',
//         scheduledDate: moment(newScheduledDate).toISOString(),
//         note: scheduleNote,
//         completionDate: null // Ensure it's active
//       };

//       await axiosInstance.patch(url, payload);
//       refetchStatus();
//       toast({
//         title: 'Success',
//         description: 'Spot check rescheduled successfully',
//         className: 'bg-theme text-white'
//       });

//       setSelectedEmployee(null);
//       await fetchEmployees();
//     } catch (err: any) {
//       console.error(err);
//       toast({
//         title: 'Error',
//         description: err.response?.data?.message || 'Failed to reschedule',
//         variant: 'destructive'
//       });
//     } finally {
//       setIsSubmitting(false);
//     }
//   };

  return (
    <div className="">
      <div className="space-y-3">
        {/* Header */}
        <div className="space-y-3 rounded-xl bg-white p-4 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="rounded-lg bg-teal-100 p-2">
                <ClipboardCheck className="h-6 w-6 text-teal-700" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Spot Checks Status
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
                  handleEmployeeClick
                }}
                getRowId={(emp) => emp._id}
                rowClassName="cursor-pointer transition-colors hover:bg-gray-50"
                rowProps={(emp) => ({ onClick: () => handleEmployeeClick(emp._id) })}
                placeholder={
                  employees.length === 0 ? (
                    <DataGridMessage className="py-8 text-center text-gray-500">
                      No pending spot checks found.
                    </DataGridMessage>
                  ) : null
                }
              />
            </div>
          )}
        </div>
      </div>

     
   
    </div>
  );
};

export default SpotCheckExpiryPage;