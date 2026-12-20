import { Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { Avatar, DataTable, EmptyState, ErrorMessage, PageHeader, PageSkeleton, ProgressBar } from '../../components/ui';

export function AdminGroupsPage() {
  const { data, error, loading } = useAsync(() => api.get('/admin/groups'));
  if (loading) return <PageSkeleton />;
  if (error && !data) return <ErrorMessage error={error} />;
  return (
    <>
      <PageHeader title="Groups" subtitle="Submission progress for every group, across all assignments." />
      {data.groups.length === 0 ? (
        <EmptyState icon={Users} title="No groups yet">Students create groups from their own accounts.</EmptyState>
      ) : (
        <DataTable head={['Group', 'Members', 'Confirmed', 'Awaiting', 'On time', 'Progress']}>
          {data.groups.map((g) => (
            <tr key={g.id}>
              <td className="px-4 py-3 font-medium text-ink">{g.name}</td>
              <td className="px-4 py-3 text-ink-2">{g.memberCount}</td>
              <td className="px-4 py-3 text-ink-2">{g.confirmed} of {g.total}</td>
              <td className="px-4 py-3 text-ink-2">{g.pending}</td>
              <td className="px-4 py-3 text-ink-2">{g.onTime}</td>
              <td className="w-48 px-4 py-3"><ProgressBar percent={g.percent} size="sm" /></td>
            </tr>
          ))}
        </DataTable>
      )}
    </>
  );
}

export function AdminStudentsPage() {
  const { data, error, loading } = useAsync(() => api.get('/admin/students'));
  if (loading) return <PageSkeleton />;
  if (error && !data) return <ErrorMessage error={error} />;
  return (
    <>
      <PageHeader title="Students" subtitle="Each student shares the confirmation status of their group." />
      {data.students.length === 0 ? (
        <EmptyState icon={Users} title="No students registered yet">Students sign up with their college email.</EmptyState>
      ) : (
        <DataTable head={['Student', 'Email', 'Groups', 'Confirmed', 'Progress']}>
          {data.students.map((s) => (
            <tr key={s.id}>
              <td className="px-4 py-3"><span className="flex items-center gap-3 font-medium text-ink"><Avatar name={s.name} size={28} />{s.name}</span></td>
              <td className="px-4 py-3 text-ink-2">{s.email}</td>
              <td className="px-4 py-3 text-ink-2">{s.groups.length ? s.groups.join(', ') : <span className="text-warn">No group</span>}</td>
              <td className="px-4 py-3 text-ink-2">{s.confirmed} of {s.total}</td>
              <td className="w-48 px-4 py-3"><ProgressBar percent={s.percent} size="sm" /></td>
            </tr>
          ))}
        </DataTable>
      )}
    </>
  );
}
