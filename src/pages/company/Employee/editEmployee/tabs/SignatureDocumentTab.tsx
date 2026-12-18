import type React from 'react';
import { useEffect, useState } from 'react';
import {
  FileText,
  Eye,
  FileSignature,
  CheckCircle2,
  Clock,
  Loader2,
  Mail
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import axiosInstance from '@/lib/axios';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { useToast } from '@/components/ui/use-toast';
import {
  createGridColumnHelper,
  DataGrid,
  DataGridMessage,
  useServerSort
} from '@/components/shared/data-grid';
import moment from '@/lib/moment-setup';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import { DynamicPagination } from '@/components/shared/DynamicPagination';

interface SignatureDoc {
  _id: string;
  content: string;
  document: string;
  employeeId: any; 
  companyId: string;
  approverIds?: any[]; 
  signedBy?: any[]; 
  envelopeId?: string | null;
  signedDocument?: string;
  status: 'pending' | 'submitted' | 'forwarded' | 'completed' | 'rejected';
  submittedAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface TableMeta {
  eid: string | undefined;
  handleSignDocument: (signatureDocId: string) => Promise<void>;
  signingDocId: string | null;
}

const columnHelper = createGridColumnHelper<SignatureDoc, TableMeta>();

const columns = columnHelper.columns([
  columnHelper.accessor((doc) => doc.content, {
    id: 'documentDetails',
    meta: { sortKey: 'content' },
    header: 'Document Details',
    cell: ({ row: { original: doc } }) => (
      <div className="flex flex-col">
        <span className="font-medium text-gray-900">
          {doc.content || 'Document Request'}
        </span>
        {doc.document && doc.document !== 'docusign-template-used' && (
          <a
            href={doc.document}
            target="_blank"
            rel="noreferrer"
            className="mt-1 flex items-center gap-1 text-xs text-theme hover:underline"
          >
            <Eye className="h-3 w-3" /> View Original
          </a>
        )}
      </div>
    )
  }),
  columnHelper.accessor((doc) => `${doc.employeeId?.firstName ?? ''} ${doc.employeeId?.lastName ?? ''}`.trim(), {
    id: 'recipient',
    meta: { sortKey: 'employeeId.firstName,employeeId.lastName' },
    header: 'Recipient',
    cell: ({ row: { original: doc } }) => (
      <>
        {doc?.employeeId?.firstName} {doc?.employeeId?.lastName}
      </>
    )
  }),
  columnHelper.accessor((doc) => doc.createdAt, {
    id: 'dateRequested',
    meta: { sortKey: 'createdAt' },
    header: 'Date Requested',
    cell: ({ row: { original: doc } }) => (
      <span className="text-sm text-gray-600">
        {moment(doc.createdAt).format('DD MMM YYYY')}
      </span>
    )
  }),
  columnHelper.accessor((doc) => doc.status, {
    id: 'status',
    meta: { sortKey: 'status' },
    header: 'Status',
    cell: ({ row: { original: doc }, table }) => {
      const { eid } = table.options.meta!;
      const signedUserIds =
        doc.signedBy?.map((s: any) =>
          typeof s.userId === 'string' ? s.userId : s.userId?._id
        ) || [];
      const hasAlreadySigned = signedUserIds.includes(eid);
      let displayStatus = doc.status;
      if (doc.status === 'completed') {
        displayStatus = 'completed'; // If it's completely done, show completed
      } else if (!hasAlreadySigned) {
        displayStatus = 'pending'; // If the current user hasn't signed it yet, show pending
      }
      return (
        <Badge
          className={cn(
            'px-2.5 py-0.5 text-xs font-medium',
            displayStatus === 'completed'
              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'
              : displayStatus === 'submitted'
                ? 'bg-green-100 text-green-800 hover:bg-green-100'
                : displayStatus === 'forwarded'
                  ? 'bg-orange-100 text-orange-800 hover:bg-orange-100'
                  : 'bg-amber-100 text-amber-800 hover:bg-amber-100'
          )}
        >
          {displayStatus === 'completed' && (
            <CheckCircle2 className="mr-1 h-3 w-3 inline" />
          )}
          {displayStatus === 'submitted' && (
            <CheckCircle2 className="mr-1 h-3 w-3 inline" />
          )}
          {displayStatus === 'forwarded' && (
            <Clock className="mr-1 h-3 w-3 inline" />
          )}
          {displayStatus === 'pending' && (
            <Clock className="mr-1 h-3 w-3 inline" />
          )}

          <span className="capitalize">{displayStatus}</span>
        </Badge>
      );
    }
  }),
  columnHelper.display({
    id: 'actions',
    header: 'Actions',
    cell: ({ row: { original: doc }, table }) => {
      const { handleSignDocument, signingDocId, eid } = table.options.meta!;
      const empIdStr =
        typeof doc.employeeId === 'string'
          ? doc.employeeId
          : doc.employeeId?._id;
      const isEmployee = empIdStr === eid;
      const signedUserIds =
        doc.signedBy?.map((s: any) =>
          typeof s.userId === 'string' ? s.userId : s.userId?._id
        ) || [];
      const hasAlreadySigned = signedUserIds.includes(eid);
      const employeeHasSigned = signedUserIds.includes(empIdStr);
      const approverMatch = doc.approverIds?.find((app: any) => {
        const appIdStr =
          typeof app.userId === 'string' ? app.userId : app.userId?._id;
        return appIdStr === eid;
      });
      let isMyTurn = false;
      if (!hasAlreadySigned && doc.status !== 'completed') {
        if (isEmployee) {
          // Employee goes first
          isMyTurn = true;
        } else if (approverMatch) {
          // Approver logic
          if (employeeHasSigned) {
            // Check if any approvers with a lower index HAVEN'T signed yet
            const waitingOnPrevious = doc.approverIds?.some((app: any) => {
              const previousAppIdStr =
                typeof app.userId === 'string' ? app.userId : app.userId?._id;
              return (
                app.index < approverMatch.index &&
                !signedUserIds.includes(previousAppIdStr)
              );
            });

            if (!waitingOnPrevious) {
              isMyTurn = true; // Employee signed, and all previous approvers signed
            }
          }
        }
      }
      return (
        <div className="flex justify-end items-center gap-2">
          {/* 🚀 Render Button ONLY if it is the user's explicit turn */}
          {isMyTurn && (
            <Button
              onClick={() => handleSignDocument(doc._id)}
              disabled={signingDocId === doc._id}
              size="sm"
              className="bg-theme text-white hover:bg-theme/90"
            >
              {signingDocId === doc._id ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Preparing...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <FileSignature className="h-4 w-4" /> Submit Document
                </span>
              )}
            </Button>
          )}

          {/* Always show signed/completed document if it exists */}
          {doc.signedDocument && hasAlreadySigned && (
            <Button
              onClick={() => window.open(doc.signedDocument, '_blank')}
              size="sm"
              variant="outline"
            >
              <Eye className="mr-2 h-4 w-4" />
              View Submitted Doc
            </Button>
          )}
        </div>
      );
    },
    meta: { headerClassName: 'text-right', cellClassName: 'text-right' }
  })
]);

function SignatureDocumentTab() {
  const { id, eid } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(50);
  const { sort, serverSort } = useServerSort({
    columns,
    currentPage,
    totalPages,
    setCurrentPage
  });
  const [documents, setDocuments] = useState<SignatureDoc[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [signingDocId, setSigningDocId] = useState<string | null>(null);
  const [isProcessingSignature, setIsProcessingSignature] = useState(false);
  const [pollAttempts, setPollAttempts] = useState(0);

  const fetchDocuments = async (page: number, limit: number) => {
    if (!eid) return;
    try {
      const res = await axiosInstance.get(`/signature-documents`, {
        params: { employeeId: eid, approverIds: eid, companyId: id, page, limit, sort }
      });

      const docs = res.data?.data?.result || res.data || [];

      if (!sort) {
        docs.sort((a: SignatureDoc, b: SignatureDoc) => 
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }

      setDocuments(docs);
      setTotalPages(res?.data?.data?.meta?.totalPage || 1);
    } catch (err) {
      console.error('Error fetching signature documents:', err);
      if (!isProcessingSignature) {
        toast({
          title: 'Failed to load documents.',
          className: 'bg-destructive text-white'
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments(currentPage, entriesPerPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eid, id, currentPage, entriesPerPage, sort]);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    if (searchParams.get('event') === 'signing_complete') {
      setIsProcessingSignature(true);
      setPollAttempts(0);
      searchParams.delete('event');
      const newSearch = searchParams.toString();
      const newUrl = newSearch ? `${location.pathname}?${newSearch}` : location.pathname;
      navigate(newUrl, { replace: true });
    }
  }, [location, navigate]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isProcessingSignature) {
      interval = setInterval(() => {
        fetchDocuments(currentPage, entriesPerPage);
        setPollAttempts((prev) => prev + 1);
      }, 5000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isProcessingSignature]);

  useEffect(() => {
    if (!isProcessingSignature || documents.length === 0) return;
    const justSignedDoc = documents.find((doc) => {
      if (doc.status !== 'submitted' && doc.status !== 'completed') return false;
      const updatedTime = moment(doc.submittedAt || doc.updatedAt);
      return moment().diff(updatedTime, 'seconds') < 120;
    });
    
    if (justSignedDoc) {
      setIsProcessingSignature(false);
      toast({
        title: 'Signature Complete!',
        description: 'Your document has been successfully processed and saved.'
      });
    } else if (pollAttempts >= 12) {
      setIsProcessingSignature(false);
      toast({
        title: 'Still Processing',
        description: 'DocuSign is taking a little longer than usual. Please refresh in a few minutes.'
      });
    }
  }, [documents, isProcessingSignature, pollAttempts, toast]);

  const handleSignDocument = async (signatureDocId: string) => {
    setSigningDocId(signatureDocId);
    try {
      const response = await axiosInstance.post(
        `/signature-documents/initiate-signing/${signatureDocId}`,
        { signerId: eid, layout: 'adminLayout' } 
      );
      const signingUrl = response.data?.data?.signingUrl || response.data?.signingUrl;
      if (signingUrl) {
        window.location.href = signingUrl;
      } else {
        throw new Error('No signing URL returned');
      }
    } catch (error) {
      console.error('Error initiating signing:', error);
      toast({
        title: 'Failed to initiate signing process.',
        description: 'Please try again later.',
        className: 'bg-destructive text-white'
      });
      setSigningDocId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <BlinkingDots size="large" color="bg-theme" />
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-xl font-semibold text-gray-900">
          <FileSignature className="h-6 w-6 text-theme" />
          Document Requests
        </h2>
      </div>

      {isProcessingSignature && (
        <div className="mb-6 flex items-center justify-center gap-3 rounded-md border border-blue-200 bg-blue-50 p-4 text-blue-800">
          <Loader2 className="h-5 w-5 animate-spin text-theme" />
          <div>
            <p className="font-medium">Finalizing your signature...</p>
            <p className="text-sm text-theme/80">
              Waiting for DocuSign to seal the document. This usually takes about 15–30 seconds.
            </p>
          </div>
        </div>
      )}

      <div className="overflow-hidden">
        <DataGrid
          columns={columns}
          data={documents}
          serverSort={serverSort}
          meta={{ eid, handleSignDocument, signingDocId }}
          getRowId={(doc) => doc._id}
          rowClassName="hover:bg-gray-50"
          placeholder={
            documents.length === 0 ? (
              <DataGridMessage className="py-12 text-center text-gray-500">
                <div className="flex flex-col items-center justify-center gap-2">
                  <FileText className="h-8 w-8 text-gray-300" />
                  <p>No signature documents found.</p>
                </div>
              </DataGridMessage>
            ) : null
          }
        />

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
}

export default SignatureDocumentTab;