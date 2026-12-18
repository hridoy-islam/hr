import type { Row } from '@tanstack/react-table';

const collator = new Intl.Collator('en', {
  numeric: true,
  sensitivity: 'base'
});

// What the pages show when there is no value: -, --, —, --:--, N/A
const BLANK_TEXT = /^([-–—:]*|n\/a)$/i;
const UK_DATE = /^(\d{2})-(\d{2})-(\d{4})$/;

const toComparable = (value: unknown): string | number | null => {
  if (value === null || value === undefined) return null;
  if (value instanceof Date || typeof value === 'number') {
    const number = Number(value);
    return Number.isNaN(number) ? null : number;
  }
  if (typeof value === 'boolean') return Number(value);
  const text = String(value).trim();
  if (BLANK_TEXT.test(text)) return null;
  return text.replace(UK_DATE, '$3-$2-$1');
};

/**
 * Sorts text without case, numbers inside text by value and dates by time.
 * Rows without a value stay at the bottom in both directions.
 */
export const sortNatural = (
  rowA: Row<any, any>,
  rowB: Row<any, any>,
  columnId: string
) => {
  const a = toComparable(rowA.getValue(columnId));
  const b = toComparable(rowB.getValue(columnId));

  if (a === null || b === null) {
    if (a === b) return 0;
    // The table flips the result when descending, so flip it back
    const direction = rowA.table.getColumn(columnId)?.getIsSorted();
    const blankLast = a === null ? 1 : -1;
    return direction === 'desc' ? -blankLast : blankLast;
  }
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return collator.compare(String(a), String(b));
};
