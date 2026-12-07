import moment from '@/lib/moment-setup';

export interface Department {
  _id: string;
  departmentName: string;
}

export interface LeaveDay {
  leaveDate: string;
  leaveType: string;
  duration?: number;
}

export interface HistoryDetails {
  action?: string;
  by?: { _id: string; name: string };
  days?: { date: string; hours: number }[];
  totalDays?: number;
  totalHours?: number;
  changes?: {
    date: string;
    type: 'added' | 'removed' | 'changed';
    fromHours?: number;
    toHours?: number;
  }[];
  rotaDepartment?: Department;
  rotaDepartmentChange?: { from: Department; to: Department };
  removedRotas?: ExistingRota[];
}

export interface LeaveHistoryEntry {
  message: string;
  userId?:
    | { _id: string; name?: string; firstName?: string; lastName?: string }
    | string;
  details?: HistoryDetails;
  createdAt?: string;
}

export interface LeaveDetails {
  _id: string;
  holidayYear: string;
  userId: {
    _id: string;
    name?: string;
    firstName: string;
    lastName: string;
    image?: string;
    departmentId?: Department[];
  };
  companyId: string;
  startDate: string;
  endDate: string;
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
  holidayType: 'holiday' | 'absence' | 'sick' | 'family';
  totalDays: number;
  totalHours: number;
  documents?: string[];
  leaveDays?: LeaveDay[];
  rotaDepartmentId?: Department | string | null;
  history?: LeaveHistoryEntry[];
  createdAt: string;
}

/** One editable day on the page: date key (YYYY-MM-DD) and hours as typed */
export interface EditableDay {
  date: string;
  hours: string;
}

export interface ExistingRota {
  _id: string;
  source: 'rota' | 'planned';
  date: string;
  departmentId: string;
  departmentName: string;
  shiftName: string;
  leaveType: string;
  startTime: string;
  endTime: string;
  hours: number;
}

export interface RotaPreview {
  holidayType: string;
  primaryShiftType: string;
  departments: Department[];
  selectedDepartmentId: string;
  days: { date: string; hours: number; existing: ExistingRota[] }[];
  removedDays: { date: string; existing: ExistingRota[] }[];
  hasExistingRota: boolean;
}

export const LEAVE_TYPE_LABELS: Record<string, string> = {
  holiday: 'Holiday',
  absence: 'Absence',
  sick: 'Sick Leave',
  family: 'Family Leave'
};

/** Leave types whose days carry hours (the rest are day-only) */
export const hasHours = (holidayType?: string) =>
  holidayType === 'holiday' || holidayType === 'sick';

export const toDateKey = (d: Date | string) => moment(d).format('YYYY-MM-DD');

// A date picked in the calendar is midnight in the browser's own time zone;
// key it by that calendar day, not by its London time (which can be the day before)
export const pickerDateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const formatDay = (key: string) =>
  moment(key, 'YYYY-MM-DD').format('ddd, DD MMM YYYY');

export const formatHours = (h: number | string | undefined) => {
  const n = Number(h) || 0;
  return `${Number.isInteger(n) ? n : n.toFixed(2)}h`;
};

/** NT rota carries no duration, so its hours are never shown */
export const isNTRota = (r: { shiftName?: string; leaveType?: string }) =>
  (r.shiftName || r.leaveType || '').trim().toUpperCase() === 'NT';

export const getFileNameFromUrl = (url: string) => {
  if (!url) return 'Document';
  try {
    const parts = decodeURIComponent(url).split('/');
    const name = parts[parts.length - 1];
    const match = name.match(/^\d+-(.+)$/);
    return match ? match[1] : name;
  } catch {
    return 'Document';
  }
};
