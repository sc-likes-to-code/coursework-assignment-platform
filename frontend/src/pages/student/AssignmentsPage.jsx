import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, CheckCircle2, ExternalLink, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { dueInfo } from '../../lib/hooks';
import { fmtDate } from '../../lib/format';
import { EmptyState, ErrorMessage, PageHeader, PageSkeleton, ProgressBar, Segmented, StatusMark } from '../../components/ui';
import SubmissionModal from '../../components/SubmissionModal';

const TONE = { ok: 'text-ok', bad: 'text-bad', gold: 'text-gold', muted: 'text-ink-3' };

function DateBlock({ date, tone }) {
  const d = new Date(date);
  const edge = tone === 'bad' ? 'border-bad/50' : tone === 'gold' ? 'border-gold/50' : 'border-line';
  return (
    <div className={`flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-md border bg-sunken transition-colors duration-200 ${edge}`} aria-hidden>
      <span className="text-xs font-medium text-ink-2">{d.toLocaleString(undefined, { month: 'short' })}</span>
      <span className="font-serif text-2xl font-semibold leading-none text-ink">{d.getDate()}</span>
    </div>
  );
}

function AssignmentRow({ a, index, onSubmit }) {
  const done = a.submissions.length > 0 && a.submissions.every((s) => s.status === 'confirmed');
  const due = dueInfo(a.dueDate, done);
  return (
    <li className="enter flex gap-4 p-5 transition-colors duration-150 hover:bg-sunken/60 sm:gap-5" style={{ '--i': Math.min(index, 8) + 2 }}>
      <DateBlock date={a.dueDate} tone={due.tone} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="font-serif text-[1.2rem] font-semibold text-ink">{a.title}</h2>
          <span className={`text-sm font-medium ${TONE[due.tone]}`}>{due.label}</span>
        </div>
        {a.description && <p className="mt-1 line-clamp-2 max-w-2xl whitespace-pre-line text-ink-2">{a.description}</p>}

        <a className="link group mt-2.5 inline-flex items-center gap-1.5 text-sm" href={a.onedriveLink} target="_blank" rel="noopener noreferrer">
          Open submission folder on OneDrive
          <ExternalLink size={14} className="transition-transform duration-150 group-hover:-translate-y-px group-hover:translate-x-0.5" aria-hidden />
        </a>

        <div className="mt-4 divide-y divide-line rounded-md border border-line">
          {a.submissions.length === 0 ? (
            <p className="px-3.5 py-3 text-sm text-ink-3">Not assigned to any of your groups.</p>
          ) : (
            a.submissions.map((s) => (
              <div key={s.groupId} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{s.groupName}</p>
                  {s.status === 'confirmed' && <p className="text-xs text-ink-3">Confirmed {fmtDate(s.confirmedAt)}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <StatusMark status={s.late ? 'late' : s.status === 'not_submitted' && new Date(a.dueDate) < new Date() ? 'overdue' : s.status} />
                  {s.status !== 'confirmed' && (
                    <button className="btn-primary" onClick={() => onSubmit({ assignment: a, submission: s })}>
                      {s.status === 'pending' ? 'Confirm now' : 'Mark as submitted'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </li>
  );
}

export default function AssignmentsPage() {
  const { data, error, loading, reload } = useAsync(async () => {
    const [a, g] = await Promise.all([api.get('/assignments'), api.get('/groups')]);
    return { assignments: a.assignments, groups: g.groups };
  });
  const [target, setTarget] = useState(null);
  const [filter, setFilter] = useState('all');

  const view = useMemo(() => {
    if (!data) return { list: [], counts: {} };
    const isDone = (a) => a.submissions.length > 0 && a.submissions.every((s) => s.status === 'confirmed');
    const todo = data.assignments.filter((a) => a.submissions.length > 0 && !isDone(a));
    const done = data.assignments.filter(isDone);
    const list = filter === 'todo' ? todo : filter === 'done' ? done : data.assignments;
    return { list, counts: { all: data.assignments.length, todo: todo.length, done: done.length } };
  }, [data, filter]);

  if (loading) return <PageSkeleton />;
  if (error && !data) return <ErrorMessage error={error} />;
  const { groups } = data;

  return (
    <>
      <PageHeader title="Assignments" subtitle="Upload to the OneDrive folder, then confirm the submission for your group." />

      {groups.length === 0 ? (
        <div className="enter mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold/40 bg-gold-soft px-4 py-3 text-sm text-ink" style={{ '--i': 1 }}>
          <span className="flex items-center gap-2"><Users size={17} className="text-gold" aria-hidden /> You&apos;re not in a group yet, so you can&apos;t confirm submissions.</span>
          <Link to="/groups" className="btn-secondary">Create or join a group</Link>
        </div>
      ) : (
        <section className="panel enter mb-6 divide-y divide-line" style={{ '--i': 1 }} aria-label="Group progress">
          {groups.map((g) => (
            <div key={g.id} className="grid items-center gap-x-8 gap-y-2 px-5 py-4 sm:grid-cols-[minmax(0,14rem)_1fr]">
              <div>
                <p className="font-medium text-ink">{g.name}</p>
                <p className="text-sm text-ink-2">
                  {g.progress.total > 0 && g.progress.percent === 100 ? (
                    <span className="inline-flex items-center gap-1 text-ok"><CheckCircle2 size={14} aria-hidden /> All assignments confirmed</span>
                  ) : (
                    `${g.members.length} member${g.members.length === 1 ? '' : 's'}`
                  )}
                </p>
              </div>
              <ProgressBar percent={g.progress.percent} detail={`${g.progress.confirmed} of ${g.progress.total} confirmed`} label="Progress" />
            </div>
          ))}
        </section>
      )}

      {data.assignments.length > 0 && (
        <div className="enter mb-4" style={{ '--i': 2 }}>
          <Segmented
            label="Filter assignments"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', count: view.counts.all },
              { value: 'todo', label: 'To do', count: view.counts.todo },
              { value: 'done', label: 'Submitted', count: view.counts.done },
            ]}
          />
        </div>
      )}

      {data.assignments.length === 0 ? (
        <EmptyState icon={BookOpenCheck} title="No assignments yet">Your professor hasn&apos;t posted any. They&apos;ll appear here with a due date and a submission link.</EmptyState>
      ) : view.list.length === 0 ? (
        <EmptyState icon={CheckCircle2} title={filter === 'todo' ? 'Nothing left to do' : 'Nothing submitted yet'}>
          {filter === 'todo' ? 'Every assignment for your groups is confirmed.' : 'Confirmed assignments will be listed here.'}
        </EmptyState>
      ) : (
        <ul key={filter} className="panel divide-y divide-line overflow-hidden">
          {view.list.map((a, i) => (
            <AssignmentRow key={a.id} a={a} index={i} onSubmit={setTarget} />
          ))}
        </ul>
      )}

      {target && <SubmissionModal target={target} onClose={() => setTarget(null)} onDone={reload} />}
    </>
  );
}
