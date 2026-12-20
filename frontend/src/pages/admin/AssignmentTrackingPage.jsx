import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { fmtDateTime } from '../../lib/format';
import { EmptyState, ErrorMessage, PageHeader, ProgressBar, Spinner, StatusBadge } from '../../components/ui';

export default function AssignmentTrackingPage() {
  const { id } = useParams();
  const { data, error, loading } = useAsync(async () => {
    const [t, a] = await Promise.all([api.get(`/admin/assignments/${id}/tracking`), api.get(`/assignments/${id}`)]);
    return { ...t, details: a.assignment };
  }, [id]);
  const [view, setView] = useState('groups');

  if (loading) return <Spinner />;
  if (error && !data) return <ErrorMessage error={error} />;
  const { assignment, summary, groups, students, details } = data;

  const tab = (key, label) => (
    <button
      onClick={() => setView(key)}
      className={`rounded-lg px-3 py-1.5 text-sm font-medium ${view === key ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
    >
      {label}
    </button>
  );

  return (
    <>
      <PageHeader title={assignment.title} subtitle={`Due ${fmtDateTime(assignment.dueDate)} · ${details.assignToAll ? 'Assigned to all students' : 'Assigned to selected groups'}`}>
        <a href={details.onedriveLink} target="_blank" rel="noopener noreferrer" className="btn-secondary">OneDrive ↗</a>
        <Link to={`/admin/assignments/${id}/edit`} className="btn-secondary">Edit</Link>
      </PageHeader>

      {details.description && <p className="mb-6 max-w-3xl whitespace-pre-line text-sm text-slate-600">{details.description}</p>}

      <div className="card mb-6 max-w-xl">
        <ProgressBar percent={summary.percent} label={`${summary.confirmed} of ${summary.totalGroups} groups confirmed`} />
      </div>

      <div className="mb-4 flex gap-2">{tab('groups', `Group-wise (${groups.length})`)}{tab('students', `Student-wise (${students.length})`)}</div>

      {groups.length === 0 ? (
        <EmptyState title="No groups are assigned yet">Submissions appear once students form groups.</EmptyState>
      ) : view === 'groups' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Group</th><th className="px-4 py-3">Members</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Confirmed by</th><th className="px-4 py-3">When</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {groups.map((g) => (
                <tr key={g.groupId}>
                  <td className="px-4 py-3 font-medium text-slate-900">{g.groupName}</td>
                  <td className="px-4 py-3 text-slate-600">{g.members.map((m) => m.name).join(', ') || '—'}</td>
                  <td className="px-4 py-3"><div className="flex gap-1"><StatusBadge status={g.status} />{g.late && <StatusBadge status="late" />}</div></td>
                  <td className="px-4 py-3 text-slate-600">{g.confirmedBy || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{fmtDateTime(g.confirmedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Student</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Group</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={`${s.groupId}-${s.studentId}`}>
                  <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                  <td className="px-4 py-3 text-slate-600">{s.email}</td>
                  <td className="px-4 py-3 text-slate-600">{s.groupName}</td>
                  <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
