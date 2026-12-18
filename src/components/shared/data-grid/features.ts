import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import {
  cellSpanningFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createExpandedRowModel,
  createSortedRowModel,
  metaHelper,
  rowExpandingFeature,
  rowSortingFeature,
  tableFeatures,
  type ColumnDef,
  type RowData,
  type SortingState
} from '@tanstack/react-table';
import { sortNatural } from './sortNatural';

/** Looser than the library's context, as one meta type serves every page */
interface GridPropsContext {
  row: { original: any; index: number };
  table: { options: { meta?: any } };
}

export interface GridColumnMeta {
  /** API fields to sort by, such as 'userId.firstName,userId.lastName' */
  sortKey?: string;
  headerClassName?: string;
  cellClassName?: string;
  /** Attributes for the <th>, when a class name is not enough */
  headerProps?: (
    context: Pick<GridPropsContext, 'table'>
  ) => ThHTMLAttributes<HTMLTableCellElement>;
  /** Attributes for the <td>, when they depend on the row */
  cellProps?: (
    context: GridPropsContext
  ) => TdHTMLAttributes<HTMLTableCellElement>;
}

/**
 * The only table features the product uses. Keep this at module scope: a new
 * object on each render would rebuild every table.
 *
 * Filtering and pagination are missing on purpose. The API does both, so the
 * pages own that state.
 */
export const gridFeatures = tableFeatures({
  cellSpanningFeature,
  columnVisibilityFeature,
  rowExpandingFeature,
  rowSortingFeature,
  expandedRowModel: createExpandedRowModel(),
  sortedRowModel: createSortedRowModel(),
  sortFns: { natural: sortNatural },
  columnMeta: metaHelper<GridColumnMeta>(),
  tableMeta: metaHelper<object>()
});

/** gridFeatures with the page's own `table.options.meta` type */
export type GridFeatures<TMeta extends object = object> = Omit<
  typeof gridFeatures,
  'tableMeta'
> & { tableMeta: TMeta };

export type GridColumn<
  TRow extends RowData,
  TMeta extends object = object
> = ColumnDef<GridFeatures<TMeta>, TRow, any>;

export type GridRowAttributes = HTMLAttributes<HTMLTableRowElement>;

/**
 * Define columns at module scope and read page state from `table.options.meta`.
 * Cells are mounted as components, so columns created during render would
 * remount their inputs and lose focus on every keystroke.
 */
export const createGridColumnHelper = <
  TRow extends RowData,
  TMeta extends object = object
>() => createColumnHelper<GridFeatures<TMeta>, TRow>();

/** For tables with a `date` column */
export const NEWEST_FIRST: SortingState = [{ id: 'date', desc: true }];
export const OLDEST_FIRST: SortingState = [{ id: 'date', desc: false }];
