import type { ReactNode } from 'react';
import { ChevronDown, ChevronUp, ChevronsUpDown } from 'lucide-react';

interface SortableHeaderProps {
  children: ReactNode;
  direction: 'asc' | 'desc' | false;
  onToggle: () => void;
}

const SORT_ICON = { asc: ChevronUp, desc: ChevronDown };

/** A real button, so sorting also works from the keyboard */
export function SortableHeader({
  children,
  direction,
  onToggle
}: SortableHeaderProps) {
  const Icon = direction ? SORT_ICON[direction] : ChevronsUpDown;
  return (
    <button
      type="button"
      onClick={onToggle}
      className="inline-flex cursor-pointer items-center gap-1 [font:inherit] [letter-spacing:inherit] [text-align:inherit] [text-transform:inherit]"
    >
      {children}
      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
    </button>
  );
}
