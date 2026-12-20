import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { fmtDate, fmtDateTime, isOverdue } from '../../lib/format';
import { EmptyState, ErrorMessage, PageHeader, ProgressBar, Spinner, StatusBadge } from '../../components/ui';
import SubmissionModal from '../../components/SubmissionModal';

export default function AssignmentsPage() {
  const { data, error, loading, reload } = useAsync(async () => {
    const [a, g] = await Promise.all([api.get('/assignments'), api.get('/groups')]);
    return { assignments: a.assignments, groups: g.groups };
  });
  const [target, setTarget] = useState(null);

  if (loading) return <Spinner />;
  if (error && !data) return <ErrorMessage error={error} />;
  const { assignments, groups } = data;

  return (
    <>
      <PageHeader title="Assignments" subtitle="Submit your work on OneDrive, then confirm the submission for your group." />

      {groups.length === 0 ? (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          You are not in a group yet. <Link to="/groups" className="font-medium underline">Create or join a group</Link> to confirm submissions.
        </div>
      ) : (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <div key={g.id} className="card">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="truncate font-medium text-slate-900">{g.name}</p>
                {g.progress.total > 0 && g.progress.percent === 100 && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">🏅 All done</span>
                )}
              </div>
              <ProgressBar percent={g.progress.percent} label={`${g.progress.confirmed} of ${g.progress.total} confirmed`} />
            </div>
          ))}
        </div>
      )}

      {assignments.length === 0 ? (
        <EmptyState title="No assignments yet">Your professor hasn&apos;t posted any assignments.</EmptyState>
      ) : (
        <ul className="space-y-4">
          {assignments.map((a) => (
            <li key={a.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-slate-900">{a.title}</h2>
                  <p className={`mt-0.5 text-sm ${isOverdue(a.dueDate) ? 'text-red-600' : 'text-slate-500'}`}>
                    Due {fmtDateTime(a.dueDate)}
                  </p>
                </div>
                <a className="btn-secondary" href={a.onedriveLink} target="_blank" rel="noopener noreferrer">
                  Open OneDrive link ↗
                </a>
              </div>

              {a.description && <p className="mt-3 whitespace-pre-line text-sm text-slate-600">{a.description}</p>}

              <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                {a.submissions.length === 0 ? (
                  <p className="pt-3 text-sm text-slate-500">
                    {groups.length === 0 ? 'Join a group to submit.' : 'Not assigned to any of your groups.'}
                  </p>
                ) : (
                  a.submissions.map((s) => (
                    <div key={s.groupId} className="flex flex-wrap items-center justify-between gap-2 pt-3 first:pt-3">
                      <div>
                        <p className="text-sm font-medium text-slate-800">{s.groupName}</p>
                        {s.status === 'confirmed' && <p className="text-xs text-slate-500">Confirmed {fmtDate(s.confirmedAt)}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={s.status} />
                        {s.late && <StatusBadge status="late" />}
                        {s.status === 'not_submitted' && isOverdue(a.dueDate) && <StatusBadge status="overdue" />}
                        {s.status !== 'confirmed' && (
                          <button className="btn-primary" onClick={() => setTarget({ assignment: a, submission: s })}>
                            {s.status === 'pending' ? 'Confirm now' : 'Mark as submitted'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {target && <SubmissionModal target={target} onClose={() => setTarget(null)} onDone={reload} />}
    </>
  );
}
