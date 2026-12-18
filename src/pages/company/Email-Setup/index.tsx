import { useEffect, useState } from 'react';
import { Pen, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  createGridColumnHelper,
  DataGrid,
  useServerSort
} from '@/components/shared/data-grid';

import { useToast } from '@/components/ui/use-toast';
import axiosInstance from '@/lib/axios';
import { BlinkingDots } from '@/components/shared/blinking-dots';

import { Input } from '@/components/ui/input';
import { DynamicPagination } from '@/components/shared/DynamicPagination';
import { EmailConfigDialog } from './Components/emailConfigDialog';
import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';

interface TableMeta {
  handleEdit: (emailConfig: any) => void;
}

const columnHelper = createGridColumnHelper<Record<string, any>, TableMeta>();

const columns = columnHelper.columns([
  columnHelper.accessor((config) => config.email, {
    id: 'email',
    meta: { sortKey: 'email' },
    header: 'Email'
  }),
  columnHelper.accessor((config) => config.host, {
    id: 'host',
    meta: { sortKey: 'host' },
    header: 'Host'
  }),
  columnHelper.accessor((config) => config.port, {
    id: 'port',
    meta: { sortKey: 'port' },
    header: 'Port'
  }),
  columnHelper.accessor((config) => config.encryption, {
    id: 'encryption',
    meta: { sortKey: 'encryption' },
    header: 'Encryption'
  }),
  columnHelper.accessor((config) => config.authentication, {
    id: 'authentication',
    meta: { sortKey: 'authentication' },
    header: 'Authentication',
    cell: ({ row: { original: config } }) =>
      config.authentication ? 'True' : 'False'
  }),
  columnHelper.display({
    id: 'actions',
    header: 'Actions',
    cell: ({ row: { original: config }, table }) => {
      const { handleEdit } = table.options.meta!;

      return (
        <div className="flex flex-row items-center justify-end">
          <Button
            variant="ghost"
            size="icon"
            className="bg-theme text-white hover:bg-theme/90"
            onClick={() => handleEdit(config)}
          >
            <Pen className="h-4 w-4" />
          </Button>
        </div>
      );
    },
    meta: { headerClassName: 'w-32 text-right', cellClassName: 'text-center' }
  })
]);

export default function EmailSetup() {
  const [emailConfigs, setEmailConfigs] = useState<any>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEmailConfig, setEditingEmailConfig] = useState<any>();
  const { toast } = useToast();
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const { sort, serverSort } = useServerSort({
    columns,
    currentPage,
    totalPages,
    setCurrentPage
  });
  const [searchTerm, setSearchTerm] = useState('');
const user = useSelector((state: any) => state.auth.user);
const {id} = useParams()
  const fetchData = async (page, entriesPerPage, searchTerm = '') => {
    try {
      if (initialLoading) setInitialLoading(true);
      const response = await axiosInstance.get(`/hr/email-setup`, {
        params: {
          page,
          limit: entriesPerPage,
          sort,
           companyId:id,
          ...(searchTerm ? { searchTerm } : {})
        }
      });
      setEmailConfigs(response.data.data.result);
      setTotalPages(response.data.data.meta.totalPage);
    } catch (error) {
      console.error('Error fetching email configurations:', error);
    } finally {
      setInitialLoading(false);
    }
  };

  const handleSubmit = async (data) => {
    try {
      let response;

      if (editingEmailConfig) {
        // Update email configuration
        response = await axiosInstance.patch(
          `/hr/email-setup/${editingEmailConfig?._id}`,
          data
        );
      } else {
        // Create new email configuration
        response = await axiosInstance.post(`/hr/email-setup`,  {
        ...data,
        companyId: id
      });
      }

      // Check if the API response indicates success
      if (response.data && response.data.success === true) {
        toast({
          title: 'Email configuration updated successfully',
          className: 'bg-theme border-none text-white'
        });
      } else if (response.data && response.data.success === false) {
        toast({
          title: 'Operation failed',
          className: 'bg-red-500 border-none text-white'
        });
      } else {
        toast({
          title: 'Unexpected response. Please try again.',
          className: 'bg-red-500 border-none text-white'
        });
      }

      // Refresh data
      fetchData(currentPage, entriesPerPage);
    } catch (error) {
      toast({
        title: 'An error occurred. Please try again.',
        className: 'bg-red-500 border-none text-white'
      });
    } finally {
      setEditingEmailConfig(undefined); // Reset editing state
    }
  };

  const handleEdit = (emailConfig) => {
    setEditingEmailConfig(emailConfig);
    setDialogOpen(true);
  };

  useEffect(() => {
    fetchData(currentPage, entriesPerPage, searchTerm);
  }, [currentPage, entriesPerPage, sort]);

  const handleSearch = () => {
    fetchData(currentPage, entriesPerPage, searchTerm);
  };

  return (
    <div>
      <div className="space-y-4 rounded-md bg-white p-6 shadow-lg">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex flex-row items-center gap-4">
            <h1 className="text-2xl font-bold   text-gray-900">
              All Email Configurations
            </h1>
            <div className="flex items-center space-x-4">
              <Input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by Email"
                className="h-8 max-w-[400px]"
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
            New Email Configuration
          </Button>
        </div>

        {/* Search */}

        {/* Table */}
        <div className="overflow-x-auto">
          {initialLoading ? (
            <div className="flex justify-center py-6">
              <BlinkingDots size="large" color="bg-theme" />
            </div>
          ) : emailConfigs.length === 0 ? (
            <div className="flex justify-center py-6 text-gray-500">
              No records found.
            </div>
          ) : (
            <DataGrid
              columns={columns}
              data={emailConfigs}
              serverSort={serverSort}
              meta={{ handleEdit }}
              getRowId={(config) => config._id}
            />
          )}
        </div>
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
      </div>

      {/* Dialog */}
      <EmailConfigDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingEmailConfig(undefined);
        }}
        onSubmit={handleSubmit}
        initialData={editingEmailConfig}
      />
    </div>
  );
}
