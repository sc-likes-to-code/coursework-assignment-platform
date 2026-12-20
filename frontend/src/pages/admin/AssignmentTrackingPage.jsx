import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ExternalLink, Pencil, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { fmtDateTime } from '../../lib/format';
import { Avatar, DataTable, EmptyState, ErrorMessage, FigureBand, PageHeader, PageSkeleton, Segmented, StatusMark } from '../../components/ui';

export default function AssignmentTrackingPage() {
  const { id } = useParams();
  const { data, error, loading } = useAsync(async () => {
    const [t, a] = await Promise.all([api.get(`/admin/assignments/${id}/tracking`), api.get(`/assignments/${id}`)]);
    return { ...t, details: a.assignment };
  }, [id]);
  const [view, setView] = useState('groups');

  if (loading) return <PageSkeleton rows={2} />;
  if (error && !data) return <ErrorMessage error={error} />;
  const { assignment, summary, groups, students, details } = data;
  const pending = groups.filter((g) => g.status === 'pending').length;

  return (
    <>
      <PageHeader title={assignment.title} subtitle={`Due ${fmtDateTime(assignment.dueDate)} · ${details.assignToAll ? 'Assigned to all students' : 'Assigned to selected groups'}`}>
        <a href={details.onedriveLink} target="_blank" rel="noopener noreferrer" className="btn-secondary">OneDrive <ExternalLink size={15} aria-hidden /></a>
        <Link to={`/admin/assignments/${id}/edit`} className="btn-secondary"><Pencil size={15} aria-hidden /> Edit</Link>
      </PageHeader>

      {details.description && <p className="enter mb-6 max-w-2xl whitespace-pre-line text-ink-2" style={{ '--i': 1 }}>{details.description}</p>}

      <FigureBand
        figures={[
          { label: 'Groups assigned', value: summary.totalGroups },
          { label: 'Confirmed', value: summary.confirmed },
          { label: 'Awaiting confirmation', value: pending },
          { label: 'Completion', value: summary.percent, suffix: '%' },
        ]}
      />

      <div className="enter mb-4" style={{ '--i': 2 }}>
        <Segmented
          label="Tracking view"
          value={view}
          onChange={setView}
          options={[{ value: 'groups', label: 'Group-wise', count: groups.length }, { value: 'students', label: 'Student-wise', count: students.length }]}
        />
      </div>

      {groups.length === 0 ? (
        <EmptyState icon={Users} title="No groups are assigned yet">Submissions appear here once students form groups.</EmptyState>
      ) : view === 'groups' ? (
        <DataTable key="g" head={['Group', 'Members', 'Status', 'Confirmed by', 'When']}>
          {groups.map((g) => (
            <tr key={g.groupId}>
              <td className="px-4 py-3 font-medium text-ink">{g.groupName}</td>
              <td className="px-4 py-3 text-ink-2">{g.members.map((m) => m.name).join(', ') || '—'}</td>
              <td className="px-4 py-3"><StatusMark status={g.late ? 'late' : g.status} /></td>
              <td className="px-4 py-3 text-ink-2">{g.confirmedBy || '—'}</td>
              <td className="px-4 py-3 text-ink-2">{fmtDateTime(g.confirmedAt)}</td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <DataTable key="s" head={['Student', 'Email', 'Group', 'Status']}>
          {students.map((s) => (
            <tr key={`${s.groupId}-${s.studentId}`}>
              <td className="px-4 py-3"><span className="flex items-center gap-3 font-medium text-ink"><Avatar name={s.name} size={28} />{s.name}</span></td>
              <td className="px-4 py-3 text-ink-2">{s.email}</td>
              <td className="px-4 py-3 text-ink-2">{s.groupName}</td>
              <td className="px-4 py-3"><StatusMark status={s.status} /></td>
            </tr>
          ))}
        </DataTable>
      )}
    </>
  );
}
