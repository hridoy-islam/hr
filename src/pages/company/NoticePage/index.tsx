import { useEffect, useState } from 'react';
import { Pen, Plus, Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  createGridColumnHelper,
  DataGrid,
  useServerSort
} from '@/components/shared/data-grid';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import axiosInstance from '@/lib/axios';
import { useToast } from '@/components/ui/use-toast';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import moment from '@/lib/moment-setup';
import { DynamicPagination } from '@/components/shared/DynamicPagination';
import Select from 'react-select';

import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { NoticeDialog } from './components/NoticeDialog';
import { useParams } from 'react-router-dom';

interface TableMeta {
  handleViewDocument: (url: string) => void;
  handleEdit: (notice: any) => void;
}

const columnHelper = createGridColumnHelper<Record<string, any>, TableMeta>();

const columns = columnHelper.columns([
  columnHelper.accessor((n) => n.noticeType, {
    id: 'noticeType',
    meta: { sortKey: 'noticeType' },
    header: 'Notice Type',
    cell: ({ row: { original: n } }) =>
      n.noticeType.charAt(0).toUpperCase() + n.noticeType.slice(1)
  }),
  columnHelper.accessor((n) => n.noticeDescription, {
    id: 'noticeDescription',
    header: 'Notice Description',
    meta: { sortKey: 'noticeDescription', headerClassName: 'w-[30%]' }
  }),
  columnHelper.accessor((n) => n.noticeDate, {
    id: 'noticeDate',
    meta: { sortKey: 'noticeDate' },
    header: 'Notice Date',
    cell: ({ row: { original: n } }) =>
      moment(n.noticeDate).format('MMMM Do YYYY')
  }),
  columnHelper.accessor((n) => `${n.noticeBy?.firstName ?? ''} ${n.noticeBy?.lastName ?? ''}`.trim(), {
    id: 'noticeBy',
    meta: { sortKey: 'noticeBy.firstName,noticeBy.lastName' },
    header: 'Notice By',
    cell: ({ row: { original: n } }) =>
      n.noticeBy?.firstName || n.noticeBy?.lastName
        ? `${n.noticeBy?.firstName ?? ''} ${n.noticeBy?.lastName ?? ''}`.trim()
        : n.noticeBy?.name
  }),
  columnHelper.accessor((n) => n.department?.[0]?.departmentName, {
    id: 'department',
    meta: { sortKey: 'department.departmentName' },
    header: 'Department',
    cell: ({ row: { original: n } }) =>
      n.department?.map((d: any) => d.departmentName).join(', ') || '-'
  }),
  columnHelper.accessor((n) => n.designation?.[0]?.title, {
    id: 'designation',
    meta: { sortKey: 'designation.title' },
    header: 'Designation',
    cell: ({ row: { original: n } }) =>
      n.designation?.map((d: any) => d.title).join(', ') || '-'
  }),
  columnHelper.accessor((n) => n.users?.[0]?.firstName, {
    id: 'users',
    meta: { sortKey: 'users.firstName' },
    header: 'Users',
    cell: ({ row: { original: n } }) =>
      n.users?.map((u: any) => `${u.firstName} ${u.lastName}`).join(', ') || '-'
  }),
  columnHelper.display({
    id: 'documents',
    header: 'Documents',
    cell: ({ row: { original: n }, table }) => {
      const { handleViewDocument } = table.options.meta!;

      return n.documents && n.documents.length > 0 ? (
        n.documents.length === 1 ? (
          <Button
            size={'sm'}
            onClick={() => handleViewDocument(n.documents[0])}
          >
            Document
          </Button>
        ) : (
          <div className="flex flex-wrap gap-2">
            {n.documents.map((docUrl: string, idx: number) => (
              <Button
                size={'sm'}
                key={idx}
                onClick={() => handleViewDocument(docUrl)}
              >
                Document {idx + 1}
              </Button>
            ))}
          </div>
        )
      ) : (
        '-'
      );
    }
  }),
  columnHelper.display({
    id: 'actions',
    header: 'Actions',
    cell: ({ row: { original: n }, table }) => {
      const { handleEdit } = table.options.meta!;

      return (
        <Button
          variant="ghost"
          className="border-none bg-theme text-white hover:bg-theme/90"
          size="icon"
          onClick={() => handleEdit(n)}
        >
          <Pen className="h-4 w-4" />
        </Button>
      );
    },
    meta: { headerClassName: 'w-32 text-center', cellClassName: 'text-center' }
  })
]);

