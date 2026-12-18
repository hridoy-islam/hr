import { createContext, useContext, type ReactNode } from 'react';
import { TableCell, TableRow } from '@/components/ui/table';

export const GridColumnCountContext = createContext(1);

interface DataGridMessageProps {
  children: ReactNode;
  className?: string;
  rowClassName?: string;
}

/** Full-width row for loading and empty states, as wide as the visible columns */
export function DataGridMessage({
  children,
  className,
  rowClassName
}: DataGridMessageProps) {
  const columnCount = useContext(GridColumnCountContext);
  return (
    <TableRow className={rowClassName}>
      <TableCell colSpan={columnCount} className={className}>
        {children}
      </TableCell>
    </TableRow>
  );
}
