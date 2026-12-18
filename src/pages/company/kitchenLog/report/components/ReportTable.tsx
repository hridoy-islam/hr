import { useMemo } from 'react';
import {
  createGridColumnHelper,
  DataGrid
} from '@/components/shared/data-grid';
import { cn } from '@/lib/utils';
import { ReportCell, ReportSection } from './reportLayout';

// Cells by column position. The columns under a spanning cell are left empty
type ReportRow = (ReportCell | undefined)[];

const columnHelper = createGridColumnHelper<ReportRow>();

const toReportRow = (cells: ReportCell[]): ReportRow =>
  cells.flatMap((cell) => [
    cell,
    ...Array<undefined>(Math.max((cell.span ?? 1) - 1, 0)).fill(undefined)
  ]);

const ReportCellContent = ({ cell }: { cell?: ReportCell }) =>
  cell ? (
    <>
      {cell.image && (
        <img
          src={cell.image}
          alt="Signature"
          className={cn(
            'mb-1 h-10 max-w-[160px] object-contain',
            cell.align === 'center' && 'mx-auto block'
          )}
        />
      )}
      {cell.label && <span className="font-bold">{cell.label}</span>}
      {cell.text}
    </>
  ) : null;

const cellClass = (
  cell: ReportCell | undefined,
  columnIndex: number,
  sheet?: boolean
) =>
  cell &&
  cn(
    'whitespace-pre-line px-2 py-1.5 align-top',
    sheet
      ? 'border border-gray-800'
      : 'border-b border-r border-gray-200 last:border-r-0',
    !sheet && columnIndex === 0 && 'font-semibold',
    cell.strong && 'font-bold',
    !cell.heading && 'text-sm sm:text-base',
    cell.align === 'center' && 'text-center',
    cell.align === 'right' && 'text-right',
    cell.tall && 'h-16'
  );

const buildColumns = ({ columns, sheet }: ReportSection) =>
  columnHelper.columns(
    columns.map(({ label }, index) =>
      columnHelper.display({
        id: String(index),
        header: label,
        cell: ({ row }) => <ReportCellContent cell={row.original[index]} />,
        spanColumns: ({ row }) => row.original[index]?.span ?? 1,
        meta: {
          headerClassName:
            'border-b border-r border-gray-200 px-2 py-2 text-left font-bold last:border-r-0',
          cellProps: ({ row }) => ({
            className: cellClass(row.original[index], index, sheet)
          })
        }
      })
    )
  );

/** One section of a kitchen report, with merged cells like the paper sheet */
export function ReportTable({ section }: { section: ReportSection }) {
  const columns = useMemo(() => buildColumns(section), [section]);
  const rows = useMemo(() => section.rows.map(toReportRow), [section]);

  return (
    <DataGrid
      unstyled
      columns={columns}
      data={rows}
      hideHeader={section.sheet}
      rowProps={(_, index) => ({
        className: !section.sheet && index % 2 ? 'bg-gray-50' : ''
      })}
      className={cn(
        'w-full border-collapse text-xs text-black',
        section.sheet ? 'min-w-[520px]' : 'min-w-[720px]'
      )}
      headerRowClassName="bg-gray-100"
    />
  );
}
