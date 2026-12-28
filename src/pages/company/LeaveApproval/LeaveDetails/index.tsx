import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CheckCircle,
  Clock3,
  History,
  RotateCcw,
  Send,
  Tag,
  Trash2,
  XCircle
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import axiosInstance from '@/lib/axios';
import moment from '@/lib/moment-setup';

import LeaveDaysEditor from './components/LeaveDaysEditor';
import LeaveDocuments from './components/LeaveDocuments';
import LeaveHistory from './components/LeaveHistory';
import RotaPreviewDialog from './components/RotaPreviewDialog';
import ConfirmActionDialog from './components/ConfirmActionDialog';
import {
  EditableDay,
  LEAVE_TYPE_LABELS,
  LeaveDetails,
  RotaPreview,
  formatHours,
  hasHours,
  toDateKey
} from './components/types';

const STATUS_PILL: Record<string, string> = {
  approved: 'bg-green-50 text-green-700 ring-green-200',
  rejected: 'bg-red-50 text-red-700 ring-red-200',
  pending: 'bg-amber-50 text-amber-700 ring-amber-200'
};

const STATUS_DOT: Record<string, string> = {
  approved: 'bg-green-500',
  rejected: 'bg-red-500',
  pending: 'bg-amber-500'
};

/** Editable days from a saved leave (falls back to its date range) */
const toEditableDays = (
  leave: LeaveDetails,
  withHours: boolean
): EditableDay[] => {
  const days =
    leave.leaveDays && leave.leaveDays.length > 0
      ? leave.leaveDays.map((d) => ({
          date: toDateKey(d.leaveDate),
          hours: withHours ? String(d.duration ?? 0) : '0'
        }))
      : (() => {
          const out: EditableDay[] = [];
          const cur = moment(leave.startDate).startOf('day');
          const end = moment(leave.endDate).startOf('day');
          while (cur.isSameOrBefore(end, 'day')) {
            out.push({ date: cur.format('YYYY-MM-DD'), hours: '0' });
            cur.add(1, 'day');
          }
          return out;
        })();
  const unique = new Map(days.map((d) => [d.date, d]));
  return [...unique.values()].sort((a, b) => a.date.localeCompare(b.date));
};

/** Comparable form of what the user can edit, for the "has changes" check */
const snapshotOf = (days: EditableDay[], reason: string, documents: string[]) =>
  JSON.stringify({
    days: days.map((d) => [d.date, Number(parseFloat(d.hours) || 0)]),
    reason: reason.trim(),
    documents
  });

