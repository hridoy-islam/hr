import { useEffect, useState } from 'react';
import { Clock, Pen, Plus, Trash } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog';
import { Switch } from '@/components/ui/switch';
import {
  createGridColumnHelper,
  DataGrid,
  useServerSort
} from '@/components/shared/data-grid';
import axiosInstance from '@/lib/axios';
import { useToast } from '@/components/ui/use-toast';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import { Input } from '@/components/ui/input';
import moment from '@/lib/moment-setup';
import { DynamicPagination } from '@/components/shared/DynamicPagination';
import { useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';

interface TableMeta {
  navigate: any;
  setShiftToDelete: React.Dispatch<React.SetStateAction<string | null>>;
  setOpenDeleteDialog: React.Dispatch<React.SetStateAction<boolean>>;
}

const columnHelper = createGridColumnHelper<Record<string, any>, TableMeta>();

const columns = columnHelper.columns([
  columnHelper.accessor((shift) => shift.name, {
    id: 'shiftName',
    meta: { sortKey: 'name' },
    header: 'Shift Name'
  }),
  columnHelper.accessor((shift) => shift.startTime, {
    id: 'startTime',
    meta: { sortKey: 'startTime' },
    header: 'Start Time'
  }),
  columnHelper.accessor((shift) => shift.endTime, {
    id: 'endTime',
    meta: { sortKey: 'endTime' },
    header: 'End Time'
  }),
  columnHelper.display({
    id: 'actions',
    header: 'Actions',
    cell: ({ row: { original: shift }, table }) => {
      const { navigate, setShiftToDelete, setOpenDeleteDialog } =
        table.options.meta!;

      return (
        <>
          <Button
            variant="ghost"
            className="h-8 w-8 bg-theme p-0 text-primary hover:bg-theme/90"
            onClick={() => navigate(`edit-shift/${shift._id}`)}
          >
            <Pen className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            className="h-8 w-8 bg-red-600 p-0 text-white hover:bg-red-600/90"
            onClick={() => {
              setShiftToDelete(shift._id);
              setOpenDeleteDialog(true);
            }}
          >
            <Trash className="h-4 w-4" />
          </Button>
        </>
      );
    },
    meta: {
      headerClassName: 'text-right',
      cellClassName: 'space-x-2 text-right'
    }
  })
]);

export default function Shift() {
  const [shifts, setShifts] = useState<any>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const { toast } = useToast();
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(100);
  const { sort, serverSort } = useServerSort({
    columns,
    currentPage,
    totalPages,
    setCurrentPage
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [shiftToDelete, setShiftToDelete] = useState<string | null>(null);
const user = useSelector((state: any) => state.auth.user);
  const {id} = useParams()
  const fetchData = async (
    page: number,
    entriesPerPage: number,
    searchTerm = ''
  ) => {
    try {
      setInitialLoading(true);
      const response = await axiosInstance.get(`/hr/shift`, {
        params: {
          page,
          limit: entriesPerPage,
          sort,
           companyId:id,
          ...(searchTerm ? { searchTerm } : {})
        }
      });
      setShifts(response.data.data.result);
      setTotalPages(response.data.data.meta.totalPage);
    } catch (error) {
      console.error('Error fetching shifts:', error);
      toast({
        title: 'Failed to fetch shifts',
        variant: 'destructive'
      });
    } finally {
      setInitialLoading(false);
    }
  };

  const handleStatusChange = async (id: string, status: boolean) => {
    try {
      await axiosInstance.patch(`/hr/shift/${id}`, {
        status: status ? 'active' : 'inactive'
      });
      toast({
        title: 'Shift status updated successfully',
        className: 'bg-green-500 text-white'
      });
      fetchData(currentPage, entriesPerPage);
    } catch (error) {
      console.error('Error updating shift status:', error);
      toast({
        title: 'Failed to update shift status',
        variant: 'destructive'
      });
    }
  };

  const handleDelete = async () => {
    if (shiftToDelete) {
      try {
        await axiosInstance.delete(`/hr/shift/${shiftToDelete}`);
        toast({
          title: 'Shift deleted successfully'
        });
        fetchData(currentPage, entriesPerPage);
        setOpenDeleteDialog(false);
      } catch (error) {
        console.error('Error deleting shift:', error);
        toast({
          title: 'Failed to delete shift',
          variant: 'destructive'
        });
      }
    }
  };

  useEffect(() => {
    fetchData(currentPage, entriesPerPage, searchTerm);
  }, [currentPage, entriesPerPage, sort]);

  const handleSearch = () => {
    fetchData(1, entriesPerPage, searchTerm);
  };

  const navigate = useNavigate();

  return (
    <div className="space-y-3 rounded-md bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex flex-row items-center gap-4 ">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <Clock className="h-6 w-6" />
            Shifts
          </h2>
          <div className="flex items-center space-x-4">
            <Input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by shift name"
              className="h-8 max-w-[400px]"
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
            <Button
              onClick={handleSearch}
              size="sm"
              className="min-w-[100px] bg-theme text-white hover:bg-theme/90"
            >
              Search
            </Button>
          </div>
        </div>
        <Button
          className="bg-theme text-white hover:bg-theme/90"
          size={'sm'}
          onClick={() => navigate(`/company/${id}/shift/create-shift`)}
        >
          <Plus className="mr-2 h-4 w-4" />
          New Shift
        </Button>
      </div>

      <div className="">
        {initialLoading ? (
          <div className="flex justify-center py-6">
            <BlinkingDots size="large" color="bg-theme" />
          </div>
        ) : shifts.length === 0 ? (
          <div className="flex justify-center py-6 text-gray-500">
            No shifts found.
          </div>
        ) : (
          <>
            <DataGrid
              columns={columns}
              data={shifts}
              serverSort={serverSort}
              meta={{ navigate, setShiftToDelete, setOpenDeleteDialog }}
              getRowId={(shift) => shift._id}
            />

            {totalPages > 1 && (
              <>
                <DynamicPagination
                  pageSize={entriesPerPage}
                  setPageSize={setEntriesPerPage}
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                />
              </>
            )}
          </>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={openDeleteDialog} onOpenChange={setOpenDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the
              shift.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-700 text-white hover:bg-red-600"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
