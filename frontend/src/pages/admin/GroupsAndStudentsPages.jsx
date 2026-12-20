import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { EmptyState, ErrorMessage, PageHeader, ProgressBar, Spinner } from '../../components/ui';

function Table({ head, children }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>{head.map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

export function AdminGroupsPage() {
  const { data, error, loading } = useAsync(() => api.get('/admin/groups'));
  if (loading) return <Spinner />;
  if (error && !data) return <ErrorMessage error={error} />;
  return (
    <>
      <PageHeader title="Groups" subtitle="Group-wise submission progress across all assignments." />
      {data.groups.length === 0 ? (
        <EmptyState title="No groups yet">Students create groups from their accounts.</EmptyState>
      ) : (
        <Table head={['Group', 'Members', 'Confirmed', 'Pending', 'On time', 'Progress']}>
          {data.groups.map((g) => (
            <tr key={g.id}>
              <td className="px-4 py-3 font-medium text-slate-900">{g.name}</td>
              <td className="px-4 py-3 text-slate-600">{g.memberCount}</td>
              <td className="px-4 py-3 text-slate-600">{g.confirmed} / {g.total}</td>
              <td className="px-4 py-3 text-slate-600">{g.pending}</td>
              <td className="px-4 py-3 text-slate-600">{g.onTime}</td>
              <td className="w-48 px-4 py-3"><ProgressBar percent={g.percent} size="sm" /></td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}

export function AdminStudentsPage() {
  const { data, error, loading } = useAsync(() => api.get('/admin/students'));
  if (loading) return <Spinner />;
  if (error && !data) return <ErrorMessage error={error} />;
  return (
    <>
      <PageHeader title="Students" subtitle="Student-wise submission confirmations (a student shares the status of their group)." />
      {data.students.length === 0 ? (
        <EmptyState title="No students registered yet" />
      ) : (
        <Table head={['Student', 'Email', 'Groups', 'Confirmed', 'Progress']}>
          {data.students.map((s) => (
            <tr key={s.id}>
              <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
              <td className="px-4 py-3 text-slate-600">{s.email}</td>
              <td className="px-4 py-3 text-slate-600">{s.groups.length ? s.groups.join(', ') : <span className="text-amber-600">No group</span>}</td>
              <td className="px-4 py-3 text-slate-600">{s.confirmed} / {s.total}</td>
              <td className="w-48 px-4 py-3"><ProgressBar percent={s.percent} size="sm" /></td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
