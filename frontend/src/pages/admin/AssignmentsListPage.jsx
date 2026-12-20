import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { fmtDateTime, isOverdue } from '../../lib/format';
import { EmptyState, ErrorMessage, PageHeader, ProgressBar, Spinner } from '../../components/ui';

export default function AssignmentsListPage() {
  const { data, error, loading, reload } = useAsync(() => api.get('/assignments'));
  if (loading) return <Spinner />;
  if (error && !data) return <ErrorMessage error={error} />;

  const remove = async (a) => {
    if (!window.confirm(`Delete "${a.title}"? All submission confirmations for it will be removed.`)) return;
    try {
      await api.del(`/assignments/${a.id}`);
      reload();
    } catch (e) {
      window.alert(e.message);
    }
  };

  return (
    <>
      <PageHeader title="Assignments" subtitle="Create, edit and track assignments.">
        <Link to="/admin/assignments/new" className="btn-primary">+ New assignment</Link>
      </PageHeader>

      {data.assignments.length === 0 ? (
        <EmptyState title="No assignments yet">Create your first assignment to share the OneDrive submission link.</EmptyState>
      ) : (
        <ul className="space-y-4">
          {data.assignments.map((a) => {
            const percent = a.totalGroups ? Math.round((a.confirmedGroups / a.totalGroups) * 100) : 0;
            return (
              <li key={a.id} className="card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/admin/assignments/${a.id}`} className="text-lg font-semibold text-slate-900 hover:text-indigo-700">{a.title}</Link>
                    <p className={`mt-0.5 text-sm ${isOverdue(a.dueDate) ? 'text-red-600' : 'text-slate-500'}`}>
                      Due {fmtDateTime(a.dueDate)} · {a.assignToAll ? 'All students' : 'Selected groups'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link to={`/admin/assignments/${a.id}`} className="btn-secondary">Track</Link>
                    <Link to={`/admin/assignments/${a.id}/edit`} className="btn-secondary">Edit</Link>
                    <button className="btn-secondary text-red-600" onClick={() => remove(a)}>Delete</button>
                  </div>
                </div>
                <div className="mt-4 max-w-md">
                  <ProgressBar percent={percent} label={`${a.confirmedGroups} of ${a.totalGroups} groups confirmed`} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
