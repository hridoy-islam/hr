import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ClipboardCheck,
  AlertCircle,
  Calendar,
  CheckCircle2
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
import { useSelector } from 'react-redux';
import moment from '@/lib/moment-setup';

// --- Interfaces ---

interface QAComplianceRow {
  _id: string; // User ID
  firstName: string;
  lastName: string;
  email: string;
  scheduledDate: string | null;
  // Status comes from the backend logic (missing, overdue, due-soon, scheduled)
  status: 'not-scheduled' | 'overdue' | 'due-soon' | 'scheduled';
}

interface TableMeta {
  formatDate: any;
  getStatusBadge: any;
  handleEmployeeClick: (employeeId: string) => void;
}

const columnHelper = createGridColumnHelper<QAComplianceRow, TableMeta>();

const columns = columnHelper.columns([
  columnHelper.accessor((emp) => `${emp.firstName ?? ''} ${emp.lastName ?? ''}`.trim(), {
    id: 'employee',
    header: 'Employee',
    cell: ({ row: { original: emp } }) => (
      <div className="flex flex-col">
        <span className="font-medium text-gray-900">
          {emp.firstName} {emp.lastName}
        </span>
        <span className="text-sm text-gray-500">{emp.email}</span>
      </div>
    ),
    meta: { headerClassName: 'font-semibold text-gray-900' }
  }),
  columnHelper.accessor((emp) => emp.scheduledDate, {
    id: 'scheduledDate',
    header: 'Scheduled Date',
    cell: ({ row: { original: emp }, table }) => {
      const { formatDate } = table.options.meta!;

      return (
        <div className="flex items-center gap-2 text-gray-700">
          <Calendar className="h-4 w-4 text-gray-400" />
          {formatDate(emp.scheduledDate)}
        </div>
      );
    },
    meta: { headerClassName: 'font-semibold text-gray-900' }
  }),
  columnHelper.accessor((emp) => emp.status, {
    id: 'status',
    header: 'Status',
    cell: ({ row: { original: emp }, table }) => {
      const { getStatusBadge } = table.options.meta!;

      return getStatusBadge(emp.status);
    },
    meta: { headerClassName: 'font-semibold text-gray-900' }
  }),
  columnHelper.display({
    id: 'action',
    header: 'Action',
    cell: ({ row: { original: emp }, table }) => {
      const { handleEmployeeClick } = table.options.meta!;

      return (
        <Button
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            handleEmployeeClick(emp._id);
          }}
          className="bg-theme text-white hover:bg-theme/90"
        >
          Manage
        </Button>
      );
    },
    meta: {
      headerClassName: 'text-right font-semibold text-gray-900',
      cellClassName: 'text-right'
    }
  })
]);

const QAExpiryPage = () => {
  const navigate = useNavigate();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { user } = useSelector((state: any) => state.auth);
  const {id} = useParams()
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<QAComplianceRow[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;

      try {
        setLoading(true);
        // Fetch from the QA status endpoint (you'll need to ensure this route exists in your backend)
        const response = await axiosInstance.get(
          `/schedule-status/${id}/qa`
        );

        // Map backend response
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const employees = response.data.data.map((item: any) => ({
          _id: item.employeeId._id,
          firstName: item.employeeId.firstName,
          lastName: item.employeeId.lastName,
          email: item.employeeId.email,
          scheduledDate: item.scheduledDate || null,
          status: item.status || 'not-scheduled'
        }));

        setData(employees);
      } catch (error) {
        console.error('Error fetching QA status:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const handleBack = () => {
    navigate(-1);
  };

  const handleEmployeeClick = (employeeId: string) => {
    navigate(`/company/${id}/employee/${employeeId}`, {
      state: { activeTab: 'qa' }
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'overdue':
        return (
          <Badge className="border-red-200 bg-red-100 text-red-800 hover:bg-red-100">
            <AlertCircle className="mr-1 h-3 w-3" />
            Overdue
          </Badge>
        );
      case 'due-soon':
        return (
          <Badge className="border-amber-200 bg-amber-100 text-amber-800 hover:bg-amber-100">
            <Calendar className="mr-1 h-3 w-3" />
            Due Soon
          </Badge>
        );
      case 'not-scheduled':
      case 'missing':
        return (
          <Badge variant="outline" className="border-gray-300 text-gray-600">
            Not Scheduled
          </Badge>
        );
      case 'scheduled':
        return (
          <Badge className="border-blue-200 bg-blue-100 text-blue-800 hover:bg-blue-100">
            Scheduled
          </Badge>
        );
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString)
      return <span className="italic text-gray-400">Not Set</span>;
    return moment(dateString).format('DD MMM YYYY');
  };

  return (
    <div className="">
      {/* Header */}

      {/* Content */}
      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-gray-900">
              <ClipboardCheck className="h-6 w-6 text-theme" />
              QA Check Status
            </h1>
          </div>
          <Button size="sm" onClick={handleBack}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            back
          </Button>
        </div>
        <div className="">
          {loading ? (
            <div className="flex h-64 items-center justify-center">
              <BlinkingDots size="large" color="bg-theme" />
            </div>
          ) : (
            <div className="">
              <DataGrid
                columns={columns}
                data={data}
                meta={{ formatDate, getStatusBadge, handleEmployeeClick }}
                getRowId={(emp) => emp._id}
                rowClassName="cursor-pointer transition-colors hover:bg-gray-50"
                rowProps={(emp) => ({ onClick: () => handleEmployeeClick(emp._id) })}
                placeholder={
                  data.length === 0 ? (
                    <DataGridMessage className="h-32 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-gray-500">
                        <CheckCircle2 className="h-8 w-8 text-green-500/50" />
                        <p>All employees are compliant with QA checks.</p>
                      </div>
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

export default QAExpiryPage;
