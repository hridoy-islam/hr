import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  GraduationCap, // Icon for Training context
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
import { useSelector } from 'react-redux';
import moment from '@/lib/moment-setup';

// --- Interfaces ---

interface TrainingComplianceRow {
  _id: string; // The EmployeeTraining document ID
  employeeId: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    avatar?: string;
  };
  trainingId: {
    _id: string;
    name: string;
  };
  assignedDate: string;
  expireDate: string;
  status?: string; // 'expiring' comes from backend, or we calc
}

interface TableMeta {
  formatDate: (dateString: string | null) => string;
  getStatusBadge: any;
  handleNavigateToEmployee: (employeeId: string) => void;
}

const columnHelper = createGridColumnHelper<TrainingComplianceRow, TableMeta>();

const columns = columnHelper.columns([
  columnHelper.accessor((record) => `${record.employeeId?.firstName ?? ''} ${record.employeeId?.lastName ?? ''}`.trim(), {
    id: 'employee',
    header: 'Employee',
    cell: ({ row: { original: record } }) => (
      <div className="flex flex-col">
        <span className="font-medium text-gray-900">
          {record.employeeId.firstName} {record.employeeId.lastName}
        </span>
        <span className="text-sm text-gray-500">{record.employeeId.email}</span>
      </div>
    )
  }),
  columnHelper.accessor((record) => record.trainingId?.name, {
    id: 'trainingModule',
    header: 'Training Module',
    cell: ({ row: { original: record } }) => (
      <span className="font-medium text-gray-700">
        {record.trainingId?.name || 'Unknown Training'}
      </span>
    )
  }),
  columnHelper.accessor((record) => record.expireDate, {
    id: 'expiryDate',
    header: 'Expiry Date',
    cell: ({ row: { original: record }, table }) => {
      const { formatDate } = table.options.meta!;

      return formatDate(record.expireDate);
    },
    meta: { cellClassName: 'font-medium text-gray-600' }
  }),
  columnHelper.accessor((record) => record.expireDate, {
    id: 'status',
    header: 'Status',
    cell: ({ row: { original: record }, table }) => {
      const { getStatusBadge } = table.options.meta!;

      return getStatusBadge(record.expireDate);
    }
  }),
  columnHelper.display({
    id: 'action',
    header: 'Action',
    cell: ({ row: { original: record }, table }) => {
      const { handleNavigateToEmployee } = table.options.meta!;

      return (
        <Button
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            handleNavigateToEmployee(record.employeeId._id);
          }}
          className="bg-theme hover:bg-theme/90 text-white"
        >
          Update
        </Button>
      );
    },
    meta: { headerClassName: 'text-right', cellClassName: 'text-right' }
  })
]);

const TrainingExpiryPage = () => {
  const navigate = useNavigate();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { user } = useSelector((state: any) => state.auth);
  const {id} = useParams()
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<TrainingComplianceRow[]>([]);

  // --- 1. Fetch Training Status ---
  const fetchTrainingStatus = async () => {
    const companyId = id || user?.company;
    if (!companyId) return;

    setLoading(true);
    try {
      const response = await axiosInstance.get(
        `/schedule-status/${companyId}/training`
      );

      // The backend returns a list of EmployeeTraining documents that are non-compliant
      // populated with employeeId and trainingId
      setRecords(response.data.data || []);
    } catch (error) {
      console.error('Failed to fetch Training list:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrainingStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // --- 2. Helpers ---
  
  const getStatusBadge = (expiryDate: string) => {
    const now = moment().startOf('day');
    const target = moment(expiryDate).startOf('day');
    
    // If expired
    if (now.isAfter(target)) {
      return <Badge className="bg-red-600 text-white hover:bg-red-700">Expired</Badge>;
    } 
    // If expiring soon (future date but returned by backend as 'bad')
    return <Badge className="bg-amber-500 text-white hover:bg-amber-600">Expiring Soon</Badge>;
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return moment(dateString).format('DD MMM YYYY');
  };

  // --- 3. Handlers ---

  const handleNavigateToEmployee = (employeeId: string) => {
    // Navigate to employee profile with the 'training' tab active
    navigate(`/company/${id}/employee/${employeeId}`, {
      state: { activeTab: 'training' }
    });
  };

  return (
    <div className="">
      <div className="space-y-3">
        {/* Header */}
        <div className="space-y-3 rounded-xl bg-white p-4 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="rounded-lg bg-rose-100 p-2">
                <GraduationCap className="h-6 w-6 text-rose-700" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Training Compliance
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
                data={records}
                meta={{ formatDate, getStatusBadge, handleNavigateToEmployee }}
                getRowId={(record) => record._id}
                rowClassName="cursor-pointer transition-colors hover:bg-gray-50"
                rowProps={(record) => ({
                  onClick: () => handleNavigateToEmployee(record.employeeId._id)
                })}
                placeholder={
                  records.length === 0 ? (
                    <DataGridMessage className="py-8 text-center text-gray-500">
                      All employee trainings are compliant.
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

export default TrainingExpiryPage;