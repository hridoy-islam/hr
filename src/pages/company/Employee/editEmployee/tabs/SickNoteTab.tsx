import React, { useState, useRef, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axiosInstance from '@/lib/axios';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import {
  Trash2,
  Plus,
  Upload,
  FileText,
  Loader2,
  CheckCircle,
  AlertCircle,
  Pencil,
  X,
  Calendar,
  CalendarIcon,
  Download, // Added for preview actions
  Eye
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription, // Added for snippet layout context
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  createGridColumnHelper,
  DataGrid,
  useServerSort
} from '@/components/shared/data-grid';
import moment from '@/lib/moment-setup';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import { DynamicPagination } from '@/components/shared/DynamicPagination';

// --- Interfaces ---
interface TSickNote {
  _id: string;
  note: string;
  startDate: string;
  endDate: string;
  employeeId: string;
  companyId: string;
  documents: string[];
  status: 'active' | 'inactive';
  createdAt?: string;
  updatedAt?: string;
}

// Extract actual filename, stripping the timestamp prefix
const getFileNameFromUrl = (url: string) => {
  if (!url) return 'Document';
  try {
    const decoded = decodeURIComponent(url);
    const parts = decoded.split('/');
    const filenameWithPrefix = parts[parts.length - 1];
    // Regex matches numbers followed by a hyphen (e.g. 1777724870607-Payroll.pdf)
    const match = filenameWithPrefix.match(/^\d+-(.+)$/);
    return match ? match[1] : filenameWithPrefix;
  } catch (e) {
    return 'Document';
  }
};

interface TableMeta {
  handleViewDocument: (url: string) => void;
  handleOpenEdit: (record: TSickNote) => void;
}

const columnHelper = createGridColumnHelper<TSickNote, TableMeta>();

const columns = columnHelper.columns([
  columnHelper.accessor((noteRecord) => noteRecord.note, {
    id: 'sicknessNote',
    header: 'Sickness Note',
    cell: ({ row: { original: noteRecord } }) => (
      <span
        className="line-clamp-2 font-medium text-gray-900"
        title={noteRecord.note}
      >
        {noteRecord.note}
      </span>
    ),
    meta: { sortKey: 'note', headerClassName: 'w-[30%] font-semibold text-gray-900' }
  }),
  columnHelper.accessor((noteRecord) => noteRecord.startDate, {
    id: 'startDate',
    header: 'Start Date',
    cell: ({ row: { original: noteRecord } }) => (
      <div className="flex flex-col text-sm text-gray-800">
        {moment(noteRecord.startDate).format('DD MMM, YYYY')}
      </div>
    ),
    meta: { sortKey: 'startDate', headerClassName: 'w-[20%] font-semibold text-gray-900' }
  }),
  columnHelper.accessor((noteRecord) => noteRecord.endDate, {
    id: 'endDate',
    header: 'End Date',
    cell: ({ row: { original: noteRecord } }) => (
      <div className="flex flex-col text-sm text-gray-800">
        {moment(noteRecord.endDate).format('DD MMM, YYYY')}
      </div>
    ),
    meta: { sortKey: 'endDate', headerClassName: 'w-[20%] font-semibold text-gray-900' }
  }),
  columnHelper.display({
    id: 'attachments',
    header: 'Attachments',
    cell: ({ row: { original: noteRecord }, table }) => {
      const { handleViewDocument } = table.options.meta!;

      return noteRecord.documents && noteRecord.documents.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {noteRecord.documents.map((docUrl, index) => (
            <button
              key={index}
              type="button"
              onClick={() => handleViewDocument(docUrl)}
              className="inline-flex max-w-[150px] items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 text-left"
              title={getFileNameFromUrl(docUrl)}
            >
              <FileText className="h-3 w-3 shrink-0" />
              <span className="truncate">{getFileNameFromUrl(docUrl)}</span>
            </button>
          ))}
        </div>
      ) : (
        <span className="text-sm text-gray-400">—</span>
      );
    },
    meta: { headerClassName: 'w-[20%] font-semibold text-gray-900' }
  }),
  columnHelper.display({
    id: 'actions',
    header: 'Actions',
    cell: ({ row: { original: noteRecord }, table }) => {
      const { handleOpenEdit } = table.options.meta!;

      return (
        <div className="flex justify-end gap-2">
          <Button
            size="icon"
            onClick={() => handleOpenEdit(noteRecord)}
            title="Edit Note"
          >
            <Pencil className="h-4 w-4" />
          </Button>
        </div>
      );
    },
    meta: {
      headerClassName: 'text-right font-semibold text-gray-900',
      cellClassName: 'text-right'
    }
  })
]);