const LeaveDetailsPage: React.FC = () => {
  const { id: companyId, leaveId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const user = useSelector((state: any) => state.auth?.user) || null;

  const [leave, setLeave] = useState<LeaveDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hoursPerDay, setHoursPerDay] = useState(8);

  const [days, setDays] = useState<EditableDay[]>([]);
  const [reason, setReason] = useState('');
  const [documents, setDocuments] = useState<string[]>([]);
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<'approve' | 'update'>(
    'approve'
  );
  const [preview, setPreview] = useState<RotaPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [confirmAction, setConfirmAction] = useState<
    'reject' | 'delete' | null
  >(null);
  const [actionBusy, setActionBusy] = useState(false);

  const showHours = hasHours(leave?.holidayType);
  const editable = leave?.status === 'pending' || leave?.status === 'approved';
  const employeeName = leave
    ? `${leave.userId?.firstName || ''} ${leave.userId?.lastName || ''}`.trim()
    : '';

  const loadLeave = useCallback(async () => {
    if (!leaveId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await axiosInstance.get(`/hr/leave/${leaveId}/details`);
      const data: LeaveDetails = res.data?.data;
      const withHours = hasHours(data.holidayType);
      const initialDays = toEditableDays(data, withHours);
      const initialReason = data.reason || '';
      const initialDocs = data.documents || [];
      setLeave(data);
      setDays(initialDays);
      setReason(initialReason);
      setDocuments(initialDocs);
      setSavedSnapshot(snapshotOf(initialDays, initialReason, initialDocs));
      setFormError(null);
    } catch (err: any) {
      setLoadError(
        err.response?.data?.message || 'Unable to load this leave request.'
      );
    } finally {
      setLoading(false);
    }
  }, [leaveId]);

  useEffect(() => {
    loadLeave();
  }, [loadLeave]);

  // Employee's contracted hours per day, used for newly added days
  useEffect(() => {
    if (!leave?.userId?._id || !leave.holidayYear) return;
    axiosInstance
      .get(
        `/hr/holidays?userId=${leave.userId._id}&year=${leave.holidayYear}&limit=all`
      )
      .then((res) => {
        const data = res.data?.data?.result || res.data?.data || res.data;
        const record = Array.isArray(data)
          ? data.find((r: any) => r.year === leave.holidayYear) || data[0]
          : data;
        setHoursPerDay(record?.hoursPerDay || 8);
      })
      .catch(() => setHoursPerDay(8));
  }, [leave?.userId?._id, leave?.holidayYear]);

  const isDirty = useMemo(
    () => !!leave && snapshotOf(days, reason, documents) !== savedSnapshot,
    [leave, days, reason, documents, savedSnapshot]
  );

  const totalHours = days.reduce(
    (acc, d) => acc + (parseFloat(d.hours) || 0),
    0
  );

  const resetChanges = () => {
    if (!leave) return;
    const initialDays = toEditableDays(leave, showHours);
    setDays(initialDays);
    setReason(leave.reason || '');
    setDocuments(leave.documents || []);
    setFormError(null);
  };

  const validate = (): string | null => {
    if (days.length === 0) return 'Add at least one day to the leave.';
    if (showHours) {
      const bad = days.find((d) => {
        const h = parseFloat(d.hours);
        return isNaN(h) || h < 0 || h > 24;
      });
      if (bad)
        return `Hours on ${moment(bad.date).format('DD MMM YYYY')} must be between 0 and 24.`;
    }
    if (leave?.holidayType === 'holiday' && totalHours < 1)
      return 'Total hours must be at least 1 for holidays.';
    return null;
  };

  const leaveDaysPayload = () =>
    days.map((d) => {
      const hours = showHours ? parseFloat(d.hours) || 0 : 0;
      return {
        leaveDate: `${d.date}T00:00:00.000Z`,
        leaveType:
          leave?.holidayType === 'holiday'
            ? hours > 0
              ? 'paid'
              : 'dayoff'
            : 'unpaid',
        duration: hours
      };
    });

  const openPreview = async (mode: 'approve' | 'update') => {
    const err = validate();
    setFormError(err);
    if (err || !leave) return;

    setPreviewMode(mode);
    setPreview(null);
    setPreviewOpen(true);
    setPreviewLoading(true);
    try {
      const res = await axiosInstance.post(
        `/hr/leave/${leave._id}/rota-preview`,
        {
          leaveDays: leaveDaysPayload()
        }
      );
      setPreview(res.data?.data);
    } catch (e: any) {
      setPreviewOpen(false);
      toast({
        title: 'Could not load the rota for these days',
        description: e.response?.data?.message,
        variant: 'destructive'
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  const submitApproval = async (rotaDepartmentId: string) => {
    if (!leave) return;
    setSubmitting(true);
    try {
      const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
      const payload: Record<string, unknown> = {
        startDate: `${sorted[0].date}T00:00:00.000Z`,
        endDate: `${sorted[sorted.length - 1].date}T00:00:00.000Z`,
        totalDays: days.length,
        totalHours: showHours ? totalHours : 0,
        reason,
        documents,
        leaveDays: leaveDaysPayload(),
        actionUserId: user?._id
      };
      if (rotaDepartmentId) payload.rotaDepartmentId = rotaDepartmentId;
      if (previewMode === 'approve') payload.status = 'approved';

      await axiosInstance.patch(`/hr/leave/${leave._id}`, payload);
      toast({
        title:
          previewMode === 'approve'
            ? 'Leave approved and rota updated.'
            : 'Leave updated and rota replaced.'
      });
      setPreviewOpen(false);
      await loadLeave();
    } catch (e: any) {
      toast({
        title:
          previewMode === 'approve'
            ? 'Failed to approve leave'
            : 'Failed to update leave',
        description: e.response?.data?.message || 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const runConfirmAction = async () => {
    if (!leave || !confirmAction) return;
    setActionBusy(true);
    try {
      if (confirmAction === 'reject') {
        await axiosInstance.patch(`/hr/leave/${leave._id}`, {
          status: 'rejected',
          actionUserId: user?._id
        });
        toast({ title: 'Leave request rejected.' });
        setConfirmAction(null);
        await loadLeave();
      } else {
        await axiosInstance.delete(`/hr/leave/${leave._id}`);
        toast({ title: 'Leave request deleted.' });
        navigate(`/company/${companyId}/leave-approval`);
      }
    } catch (e: any) {
      toast({
        title:
          confirmAction === 'reject'
            ? 'Failed to reject leave'
            : 'Failed to delete leave',
        description: e.response?.data?.message || 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setActionBusy(false);
    }
  };

  const goBack = () => navigate(`/company/${companyId}/leave-approval`);

  if (loading && !leave) {
    return (
      <div className="flex justify-center py-20">
        <BlinkingDots size="large" color="bg-theme" />
      </div>
    );
  }

  if (loadError || !leave) {
    return (
      <Card>
        <CardContent className="space-y-4 py-10 text-center">
          <p className="text-black">
            {loadError || 'Leave request not found.'}
          </p>
          <Button variant="outline" onClick={goBack}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to leave requests
          </Button>
        </CardContent>
      </Card>
    );
  }

  const departmentNames =
    (leave.userId?.departmentId || [])
      .map((d) => d.departmentName)
      .filter(Boolean)
      .join(', ') || '—';
  // One date when the leave starts and ends on the same day, otherwise a range
  const firstDay = days[0]?.date;
  const lastDay = days[days.length - 1]?.date;
  const period = !firstDay
    ? '—'
    : firstDay === lastDay
      ? moment(firstDay).format('DD MMM YYYY')
      : `${moment(firstDay).format('DD MMM YYYY')} – ${moment(lastDay).format('DD MMM YYYY')}`;
  const historyCount = leave.history?.length || 0;

  const stats = [
    { label: 'Leave Period', value: period, icon: CalendarRange },
    {
      label: 'Total Days',
      value: `${days.length} day${days.length === 1 ? '' : 's'}`,
      icon: CalendarDays
    },
    ...(showHours
      ? [{ label: 'Total Hours', value: formatHours(totalHours), icon: Clock3 }]
      : []),
    { label: 'Department', value: departmentNames, icon: Building2 }
  ];

  return (
    <>
      <Card className="flex flex-col overflow-hidden shadow-sm lg:h-[95vh]">
        {/* ── Header ── */}
        <div className="flex-shrink-0 border-b border-gray-200">
          {/* Title row: back button, name and meta */}
          <div className="flex flex-wrap items-start justify-between gap-4 px-6 pt-6">
            <div className="flex items-center gap-4">
              <Button
                size="icon"
                className="h-10 w-10 flex-shrink-0"
                onClick={goBack}
                title="Back to leave requests"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div className="space-y-1.5">
                <h1 className="text-2xl font-semibold leading-tight text-black">
                  {employeeName}
                </h1>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-black">
                  <span className="flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5 text-theme" />
                    {LEAVE_TYPE_LABELS[leave.holidayType] || leave.holidayType}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5 text-theme" />
                    Holiday year {leave.holidayYear}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Send className="h-3.5 w-3.5 text-theme" />
                    Requested {moment(leave.createdAt).format('DD MMM YYYY')}
                  </span>
                </div>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${STATUS_PILL[leave.status]}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${STATUS_DOT[leave.status]}`}
              />
              {leave.status}
            </span>
          </div>

          {/* Summary tiles */}
          <div
            className={`grid grid-cols-1 gap-3 px-6 pb-4 pt-4 sm:grid-cols-2 ${
              stats.length === 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'
            }`}
          >
            {stats.map((s) => (
              <div
                key={s.label}
                className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3"
              >
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md bg-theme/10">
                  <s.icon className="h-4 w-4 text-theme" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-black">
                    {s.label}
                  </p>
                  <p
                    className="truncate text-sm font-semibold text-black"
                    title={s.value}
                  >
                    {s.value}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_380px]">
          {/* ── Left: details (scrolls on its own) ── */}
          <div className="space-y-5 px-6 py-5 lg:min-h-0 lg:overflow-y-auto">
            <section>
              <LeaveDaysEditor
                days={days}
                onChange={(next) => {
                  setDays(next);
                  setFormError(null);
                }}
                showHours={showHours}
                defaultHours={
                  leave.holidayType === 'holiday' ||
                  leave.holidayType === 'sick'
                    ? hoursPerDay
                    : 0
                }
                disabled={!editable}
              />
            </section>

            <section className="space-y-2">
              <Label
                htmlFor="reason"
                className="text-sm font-semibold text-black"
              >
                Reason
              </Label>
              <Textarea
                id="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={!editable}
                placeholder="Employee's reason for leave..."
                className="min-h-[70px] resize-none"
              />
            </section>

            {leave.holidayType === 'sick' && (
              <section>
                <LeaveDocuments
                  documents={documents}
                  onChange={setDocuments}
                  entityId={leave.userId?._id || user?._id}
                  disabled={!editable}
                />
              </section>
            )}

            {formError && (
              <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                {formError}
              </p>
            )}
          </div>

          {/* ── Right: activity log ── */}
          <aside className="flex flex-col border-t border-gray-200 lg:min-h-0 lg:border-l lg:border-t-0">
            <div className="flex flex-shrink-0 items-center justify-between border-b border-gray-200 px-5 py-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-black">
                <History className="h-4 w-4 text-theme" />
                Activity Log
              </h2>
              {/* <span className="rounded-full bg-theme/10 px-2 py-0.5 text-xs font-semibold text-theme">
                {historyCount}
              </span> */}
            </div>
            <ScrollArea className="h-[300px] lg:h-auto lg:min-h-0 lg:flex-1">
              <div className="px-5 py-4">
                {historyCount > 0 ? (
                  <LeaveHistory
                    history={leave.history || []}
                    showHours={showHours}
                  />
                ) : (
                  <p className="py-10 text-center text-sm text-black">
                    No activity yet.
                  </p>
                )}
              </div>
            </ScrollArea>
          </aside>
        </div>

        {/* ── Footer: actions ── */}
        <div className="flex flex-shrink-0 flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-white px-6 py-4">
          <div>
            {leave.status !== 'rejected' ? (
              <Button
                variant="destructive"
                onClick={() => setConfirmAction('reject')}
              >
                <XCircle className="mr-2 h-4 w-4" />
                Reject
              </Button>
            ) : (
              <Button
                variant="destructive"
                onClick={() => setConfirmAction('delete')}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </Button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {editable && isDirty && (
              <Button variant="outline" onClick={resetChanges}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Discard Changes
              </Button>
            )}
            {leave.status === 'pending' && (
              <Button onClick={() => openPreview('approve')}>
                <CheckCircle className="mr-2 h-4 w-4" />
                Approve
              </Button>
            )}
            {leave.status === 'approved' && isDirty && (
              <Button onClick={() => openPreview('update')}>
                <CheckCircle className="mr-2 h-4 w-4" />
                Update
              </Button>
            )}
          </div>
        </div>
      </Card>

      <RotaPreviewDialog
        open={previewOpen}
        mode={previewMode}
        employeeName={employeeName}
        preview={preview}
        loading={previewLoading}
        submitting={submitting}
        onCancel={() => setPreviewOpen(false)}
        onConfirm={submitApproval}
      />

      <ConfirmActionDialog
        open={confirmAction !== null}
        title={
          confirmAction === 'delete'
            ? 'Delete Leave Request'
            : leave.status === 'approved'
              ? 'Reject Approved Leave'
              : 'Confirm Rejection'
        }
        message={
          <>
            {confirmAction === 'delete'
              ? 'You are about to permanently delete the rejected leave request for '
              : 'You are about to reject the leave request for '}
            <strong>{employeeName}</strong>.
          </>
        }
        warning={
          confirmAction === 'delete'
            ? 'This cannot be undone. The leave record will be removed entirely.'
            : leave.status === 'approved'
              ? 'The rota created for this leave will be deleted and cannot be recovered. The allowance will be recalculated.'
              : undefined
        }
        confirmLabel={
          confirmAction === 'delete' ? 'Confirm Delete' : 'Confirm Rejection'
        }
        busy={actionBusy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={runConfirmAction}
      />
    </>
  );
};

export default LeaveDetailsPage;
