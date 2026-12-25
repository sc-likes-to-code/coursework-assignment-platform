import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Crown, ExternalLink, Pencil, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { fmtDateTime } from '../../lib/format';
import { Avatar, DataTable, EmptyState, ErrorMessage, FigureBand, PageHeader, PageSkeleton, Segmented, Skeleton, StatusBadge, TypeBadge } from '../../components/ui';

const FILTERS = [
  { value: 'all', label: 'All', countKey: 'total' },
  { value: 'not_submitted', label: 'Not submitted', countKey: 'not_submitted' },
  { value: 'submitted', label: 'Submitted', countKey: 'submitted' },
  { value: 'acknowledged', label: 'Acknowledged', countKey: 'acknowledged' },
];

function Submissions({ assignment }) {
  const [filter, setFilter] = useState('all');
  const { data, error, loading, reload } = useAsync(
    () => api.get(`/assignments/${assignment.id}/submissions${filter === 'all' ? '' : `?status=${filter}`}`),
    [assignment.id, filter],
    { refreshMs: 30_000 },
  );
  // Counts cover every student whatever the filter, so keep showing them while a new filter loads.
  const [counts, setCounts] = useState(null);
  useEffect(() => { if (data) setCounts(data.counts); }, [data]);

  const isGroup = assignment.submissionType === 'group';
  if (!data && error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!counts) return <PageSkeleton rows={2} />;

  return (
    <>
      <FigureBand
        figures={[
          { label: 'Students', value: counts.total },
          { label: 'Waiting for acknowledgment', value: counts.submitted },
          { label: 'Late', value: counts.late },
          { label: 'Completion', value: counts.total ? Math.round((counts.acknowledged / counts.total) * 100) : 0, suffix: '%', hint: `${counts.acknowledged} acknowledged` },
        ]}
      />
      <div className="enter mb-4 overflow-x-auto" style={{ '--i': 2 }}>
        <Segmented label="Filter by status" value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ ...f, count: counts[f.countKey] }))} />
      </div>
      {loading || !data ? (
        <div className="panel space-y-3 p-5" role="status" aria-label="Loading submissions">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
      ) : data.submissions.length === 0 ? (
        <EmptyState icon={Users} title={counts.total === 0 ? 'No students yet' : 'No students with this status'}>
          {counts.total === 0 ? 'Students appear here once they join the course.' : 'Choose another status to see more students.'}
        </EmptyState>
      ) : (
        <DataTable head={['Student', ...(isGroup ? ['Group'] : []), 'Status', 'Work', 'Submitted', 'Acknowledged']}>
          {data.submissions.map((s) => (
            <tr key={s.studentId}>
              <td className="px-4 py-3">
                <span className="flex items-center gap-3">
                  <Avatar name={s.name} />
                  <span><span className="block font-medium text-ink">{s.name}</span><span className="block text-xs text-ink-3">{s.rollNumber || s.email}</span></span>
                </span>
              </td>
              {isGroup && (
                <td className="px-4 py-3 text-ink-2">
                  {s.groupName ? <>{s.groupName}{s.isLeader && <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-gold"><Crown size={13} aria-hidden /> Leader</span>}</> : <span className="text-warn">No group</span>}
                </td>
              )}
              <td className="px-4 py-3"><StatusBadge status={s.status} late={s.late} dueDate={assignment.dueDate} /></td>
              <td className="px-4 py-3">
                {s.workLink ? (
                  <>
                    <a href={s.workLink} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1" aria-label={`Open ${s.name}'s work`}>Open <ExternalLink size={13} aria-hidden /></a>
                    {s.note && <p className="mt-0.5 line-clamp-2 max-w-48 text-xs text-ink-3" title={s.note}>{s.note}</p>}
                  </>
                ) : <span className="text-ink-3">—</span>}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-ink-2">{fmtDateTime(s.submittedAt)}{isGroup && s.submittedBy && <span className="block text-xs text-ink-3">by {s.submittedBy}</span>}</td>
              <td className="whitespace-nowrap px-4 py-3 text-ink-2">{fmtDateTime(s.acknowledgedAt)}{isGroup && s.acknowledgedBy && <span className="block text-xs text-ink-3">by {s.acknowledgedBy}</span>}</td>
            </tr>
          ))}
        </DataTable>
      )}
    </>
  );
}

export default function AssignmentPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useAsync(() => api.get(`/assignments/${id}`), [id]);
  if (loading) return <PageSkeleton rows={2} />;
  if (!data) return <ErrorMessage error={error} onRetry={reload} />;
  const { assignment, course } = data;

  return (
    <>
      <PageHeader
        crumbs={[{ to: '/professor', label: 'My courses' }, { to: `/professor/courses/${course.id}`, label: course.title }]}
        title={assignment.title}
        subtitle={`Due ${fmtDateTime(assignment.dueDate)}`}
      >
        {assignment.resourceLink && <a href={assignment.resourceLink} target="_blank" rel="noopener noreferrer" className="btn-secondary">Files <ExternalLink size={15} aria-hidden /></a>}
        <Link to={`/professor/assignments/${id}/edit`} className="btn-secondary"><Pencil size={15} aria-hidden /> Edit</Link>
      </PageHeader>
      <div className="enter mb-6 space-y-3" style={{ '--i': 1 }}>
        <TypeBadge type={assignment.submissionType} />
        {assignment.description && <p className="max-w-prose whitespace-pre-line break-words text-ink-2">{assignment.description}</p>}
      </div>
      <Submissions assignment={assignment} />
    </>
  );
}
