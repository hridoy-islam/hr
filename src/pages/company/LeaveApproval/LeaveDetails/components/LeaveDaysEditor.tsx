import React, { useState } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { CalendarPlus, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import moment from '@/lib/moment-setup';
import { EditableDay, formatHours, pickerDateKey } from './types';

interface Props {
  days: EditableDay[];
  onChange: (days: EditableDay[]) => void;
  showHours: boolean;
  defaultHours: number;
  disabled?: boolean;
}

const sortDays = (days: EditableDay[]) =>
  [...days].sort((a, b) => a.date.localeCompare(b.date));

const LeaveDaysEditor: React.FC<Props> = ({
  days,
  onChange,
  showHours,
  defaultHours,
  disabled
}) => {
  const [addDate, setAddDate] = useState<Date | null>(null);

  const taken = new Set(days.map((d) => d.date));

  const updateHours = (date: string, value: string) => {
    let v = value;
    if (v.includes('.')) {
      const [whole, dec] = v.split('.');
      if (dec.length > 2) v = `${whole}.${dec.slice(0, 2)}`;
    }
    onChange(days.map((d) => (d.date === date ? { ...d, hours: v } : d)));
  };

  const removeDay = (date: string) =>
    onChange(days.filter((d) => d.date !== date));

  const addDay = () => {
    if (!addDate) return;
    const key = pickerDateKey(addDate);
    if (taken.has(key)) return;
    onChange(
      sortDays([
        ...days,
        { date: key, hours: showHours ? String(defaultHours) : '0' }
      ])
    );
    setAddDate(null);
  };

  const totalHours = days.reduce(
    (acc, d) => acc + (parseFloat(d.hours) || 0),
    0
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Label className="text-sm font-semibold text-black">Leave Days</Label>
          <p className="text-xs text-black">
            {days.length} day{days.length === 1 ? '' : 's'}
            {showHours && ` · ${formatHours(totalHours)} in total`}
          </p>
        </div>

        {!disabled && (
          <div className="flex items-end gap-2">
            <DatePicker
              selected={addDate}
              onChange={(d) =>
                setAddDate(
                  d
                    ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)
                    : null
                )
              }
              filterDate={(d) => !taken.has(pickerDateKey(d))}
              dateFormat="dd-MM-yyyy"
              placeholderText="Pick a day to add"
              className="h-9 w-44 rounded-md border border-gray-300 px-3 text-sm focus:border-theme focus:outline-none focus:ring-1 focus:ring-theme"
              showMonthDropdown
              showYearDropdown
              dropdownMode="select"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={addDay}
              disabled={!addDate}
            >
              <CalendarPlus className="mr-1 h-4 w-4" />
              Add Day
            </Button>
          </div>
        )}
      </div>

      {days.length === 0 ? (
        <div className="rounded-lg border border-dashed border-red-300 bg-red-50 p-4 text-center text-sm text-red-700">
          No days on this leave. Add at least one day.
        </div>
      ) : (
        <div className="grid max-h-[420px] grid-cols-2 gap-3 overflow-y-auto rounded-lg border border-gray-200 p-3 sm:grid-cols-3 lg:grid-cols-4">
          {days.map((day) => (
            <div
              key={day.date}
              className="relative flex flex-col items-center rounded-md border border-theme/40 bg-white p-3 shadow-sm"
            >
              {!disabled && (
                <button
                  type="button"
                  title="Remove this day"
                  onClick={() => removeDay(day.date)}
                  className="absolute right-1.5 top-1.5 rounded p-1 text-red-500 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <span className="mb-2 text-center text-[13px] font-semibold text-black">
                {moment(day.date, 'YYYY-MM-DD').format('DD MMM, YYYY')}
                <br />
                <span className="font-normal">
                  {moment(day.date, 'YYYY-MM-DD').format('dddd')}
                </span>
              </span>
              {showHours ? (
                <div className="flex items-center gap-1">
                  <Input
                    type="number"
                    step="0.5"
                    min="0"
                    max="24"
                    className="h-8 w-20 text-center text-sm font-semibold"
                    value={day.hours}
                    disabled={disabled}
                    onChange={(e) => updateHours(day.date, e.target.value)}
                  />
                  <span className="text-xs text-black">h</span>
                </div>
              ) : (
                <span className="text-xs text-black">Full day</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default LeaveDaysEditor;
