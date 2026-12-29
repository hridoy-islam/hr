import React from 'react';
import moment from '@/lib/moment-setup';
import { LeaveHistoryEntry } from './types';

interface Props {
  history: LeaveHistoryEntry[];
  showHours: boolean;
}

const DOT_STYLE: Record<string, string> = {
  created: 'bg-theme ring-theme/40',
  approved: 'bg-green-500 ring-green-300',
  updated: 'bg-amber-500 ring-amber-300',
  rejected: 'bg-red-500 ring-red-300'
};

// Work out what happened from the stored details, or from the message for
// entries that have none (the "created" entry)
const getAction = (log: LeaveHistoryEntry) => {
  const action = log.details?.action;
  if (action === 'approved' || action === 'rejected') return action;
  if (action) return 'updated';
  const msg = log.message.toLowerCase();
  if (msg.includes('created')) return 'created';
  if (msg.includes('approved the')) return 'approved';
  if (msg.includes('rejected')) return 'rejected';
  if (msg.includes('updated') || msg.includes('changed')) return 'updated';
  return '';
};

const getActorName = (log: LeaveHistoryEntry) => {
  if (log.details?.by?.name) return log.details.by.name;
  const u = log.userId;
  if (u && typeof u === 'object') {
    const name = u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim();
    if (name) return name;
  }
  return 'the admin';
};

// "a", "a and b", "a, b and c"
const joinList = (items: string[]) =>
  items.length <= 1
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const hoursText = (h: number) => `${h} hour${h === 1 ? '' : 's'}`;

// Show the person's name in bold wherever it appears in the text
const boldName = (text: string, name: string): React.ReactNode =>
  text.split(name).map((part, i) => (
    <React.Fragment key={i}>
      {i > 0 && <strong className="font-bold">{name}</strong>}
      {part}
    </React.Fragment>
  ));

const LeaveHistory: React.FC<Props> = ({ history, showHours }) => {
  if (!history.length) return null;

  return (
    <ol className="space-y-3">
      {[...history].reverse().flatMap((log, idx) => {
        const action = getAction(log);
        const when = moment(log.createdAt);
        const at = `at ${when.format('h:mm A')} on ${when.format('DD MMM YYYY')}`;

        const actorName = getActorName(log);
        const sentence = action ? (
          <>
            Leave request {action} by{' '}
            <strong className="font-bold">{actorName}</strong> {at}.
          </>
        ) : (
          boldName(log.message.replace(/\s+at$/, ''), actorName)
        );

        const rows: { key: string; dot: string; text: React.ReactNode }[] = [
          { key: `${idx}`, dot: action, text: sentence }
        ];

        // An approval gets a follow-up log saying which days (and hours) were
        // approved; the list is newest first, so it goes above the approval line
        const days = log.details?.days || [];
        if (action === 'approved' && days.length > 0) {
          const parts = days.map((d) => {
            const date = moment(d.date, 'YYYY-MM-DD').format('DD MMMM YYYY');
            return showHours
              ? `${hoursText(Number(d.hours) || 0)} on ${date}`
              : date;
          });
          rows.unshift({
            key: `${idx}-days`,
            dot: 'approved',
            text: `The approved leave consists of ${joinList(parts)}.`
          });
        }

        return rows.map((row) => (
          <li key={row.key} className="flex items-start gap-2.5">
            <span
              className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ring-2 ${
                DOT_STYLE[row.dot] || 'bg-theme ring-theme/40'
              }`}
              aria-hidden
            />
            <p className="text-sm leading-snug text-black">{row.text}</p>
          </li>
        ));
      })}
    </ol>
  );
};

export default LeaveHistory;
