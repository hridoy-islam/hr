import React, { useEffect, useState } from 'react';
import { Users, Pen, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  createGridColumnHelper,
  DataGrid,
  useServerSort
} from '@/components/shared/data-grid';
import axiosInstance from '@/lib/axios';
import { useToast } from '@/components/ui/use-toast';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import { Input } from '@/components/ui/input';
import { DynamicPagination } from '@/components/shared/DynamicPagination';
import { CompanyAdminDialog } from './components/CompanyAdminDialog';
import { useNavigate, useParams } from 'react-router-dom';

interface TableMeta {
  handleAccess: (user: any) => void;
  handleEdit: (user: any) => void;
}

const columnHelper = createGridColumnHelper<Record<string, any>, TableMeta>();

const columns = columnHelper.columns([
  columnHelper.accessor((user) => user.name, {
    id: 'name',
    header: 'Name',
    meta: { sortKey: 'name', cellClassName: 'font-medium text-gray-900' }
  }),
  columnHelper.accessor((user) => user.email, { id: 'email', meta: { sortKey: 'email' }, header: 'Email' }),
  columnHelper.display({
    id: 'action',
    header: 'Action',
    cell: ({ row: { original: user }, table }) => {
      const { handleAccess, handleEdit } = table.options.meta!;

      return (
        <div className="flex flex-row gap-2">
          <Button size="sm" onClick={() => handleAccess(user)}>
            Manage Access Control
          </Button>
          <Button size="sm" onClick={() => handleEdit(user)}>
            <Pen className="h-4 w-4 mr-2" /> Edit
          </Button>
        </div>
      );
    },
    meta: {
      headerClassName: 'text-right',
      cellClassName: 'text-right flex flex-row justify-end'
    }
  })
]);

export default function CompanyAdminPage() {
  const [attendees, setAttendees] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any>();
  const [initialLoading, setInitialLoading] = useState(true);
  const { toast } = useToast();
  const {id:companyId} = useParams()
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(30);
  const { sort, serverSort } = useServerSort({
    columns,
    currentPage,
    totalPages,
    setCurrentPage
  });
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate()
  const fetchData = async (page: number, limit: number, search = '') => {
    try {
      if (initialLoading) setInitialLoading(true);
      const response = await axiosInstance.get(`/users`, {
        params: {
          page,
          limit,
          sort,
          role: 'companyAdmin',
          company:companyId,
          ...(search ? { searchTerm: search } : {})
        }
      });
      setAttendees(response.data.data.result);
      setTotalPages(response.data.data.meta.totalPage);
    } catch (error) {
      console.error('Error fetching attendance users:', error);
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    fetchData(currentPage, entriesPerPage, searchTerm);
  }, [currentPage, entriesPerPage, sort]);

  const handleSearch = () => {
    fetchData(currentPage, entriesPerPage, searchTerm);
  };

  const handleEdit = (user: any) => {
    setEditingUser(user);
    setDialogOpen(true);
  };
  const handleAccess = (user: any) => {
  navigate(`${user?._id}/access-control`)
  };

  return (
    <div className="space-y-3 rounded-md bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex flex-row items-center gap-4">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <Users className="h-6 w-6" />
            Company Admin Accounts
          </h2>
          <div className="flex items-center space-x-4">
            <Input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by Name or Email"
              className="h-8 min-w-[250px]"
            />
            <Button
              onClick={handleSearch}
              size="sm"
              className="min-w-[100px] border-none bg-theme text-white hover:bg-theme/90"
            >
              Search
            </Button>
          </div>
        </div>
        <Button
          className="bg-theme text-white hover:bg-theme/90"
          size="sm"
          onClick={() => setDialogOpen(true)}
        >
          <Plus className="mr-2 h-4 w-4" />
          New Account
        </Button>
      </div>

      <div>
        {initialLoading ? (
          <div className="flex justify-center py-6">
            <BlinkingDots size="large" color="bg-theme" />
          </div>
        ) : attendees.length === 0 ? (
          <div className="flex justify-center py-6 text-gray-500">
            No records found.
          </div>
        ) : (
          <DataGrid
            columns={columns}
            data={attendees}
            serverSort={serverSort}
            meta={{ handleAccess, handleEdit }}
            getRowId={(user) => user._id}
          />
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

      <CompanyAdminDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingUser(undefined);
        }}
        initialData={editingUser}
        onSuccess={() => fetchData(currentPage, entriesPerPage)}
      />
    </div>
  );
}