export default function SickNoteTab() {
  const { id, eid } = useParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- State ---
  const [sickNotes, setSickNotes] = useState<TSickNote[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Dialog & Form State
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<TSickNote | null>(null);

  const [note, setNote] = useState('');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);

  // Preview Dialog State
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // File Upload State (Multiple)
  const [uploadedDocs, setUploadedDocs] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(50);
  const { sort, serverSort } = useServerSort({
    columns,
    currentPage,
    totalPages,
    setCurrentPage
  });

  // --- Data Fetching ---
  const fetchSickNotes = async (page: number, entriesPerPage: number) => {
    if (!eid) return;
    try {
      setIsLoading(true);
      const res = await axiosInstance.get(`/sick-note?employeeId=${eid}`, {
        params: {
          page,
          limit: entriesPerPage,
          sort,
          companyId: id
        }
      });
      setTotalPages(res.data.data.meta.totalPage);
      setSickNotes(res.data?.data?.result || []);
    } catch (error) {
      console.error('Failed to fetch sick notes', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSickNotes(currentPage, entriesPerPage);
  }, [eid, currentPage, entriesPerPage, sort]);

  // --- Handlers ---
  const handleOpenCreate = () => {
    setEditingNote(null);
    setNote('');
    setStartDate(null);
    setEndDate(null);
    setUploadedDocs([]);
    setUploadError(null);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (record: TSickNote) => {
    setEditingNote(record);
    setNote(record.note);
    setStartDate(record.startDate ? new Date(record.startDate) : null);
    setEndDate(record.endDate ? new Date(record.endDate) : null);
    setUploadedDocs(record.documents || []);
    setUploadError(null);
    setIsDialogOpen(true);
  };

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

  const handleMultipleFilesUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files || []);
    if (!eid || files.length === 0) return;

    // Validate file sizes (20MB limit per file)
    const oversizedFiles = files.filter((f) => f.size > 20 * 1024 * 1024);
    if (oversizedFiles.length > 0) {
      setUploadError('One or more files exceed the 20MB limit.');
      return;
    }

    setUploadError(null);
    setIsUploading(true);

    try {
      const uploadPromises = files.map(async (file) => {
        const formData = new FormData();
        formData.append('entityId', eid);
        formData.append('file_type', 'sickNoteDoc');
        formData.append('file', file);

        const res = await axiosInstance.post('/documents', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        return res.data?.data?.fileUrl;
      });

      const urls = await Promise.all(uploadPromises);
      const validUrls = urls.filter(Boolean) as string[];

      setUploadedDocs((prev) => [...prev, ...validUrls]);
    } catch (err) {
      console.error('Upload failed:', err);
      setUploadError('Failed to upload some documents. Please try again.');
    } finally {
      setIsUploading(false);
      // Reset input so the same files can be selected again if removed
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeDocument = (indexToRemove: number) => {
    setUploadedDocs((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!eid || !note.trim() || !startDate || !endDate) {
      setUploadError('Please fill in all required fields.');
      return;
    }

    // Basic date validation
    if (moment(endDate).isBefore(moment(startDate))) {
      setUploadError('End date cannot be before start date.');
      return;
    }

    setIsSubmitting(true);
    setUploadError(null);

    try {
      const payload = {
        employeeId: eid,
        companyId: id,
        note: note.trim(),
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        documents: uploadedDocs
      };

      if (editingNote) {
        await axiosInstance.patch(`/sick-note/${editingNote._id}`, payload);
      } else {
        await axiosInstance.post('/sick-note', payload);
      }

      setIsDialogOpen(false);
      fetchSickNotes(currentPage, entriesPerPage);
    } catch (error) {
      console.error('Failed to save sick note:', error);
      setUploadError('Failed to save sick note details.');
    } finally {
      setIsSubmitting(false);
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

  return (
    <div className="w-full space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="text-2xl font-bold tracking-tight text-gray-900">
            Sick Notes
          </h3>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            {/* <Button
              onClick={handleOpenCreate}
              className="bg-theme text-white shadow-sm hover:bg-theme/90"
            >
              <Plus className="mr-2 h-4 w-4" /> Add Sick Note
            </Button> */}
          </DialogTrigger>

          <DialogContent className="max-h-[90vh] overflow-y-auto border-none sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>
                {editingNote ? 'Edit Sick Note' : 'Record Sick Note'}
              </DialogTitle>
              {/* <DialogDescription>
                Provide details and dates of the sickness absence, and attach
                any relevant medical documents.
              </DialogDescription> */}
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-5 py-4">
              {/* Note Field */}
              <div className="space-y-2">
                <Label htmlFor="sick-note">
                  Sickness Note <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="sick-note"
                  placeholder="Describe the reason for the sick leave..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="h-20 resize-none bg-gray-50 text-sm"
                  rows={4}
                  required
                />
              </div>
              {/* Dates Row with React DatePicker */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>
                    Start Date <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative w-full">
                    <DatePicker
                      selected={startDate}
                      onChange={(date) => setStartDate(date)}
                      selectsStart
                      startDate={startDate}
                      endDate={endDate}
                      dateFormat="dd MMM yyyy"
                      placeholderText="Select start date"
                      className="flex h-10 w-full rounded-md border border-gray-400 bg-gray-50 px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      required
                      wrapperClassName="w-full"
                      preventOpenOnFocus
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>
                    End Date <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative w-full">
                    <DatePicker
                      selected={endDate}
                      onChange={(date) => setEndDate(date)}
                      selectsEnd
                      startDate={startDate}
                      endDate={endDate}
                      // minDate={startDate || undefined}
                      dateFormat="dd MMM yyyy"
                      placeholderText="Select end date"
                      className="flex h-10 w-full rounded-md border border-gray-400 bg-gray-50 px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      required
                      wrapperClassName="w-full"
                      preventOpenOnFocus
                    />
                  </div>
                </div>
              </div>

              {/* Multiple Document Upload */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Supporting Documents</Label>
                  <span className="text-xs text-gray-400">
                    Optional (Max 20MB each)
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={handleMultipleFilesUpload}
                  className="hidden"
                  disabled={isUploading}
                />

                <div
                  onClick={() => !isUploading && fileInputRef.current?.click()}
                  className={`relative flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors
                    ${isUploading ? 'cursor-wait border-blue-300 bg-blue-50' : 'border-gray-200 bg-gray-50 hover:border-gray-400 hover:bg-gray-100'}`}
                >
                  {isUploading ? (
                    <div className="flex flex-col items-center gap-2">
                      <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                      <p className="text-sm font-medium text-blue-700">
                        Uploading files...
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <div className="rounded-full bg-white p-2 shadow-sm">
                        <Upload className="h-5 w-5 text-gray-400" />
                      </div>
                      <div className="text-sm text-gray-600">
                        <span className="font-semibold text-theme">
                          Click to select multiple files
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Uploaded Documents List */}
                {uploadedDocs.length > 0 && (
                  <div className="mt-3 space-y-2">
                    <Label className="text-xs uppercase tracking-wider text-gray-500">
                      Attached Files ({uploadedDocs.length})
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      {uploadedDocs.map((docUrl, index) => (
                        <div
                          key={index}
                          className="flex items-center gap-2 rounded-md border border-gray-200 bg-white px-3 py-1.5 shadow-sm"
                        >
                          <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
                          <button
                            type="button"
                            onClick={() => handleViewDocument(docUrl)}
                            className="max-w-[150px] truncate text-xs font-medium text-gray-700 hover:underline text-left"
                            title={getFileNameFromUrl(docUrl)}
                          >
                            {getFileNameFromUrl(docUrl)}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeDocument(index);
                            }}
                            className="ml-1 rounded-full p-0.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {uploadError && (
                  <p className="flex items-center gap-2 text-sm text-red-600">
                    <AlertCircle className="h-4 w-4" /> {uploadError}
                  </p>
                )}
              </div>

              <DialogFooter className="flex gap-2 pt-2">
                <Button
                  type="button"
                  className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                  onClick={() => setIsDialogOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-theme text-white hover:bg-theme/90"
                  disabled={isSubmitting || isUploading}
                >
                  {isSubmitting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    'Save Sick Note'
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Table Section */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex h-40 items-center justify-center">
            <BlinkingDots size="large" color="bg-theme" />
          </div>
        ) : sickNotes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="rounded-full bg-gray-50 p-4">
              <Calendar className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="mt-2 text-sm font-semibold text-gray-900">
              No sick notes recorded
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              Add a sick note when an employee is absent due to illness.
            </p>
          </div>
        ) : (
          <DataGrid
            columns={columns}
            data={sickNotes}
            serverSort={serverSort}
            meta={{ handleViewDocument, handleOpenEdit }}
            getRowId={(noteRecord) => noteRecord._id}
            rowClassName="hover:bg-gray-50"
            headerClassName="bg-gray-50"
          />
        )}

        {totalPages > 1 && (
          <div className="p-2">
            <DynamicPagination
              pageSize={entriesPerPage}
              setPageSize={setEntriesPerPage}
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </div>
        )}
      </div>

      {/* Document Preview Dialog Component */}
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