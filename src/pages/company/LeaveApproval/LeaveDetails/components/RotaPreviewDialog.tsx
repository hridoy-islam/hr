import React, { useEffect, useState } from 'react';
import { AlertTriangle, CalendarCheck, Info } from 'lucide-react';
import Select from 'react-select';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import {
  ExistingRota,
  RotaPreview,
  formatDay,
  formatHours,
  isNTRota
} from './types';

interface Props {
  open: boolean;
  mode: 'approve' | 'update';
  employeeName: string;
  preview: RotaPreview | null;
  loading: boolean;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: (rotaDepartmentId: string) => void;
}

const RotaLine: React.FC<{ rota: ExistingRota }> = ({ rota }) => (
  <div className="flex flex-wrap items-center gap-x-2 text-sm text-black">
    <span className="font-semibold">{rota.departmentName || 'Department'}</span>
    <span>·</span>
    <span>{rota.shiftName || rota.leaveType || 'Shift'}</span>
    {!isNTRota(rota) && (
      <span className="font-semibold">{formatHours(rota.hours)}</span>
    )}
  </div>
);

const RotaPreviewDialog: React.FC<Props> = ({
  open,
  mode,
  employeeName,
  preview,
  loading,
  submitting,
  onCancel,
  onConfirm
}) => {
  const [departmentId, setDepartmentId] = useState('');
  const [departmentError, setDepartmentError] = useState('');

  // One department: it is used automatically. Several departments: the admin
  // must pick one when approving; an update keeps the department already used.
  useEffect(() => {
    if (!preview) return;
    const depts = preview.departments || [];
    setDepartmentError('');
    if (depts.length === 1) setDepartmentId(depts[0]._id);
    else if (depts.length > 1 && mode === 'update')
      setDepartmentId(preview.selectedDepartmentId || '');
    else setDepartmentId('');
  }, [preview, mode]);

  const departments = preview?.departments || [];
  const departmentOptions = departments.map((d) => ({
    value: d._id,
    label: d.departmentName || 'Department'
  }));
  const needsDepartment = departments.length > 1;

  const handleConfirm = () => {
    if (needsDepartment && !departmentId) {
      setDepartmentError('Please select a department');
      return;
    }
    onConfirm(departmentId);
  };
  const shift = preview?.primaryShiftType || '';
  const hasHours = shift === 'AL' || shift === 'S';
  // Only the actual rota is listed here; planned rota is not shown
  const onlyRota = (list: ExistingRota[]) =>
    list.filter((r) => r.source === 'rota');
  const previewDays = (preview?.days || []).map((d) => ({
    ...d,
    existing: onlyRota(d.existing)
  }));
  const removedWithRota = (preview?.removedDays || [])
    .map((d) => ({ ...d, existing: onlyRota(d.existing) }))
    .filter((d) => d.existing.length > 0);
  const hasExistingRota =
    previewDays.some((d) => d.existing.length > 0) ||
    removedWithRota.length > 0;

  const newRotaFor = (hours: number) =>
    departments.map((dept) => {
      const isTarget = dept._id === departmentId;
      const code = isTarget ? shift : 'NT';
      return (
        <div
          key={dept._id}
          className="flex flex-wrap items-center gap-x-2 text-sm text-black"
        >
          <span className="font-semibold">
            {dept.departmentName || 'Department'}
          </span>
          <span>·</span>
          <span
            className={
              isTarget
                ? 'rounded bg-green-100 px-1.5 py-0.5 font-semibold text-green-800'
                : 'font-medium'
            }
          >
            {code}
          </span>
          {isTarget && hasHours && (
            <span className="font-semibold">{formatHours(hours)}</span>
          )}
        </div>
      );
    });

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !submitting && onCancel()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[760px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-black">
            <CalendarCheck className="h-5 w-5 text-theme" />
            {mode === 'approve'
              ? 'Confirm Approval'
              : 'Confirm Update'} for {employeeName}
          </DialogTitle>
        </DialogHeader>

        {loading || !preview ? (
          <div className="flex justify-center py-10">
            <BlinkingDots size="large" color="bg-theme" />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Department choice */}
            {departments.length === 0 && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                This employee has no department, so no rota will be created for
                these days.
              </div>
            )}

            {needsDepartment && (
              <div className="space-y-1.5 rounded-lg border border-gray-200 p-3">
                <label
                  htmlFor="rota-department"
                  className="text-sm font-semibold text-black"
                >
                  Which department takes the {shift} rota?{' '}
                  <span className="text-red-600">*</span>
                </label>
                <p className="text-xs text-black">
                  The other departments get an NT rota for these days
                  automatically.
                </p>
                <Select
                  inputId="rota-department"
                  options={departmentOptions}
                  value={
                    departmentOptions.find((o) => o.value === departmentId) ||
                    null
                  }
                  onChange={(opt) => {
                    setDepartmentId(opt?.value || '');
                    setDepartmentError('');
                  }}
                  placeholder="Select department"
                  isDisabled={submitting}
                  styles={{
                    control: (base) => ({
                      ...base,
                      minHeight: '40px',
                      fontSize: '14px',
                      borderColor: departmentError
                        ? '#ef4444'
                        : base.borderColor,
                      '&:hover': {
                        borderColor: departmentError
                          ? '#ef4444'
                          : base.borderColor
                      }
                    }),
                    option: (base) => ({ ...base, fontSize: '14px' }),
                    menu: (base) => ({ ...base, zIndex: 50 })
                  }}
                />
                {departmentError && (
                  <p className="text-xs font-medium text-red-600">
                    {departmentError}
                  </p>
                )}
              </div>
            )}

            {/* Per-day table */}
            <div className="overflow-hidden rounded-lg border border-gray-200">
              <table className="w-full text-left">
                <thead className="bg-gray-50 text-xs font-semibold uppercase text-black">
                  <tr>
                    <th className="px-3 py-2">Date</th>
                    {hasExistingRota && (
                      <th className="px-3 py-2">Current rota </th>
                    )}
                    <th className="px-3 py-2">After Approval</th>
                  </tr>
                </thead>
                <tbody>
                  {previewDays.map((day) => (
                    <tr
                      key={day.date}
                      className="border-t border-gray-200 align-top"
                    >
                      <td className="whitespace-nowrap px-3 py-2 text-sm font-semibold text-black">
                        {formatDay(day.date)}
                        {/* {hasHours && (
                          <div className="text-xs font-normal">
                            {formatHours(day.hours)} leave
                          </div>
                        )} */}
                      </td>
                      {hasExistingRota && (
                        <td className="space-y-1 px-3 py-2">
                          {day.existing.length === 0 ? (
                            <span className="text-sm text-black">No rota</span>
                          ) : (
                            day.existing.map((r) => (
                              <RotaLine key={r._id} rota={r} />
                            ))
                          )}
                        </td>
                      )}
                      <td className="space-y-1 px-3 py-2">
                        {departments.length === 0 ? (
                          <span className="text-sm text-black">None</span>
                        ) : needsDepartment && !departmentId ? (
                          <span className="text-sm text-black">
                            Select a department above
                          </span>
                        ) : (
                          newRotaFor(day.hours)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Days taken off an approved leave */}
            {removedWithRota.length > 0 && (
              <div className="space-y-2 rounded-lg border border-red-200 p-3">
                <p className="text-xs font-semibold text-red-800">
                  These days were removed from the leave. Their rota will be
                  deleted:
                </p>
                {removedWithRota.map((day) => (
                  <div key={day.date} className="space-y-1">
                    <p className="text-xs font-semibold text-black">
                      {formatDay(day.date)}
                    </p>
                    {day.existing.map((r) => (
                      <RotaLine key={r._id} rota={r} />
                    ))}
                  </div>
                ))}
              </div>
            )}
            {/* Warning or info about the rota */}
            {hasExistingRota ? (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                The current rota shown below will be deleted when you confirm.
                Deleted rota cannot be recovered.
              </div>
            ) : (
              departments.length > 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
                  <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  There is no rota on these days. The rota below will be created
                  with these hours.
                </div>
              )
            )}
          </div>
        )}

        <DialogFooter className="mt-2">
          <Button variant="outline" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={loading || !preview || submitting}
          >
            {submitting
              ? 'Saving...'
              : mode === 'approve'
                ? 'Confirm Approval'
                : 'Confirm Update'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default RotaPreviewDialog;
