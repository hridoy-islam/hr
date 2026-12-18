import { Fragment, type AriaAttributes, type ReactNode } from 'react';
import {
  useTable,
  type ColumnVisibilityState,
  type RowData,
  type SortingState
} from '@tanstack/react-table';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import {
  gridFeatures,
  type GridColumn,
  type GridFeatures,
  type GridRowAttributes
} from './features';
import { GridColumnCountContext } from './DataGridMessage';
import { SortableHeader } from './SortableHeader';
import type { ServerSort } from './useServerSort';

// Stable fallbacks, so missing props do not rebuild the row model
const EMPTY_ROWS: never[] = [];
const ALL_VISIBLE: ColumnVisibilityState = {};
const UNSORTED: SortingState = [];
const DEFAULT_COLUMN = {
  sortFn: 'natural',
  cell: ({ getValue }: { getValue: () => any }) => getValue()
};

const ARIA_SORT: Record<string, AriaAttributes['aria-sort']> = {
  asc: 'ascending',
  desc: 'descending',
  false: 'none'
};

const STYLED = {
  Table,
  Header: TableHeader,
  Body: TableBody,
  Row: TableRow,
  Head: TableHead,
  Cell: TableCell
};
const UNSTYLED = {
  Table: 'table',
  Header: 'thead',
  Body: 'tbody',
  Row: 'tr',
  Head: 'th',
  Cell: 'td'
} as unknown as typeof STYLED;

export interface DataGridProps<
  TRow extends RowData,
  TMeta extends object = object
> {
  columns: GridColumn<TRow, TMeta>[];
  data: TRow[] | null | undefined;
  /** Page state and handlers the cells read from `table.options.meta` */
  meta?: TMeta;
  getRowId?: (row: TRow, index: number) => string | number;
  /** Nested rows. They are always shown under their parent */
  getSubRows?: (row: TRow, index: number) => TRow[] | undefined;
  /** Order to start with. Clicking a header changes it */
  initialSorting?: SortingState;
  /** For paginated tables, from useServerSort */
  serverSort?: ServerSort;
  /** Page to show when all rows are loaded. Cut after sorting */
  clientPage?: { current: number; size: number };
  /** Called when a header is clicked, for example to go back to page 1 */
  onSort?: () => void;
  columnVisibility?: ColumnVisibilityState;
  /** Shown instead of the rows, normally a <DataGridMessage> */
  placeholder?: ReactNode;
  /** <TableRow>s for totals, hidden while there is a placeholder */
  footer?: ReactNode;
  rowClassName?: string;
  rowProps?: (row: TRow, index: number) => GridRowAttributes;
  /** Extra <TableRow> right after a row */
  renderAfterRow?: (row: TRow, index: number) => ReactNode;
  /** Plain table elements without the shadcn classes */
  unstyled?: boolean;
  hideHeader?: boolean;
  className?: string;
  headerClassName?: string;
  headerRowClassName?: string;
  bodyClassName?: string;
}

export function DataGrid<TRow extends RowData, TMeta extends object = object>({
  columns,
  data,
  meta,
  getRowId,
  getSubRows,
  initialSorting = UNSORTED,
  serverSort,
  clientPage,
  onSort,
  columnVisibility = ALL_VISIBLE,
  placeholder,
  footer,
  rowClassName,
  rowProps,
  renderAfterRow,
  unstyled,
  hideHeader,
  className,
  headerClassName,
  headerRowClassName,
  bodyClassName
}: DataGridProps<TRow, TMeta>) {
  const table = useTable<GridFeatures<TMeta>, TRow>({
    // Same runtime object, only the meta type differs per page
    features: gridFeatures as unknown as GridFeatures<TMeta>,
    columns,
    data: data ?? (EMPTY_ROWS as TRow[]),
    defaultColumn: DEFAULT_COLUMN,
    meta: meta as any,
    // The table's own store keeps the sorting, unless the API has to sort
    initialState: { sorting: initialSorting } as any,
    state: {
      columnVisibility,
      expanded: true,
      ...(serverSort && { sorting: serverSort.sorting })
    } as any,
    ...(serverSort && {
      onSortingChange: serverSort.onSortingChange,
      manualSorting: serverSort.enabled
    }),
    sortDescFirst: false,
    enableMultiSort: false,
    autoResetExpanded: false,
    ...(getRowId && {
      getRowId: (row: TRow, index: number) => String(getRowId(row, index))
    }),
    ...(getSubRows && { getSubRows })
  } as any);

  const ui = unstyled ? UNSTYLED : STYLED;
  const allRows = table.getRowModel().rows;
  const rows = clientPage
    ? allRows.slice(
        (clientPage.current - 1) * clientPage.size,
        clientPage.current * clientPage.size
      )
    : allRows;

  const renderBody = () => {
    if (placeholder)
      return <ui.Body className={bodyClassName}>{placeholder}</ui.Body>;
    return (
      <ui.Body className={bodyClassName}>
        {rows.map((row) => {
          const attributes = rowProps?.(row.original, row.index);
          return (
            <Fragment key={row.id}>
              <ui.Row
                {...attributes}
                className={cn(rowClassName, attributes?.className)}
              >
                {row.getVisibleCells().map((cell) => {
                  // A neighbour's colSpan already fills this spot
                  if (cell.getIsCovered()) return null;
                  const colSpan = cell.getColSpan();
                  const columnMeta = cell.column.columnDef.meta;
                  const cellProps = columnMeta?.cellProps?.(cell.getContext());
                  return (
                    <ui.Cell
                      key={cell.id}
                      colSpan={colSpan > 1 ? colSpan : undefined}
                      {...cellProps}
                      className={cn(
                        columnMeta?.cellClassName,
                        cellProps?.className
                      )}
                    >
                      <table.FlexRender cell={cell} />
                    </ui.Cell>
                  );
                })}
              </ui.Row>
              {renderAfterRow?.(row.original, row.index)}
            </Fragment>
          );
        })}
      </ui.Body>
    );
  };

  return (
    <GridColumnCountContext.Provider
      value={table.getVisibleLeafColumns().length}
    >
      <ui.Table className={className}>
        {!hideHeader && (
          <ui.Header className={headerClassName}>
            {table.getHeaderGroups().map((group) => (
              <ui.Row key={group.id} className={headerRowClassName}>
                {group.headers.map((header) => {
                  const columnMeta = header.column.columnDef.meta;
                  const canSort =
                    header.column.getCanSort() &&
                    (!serverSort?.enabled || Boolean(columnMeta?.sortKey));
                  const direction = header.column.getIsSorted();
                  const headerProps = columnMeta?.headerProps?.(
                    header.getContext()
                  );
                  return (
                    <ui.Head
                      key={header.id}
                      colSpan={header.colSpan > 1 ? header.colSpan : undefined}
                      aria-sort={
                        canSort ? ARIA_SORT[String(direction)] : undefined
                      }
                      {...headerProps}
                      className={cn(
                        columnMeta?.headerClassName,
                        headerProps?.className
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <SortableHeader
                          direction={direction}
                          onToggle={() => {
                            header.column.toggleSorting();
                            onSort?.();
                          }}
                        >
                          <table.FlexRender header={header} />
                        </SortableHeader>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </ui.Head>
                  );
                })}
              </ui.Row>
            ))}
          </ui.Header>
        )}
        {renderBody()}
        {footer && !placeholder && (
          <tfoot className="[&_tr:last-child]:border-0">{footer}</tfoot>
        )}
      </ui.Table>
    </GridColumnCountContext.Provider>
  );
}
