import {
  CheckCircle2,
  Eye,
  Pencil,
  ShieldCheck,
  Trash2,
  XCircle
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { personName } from '@/pages/company/cleaningLog/shared';
import { FREQUENCY_LABEL, KITCHEN_MODULES } from '../constants';
import {
  formatLogDate,
  FREQUENCY_COLOR,
  KitchenLogRecord,
  LOG_STATUS_BADGE,
  LOG_STATUS_LABEL,
  logTarget,
  needsApproval
} from '../shared';
import {
  createGridColumnHelper,
  DataGrid
} from '@/components/shared/data-grid';

export const ApprovalBadge = ({ log }: { log: KitchenLogRecord }) => {
  if (!KITCHEN_MODULES[log.module]?.requiresApproval) return null;
  const approved = Boolean(log.approvedAt);
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        approved
          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
          : 'bg-orange-100 text-orange-700 ring-orange-300'
      )}
    >
      {approved ? 'Approved' : 'Needs Approval'}
    </span>
  );
};

export const StatusPill = ({ log }: { log: KitchenLogRecord }) => (
  <span
    className={cn(
      'inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
      LOG_STATUS_BADGE[log.status]
    )}
  >
    {LOG_STATUS_LABEL[log.status]}
  </span>
);

export const logPeriodLabel = (log: KitchenLogRecord) =>
  formatLogDate(log.logDate);

interface KitchenLogTableProps {
  logs: KitchenLogRecord[];
  emptyText: string;
  // The approval list mixes daily, weekly and monthly logs, so badges which
  showFrequency?: boolean;
  onView: (log: KitchenLogRecord) => void;
  onApprove?: (log: KitchenLogRecord) => void;
  // A completed log is edited; an unfinished one is completed for the
  // employee through the same form
  onEdit?: (log: KitchenLogRecord) => void;
  onDiscard?: (log: KitchenLogRecord) => void;
  onDelete?: (log: KitchenLogRecord) => void;
}

interface TableMeta {
  showFrequency: boolean | undefined;
  onApprove: ((log: KitchenLogRecord) => void) | undefined;
  onView: (log: KitchenLogRecord) => void;
  onEdit: ((log: KitchenLogRecord) => void) | undefined;
  onDiscard: ((log: KitchenLogRecord) => void) | undefined;
  onDelete: ((log: KitchenLogRecord) => void) | undefined;
}

const columnHelper = createGridColumnHelper<KitchenLogRecord, TableMeta>();

const columns = columnHelper.columns([
  columnHelper.accessor((log) => log.logDate, {
    id: 'date',
    header: 'Date',
    cell: ({ row: { original: log }, table }) => {
      const { showFrequency } = table.options.meta!;
      const frequency = KITCHEN_MODULES[log.module]?.frequency || log.frequency;
      return (
        <div className="flex flex-col items-start gap-0.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">
              {KITCHEN_MODULES[log.module]?.label || log.module}
            </span>
            {showFrequency && frequency && (
              <span
                className={cn(
                  'inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                  FREQUENCY_COLOR[frequency].soft
                )}
              >
                {FREQUENCY_LABEL[frequency]}
              </span>
            )}
          </span>
          {logPeriodLabel(log)}
        </div>
      );
    },
    meta: { headerClassName: 'px-3 py-2.5', cellClassName: 'px-3 py-2.5' }
  }),
  columnHelper.accessor((log) => logTarget(log), {
    id: 'area',
    header: 'Area',
    cell: ({ row: { original: log } }) => logTarget(log) || '-',
    meta: { headerClassName: 'px-3 py-2.5', cellClassName: 'px-3 py-2.5' }
  }),
  columnHelper.accessor((log) => personName(log.employeeId), {
    id: 'employee',
    header: 'Employee',
    cell: ({ row: { original: log } }) => personName(log.employeeId),
    meta: {
      headerClassName: 'w-[15%] px-3 py-2.5',
      cellClassName: 'px-3 py-2.5'
    }
  }),
  columnHelper.accessor((log) => log.startTime, {
    id: 'startTime',
    header: 'Start Time',
    cell: ({ row: { original: log } }) => log.startTime || '-',
    meta: {
      headerClassName: 'px-3 py-2.5',
      cellClassName: 'whitespace-nowrap px-3 py-2.5'
    }
  }),
  columnHelper.accessor((log) => log.endTime, {
    id: 'endTime',
    header: 'End Time',
    cell: ({ row: { original: log } }) => log.endTime || '-',
    meta: {
      headerClassName: 'px-3 py-2.5',
      cellClassName: 'whitespace-nowrap px-3 py-2.5'
    }
  }),
  columnHelper.display({
    id: 'action',
    header: 'Action',
    cell: ({ row: { original: log }, table }) => {
      const { onApprove, onView, onEdit, onDiscard, onDelete } =
        table.options.meta!;
      const open = log.status !== 'completed';
      return (
        <div className="flex justify-end gap-1.5">
          {onApprove && needsApproval(log) && (
            <Button
              size="sm"
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={() => onApprove(log)}
            >
              <ShieldCheck className="mr-1 h-4 w-4" /> Approve
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => onView(log)}>
            <Eye className="mr-1 h-4 w-4" /> View
          </Button>
          {onEdit &&
            (open ? (
              <Button
                size="sm"
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={() => onEdit(log)}
              >
                <CheckCircle2 className="mr-2 h-3.5 w-3.5" /> Complete
              </Button>
            ) : (
              <Button size="sm" onClick={() => onEdit(log)}>
                <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
              </Button>
            ))}
          {onDiscard && open && (
            <Button
              size="sm"
              variant="outline"
              className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => onDiscard(log)}
            >
              <XCircle className="mr-2 h-3.5 w-3.5" /> Discard
            </Button>
          )}
          {onDelete && (
            <Button
              size="sm"
              variant="destructive"
              onClick={() => onDelete(log)}
            >
              <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
            </Button>
          )}
        </div>
      );
    },
    meta: {
      headerClassName: 'px-3 py-2.5 text-right',
      cellClassName: 'px-3 py-2.5',
      cellProps: () => ({ onClick: (e) => e.stopPropagation() })
    }
  })
]);

export function KitchenLogTable({
  logs,
  emptyText,
  showFrequency,
  onView,
  onApprove,
  onEdit,
  onDiscard,
  onDelete
}: KitchenLogTableProps) {
  if (logs.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-200 py-12 text-center text-sm text-black">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200">
      <DataGrid
        unstyled
        columns={columns}
        data={logs}
        meta={{ showFrequency, onApprove, onView, onEdit, onDiscard, onDelete }}
        getRowId={(log) => log._id}
        rowClassName="cursor-pointer border-t border-gray-200 transition-colors hover:bg-gray-50"
        rowProps={(log) => ({ onClick: () => onView(log) })}
        className="w-full min-w-[760px] border-collapse text-sm text-black"
        headerRowClassName="bg-gray-100 text-left text-xs font-bold uppercase tracking-wide"
      />
    </div>
  );
}