export default function CompanyNoticeBoard() {
  const [notice, setNotice] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<any>();
  const [initialLoading, setInitialLoading] = useState(true);
  const { toast } = useToast();
  const { id: companyId } = useParams();
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(100);
  const { sort, serverSort } = useServerSort({
    columns,
    currentPage,
    totalPages,
    setCurrentPage
  });

  // Date picker
  const [dateRange, setDateRange] = useState<(Date | null)[]>([null, null]);
  const [startDate, endDate] = dateRange;

  // Filter states
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);

  const [selectedDepartments, setSelectedDepartments] = useState<any[]>([]);
  const [selectedDesignations, setSelectedDesignations] = useState<any[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<any[]>([]);

  // Preview Dialog State
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleViewDocument = (url: string) => {
    setPreviewUrl(url);
    setIsPreviewDialogOpen(true);
  };

  // Robust Force Download Mechanism
  const handleForceDownload = async (url: string) => {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Network response was not ok");
      
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;

      let fileName = url.split('/').pop() || 'document_download';
      fileName = fileName.split('?')[0];

      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error('Blob fetch failed, falling back to direct anchor download', error);
      const fallbackLink = document.createElement('a');
      fallbackLink.href = url;
      fallbackLink.setAttribute('download', '');
      fallbackLink.setAttribute('target', '_blank');
      document.body.appendChild(fallbackLink);
      fallbackLink.click();
      document.body.removeChild(fallbackLink);
    }
  };

  // Helper to render appropriate viewer inside dialog
  const renderPreviewContent = () => {
    if (!previewUrl) return null;

    const lowerUrl = previewUrl.toLowerCase();
    const isImage = lowerUrl.match(/\.(jpeg|jpg|gif|png|webp)(\?.*)?$/) != null;
    const isPdf = lowerUrl.match(/\.(pdf)(\?.*)?$/) != null;
    const isWord = lowerUrl.match(/\.(docx|doc)(\?.*)?$/) != null;

    if (isImage) {
      return (
        <img 
          src={previewUrl} 
          alt="Document Preview" 
          className="max-h-full max-w-full object-contain rounded-md shadow-sm" 
        />
      );
    }

    if (isWord) {
      // Encodes the document's cloud URL into Microsoft's official high-fidelity web viewer iframe format
      const officeViewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(previewUrl)}`;
      return (
        <iframe 
          src={officeViewerUrl} 
          className="w-full h-full border-0 rounded-md shadow-sm" 
          title="Word Document Preview" 
        />
      );
    }

    if (isPdf) {
      return (
        <iframe 
          src={`${previewUrl}#toolbar=0&navpanes=0&scrollbar=0`} 
          className="w-full h-full border-0 rounded-md shadow-sm" 
          title="PDF Preview" 
        />
      );
    }

    return (
      <div className="flex flex-col items-center justify-center text-center p-8 bg-white rounded-lg shadow-sm border border-gray-200">
        <FileText className="h-16 w-16 text-gray-400 mb-4" />
        <h3 className="text-lg font-medium text-gray-900">Preview not available</h3>
        <p className="text-sm text-gray-500 mt-2 mb-6">
          This file format cannot be safely previewed in the browser.
        </p>
        <Button onClick={() => handleForceDownload(previewUrl)} className="bg-theme hover:bg-theme/90 text-white">
          <Download className="mr-2 h-4 w-4" /> Download to View
        </Button>
      </div>
    );
  };

  // Fetch filter options
  useEffect(() => {
    const fetchFilters = async () => {
      try {
        const [deptRes, desigRes, userRes] = await Promise.all([
          axiosInstance.get(`/hr/department?companyId=${companyId}&limit=all`),
          axiosInstance.get(`/hr/designation?companyId=${companyId}&limit=all`),
          axiosInstance.get(
            `/users?company=${companyId}&limit=all&status=active`
          )
        ]);
        setDepartments(deptRes.data.data.result);
        setDesignations(desigRes.data.data.result);
        setUsers(userRes.data.data.result);
      } catch (err) {
        console.error('Error fetching filters', err);
      }
    };
    fetchFilters();
  }, []);

  const fetchData = async (
    page: number,
    entries: number,
    startStr?: string | null,
    endStr?: string | null,
    departmentIds?: string[],
    designationIds?: string[],
    userIds?: string[]
  ) => {
    try {
      setInitialLoading(true);
      const response = await axiosInstance.get(
        `/hr/notice?companyId=${companyId}`,
        {
          params: {
            page,
            limit: entries,
            sort,
            ...(startStr && { startDate: startStr }),
            ...(endStr && { endDate: endStr }),
            ...(departmentIds?.length && {
              department: departmentIds.join(',')
            }),
            ...(designationIds?.length && {
              designation: designationIds.join(',')
            }),
            ...(userIds?.length && { users: userIds.join(',') })
          }
        }
      );
      setNotice(response.data.data.result);
      setTotalPages(response.data.data.meta.totalPage);
    } catch (error) {
      console.error('Error fetching Notice:', error);
    } finally {
      setInitialLoading(false);
    }
  };

  const handleSubmit = async (data: any) => {
    try {
      let response;
      if (editingNotice) {
        response = await axiosInstance.patch(
          `/hr/notice/${editingNotice?._id}`,
          data
        );
      } else {
        response = await axiosInstance.post(`/hr/notice`, data);
      }

      if (response.data && response.data.success) {
        toast({
          title: response.data.message || 'Record Updated successfully',
          className: 'bg-theme border-none text-white'
        });
      } else {
        toast({
          title: response.data.message || 'Operation failed',
          className: 'bg-red-500 border-none text-white'
        });
      }
      handleSearch();
      setEditingNotice(undefined);
    } catch (error) {
      toast({
        title: 'An error occurred. Please try again.',
        className: 'bg-red-500 border-none text-white'
      });
    }
  };

  const handleStatusChange = async (id: string, status: boolean) => {
    try {
      const updatedStatus = status ? 'active' : 'inactive';
      await axiosInstance.patch(`/hr/notice/${id}`, { status: updatedStatus });
      toast({
        title: 'Record updated successfully',
        className: 'bg-green-500 border-none text-white'
      });
      handleSearch();
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const handleEdit = (notice: any) => {
    setEditingNotice(notice);
    setDialogOpen(true);
  };

  const handleSearch = () => {
    const formatDateString = (date: Date | null) => {
      if (!date) return undefined;
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const formattedStart = formatDateString(startDate);
    const formattedEnd = formatDateString(endDate);

    fetchData(
      currentPage,
      entriesPerPage,
      formattedStart,
      formattedEnd,
      selectedDepartments.map((d) => d.value),
      selectedDesignations.map((d) => d.value),
      selectedUsers.map((d) => d.value)
    );
  };

  useEffect(() => {
    handleSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    currentPage,
    entriesPerPage,
    sort,
    selectedDepartments,
    selectedDesignations,
    selectedUsers,
    startDate,
    endDate
  ]);

  return (
    <div className="space-y-3 rounded-md bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          All Notice
        </h2>
        <Button
          className="bg-theme text-white hover:bg-theme/90"
          size={'sm'}
          onClick={() => setDialogOpen(true)}
        >
          <Plus className="mr-2 h-4 w-4" /> New Notice
        </Button>
      </div>

      <div className="">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-64">
            <label className="mb-1 block text-sm font-medium">Department</label>
            <Select
              isMulti
              options={departments.map((d) => ({
                value: d._id,
                label: d.departmentName
              }))}
              menuPortalTarget={document.body}
              menuPosition="fixed"
              styles={{
                menuPortal: (base) => ({ ...base, zIndex: 9999 })
              }}
              className="react-select-container"
              classNamePrefix="react-select"
              value={selectedDepartments}
              onChange={(val) => setSelectedDepartments(val as any)}
            />
          </div>

          <div className="w-64">
            <label className="mb-1 block text-sm font-medium">
              Designation
            </label>
            <Select
              isMulti
              options={designations.map((d) => ({
                value: d._id,
                label: d.title
              }))}
              menuPortalTarget={document.body}
              menuPosition="fixed"
              styles={{
                menuPortal: (base) => ({ ...base, zIndex: 9999 })
              }}
              className="react-select-container"
              classNamePrefix="react-select"
              value={selectedDesignations}
              onChange={(val) => setSelectedDesignations(val as any)}
            />
          </div>

          <div className="w-64">
            <label className="mb-1 block text-sm font-medium">Users</label>
            <Select
              isMulti
              options={users.map((u) => ({
                value: u._id,
                label: `${u.firstName} ${u.lastName}`
              }))}
              menuPortalTarget={document.body}
              menuPosition="fixed"
              styles={{
                menuPortal: (base) => ({ ...base, zIndex: 9999 })
              }}
              className="react-select-container"
              classNamePrefix="react-select"
              value={selectedUsers}
              onChange={(val) => setSelectedUsers(val as any)}
            />
          </div>

          <div className="w-64">
            <label className="mb-1 block text-sm font-medium">
              Filter By Date
            </label>
            <DatePicker
              selectsRange={true}
              startDate={startDate}
              endDate={endDate}
              onChange={(update) => {
                setDateRange(update);
              }}
              popperClassName="z-[99999]"
              dateFormat={'dd-MM-yyyy'}
              portalId="root-portal"
              isClearable={true}
              placeholderText="Select Date Range"
              wrapperClassName="w-full"
              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Table */}
        <div className="py-4">
          {initialLoading ? (
            <div className="flex justify-center py-6">
              <BlinkingDots size="large" color="bg-theme" />
            </div>
          ) : notice.length === 0 ? (
            <div className="flex justify-center py-6 text-gray-500">
              No records found.
            </div>
          ) : (
            <DataGrid
              columns={columns}
              data={notice}
              serverSort={serverSort}
              meta={{ handleViewDocument, handleEdit }}
              getRowId={(n) => n._id}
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
      </div>
      <NoticeDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingNotice(undefined);
        }}
        onSubmit={handleSubmit}
        initialData={editingNotice}
      />

      {/* --- Preview Dialog --- */}
      <Dialog open={isPreviewDialogOpen} onOpenChange={setIsPreviewDialogOpen}>
        <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0 gap-0 overflow-hidden sm:rounded-xl">
          <div className="flex items-center justify-between border-b px-6 py-4 bg-white z-10">
            <div>
              <DialogTitle className="text-lg font-semibold text-gray-900">Document Preview</DialogTitle>
              <DialogDescription className="mt-1 text-xs text-gray-500 truncate max-w-sm">
                {previewUrl?.split('/').pop()?.split('?')[0] || 'Unknown Document'}
              </DialogDescription>
            </div>
            <div className="flex items-center gap-3">
              <Button
                onClick={() => previewUrl && handleForceDownload(previewUrl)}
                className="bg-theme text-white hover:bg-theme/90 shadow-sm"
                size="sm"
              >
                <Download className="mr-2 h-4 w-4" /> Download
              </Button>
              <Button size="sm" variant={'outline'} onClick={() => setIsPreviewDialogOpen(false)}>
                Close
              </Button>
            </div>
          </div>
          
          <div className="flex-1 bg-gray-100 p-4 flex flex-col items-center justify-center overflow-auto relative">
            {renderPreviewContent()}
          </div>
        </DialogContent>
      </Dialog> 
    </div>
  );
}