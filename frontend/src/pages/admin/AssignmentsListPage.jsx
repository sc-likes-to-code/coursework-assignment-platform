import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { dueInfo } from '../../lib/hooks';
import { fmtDateTime } from '../../lib/format';
import { useToast } from '../../components/Toast';
import { ConfirmDialog, EmptyState, ErrorMessage, PageHeader, PageSkeleton, ProgressBar } from '../../components/ui';

export default function AssignmentsListPage() {
  const toast = useToast();
  const { data, error, loading, reload } = useAsync(() => api.get('/assignments'));
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <PageSkeleton />;
  if (error && !data) return <ErrorMessage error={error} />;

  const remove = async () => {
    setBusy(true);
    try {
      await api.del(`/assignments/${pending.id}`);
      toast.success('Assignment deleted');
      setPending(null);
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Assignments" subtitle="Post work, share the submission link, and open any assignment to see who has confirmed.">
        <Link to="/admin/assignments/new" className="btn-primary"><Plus size={16} aria-hidden /> New assignment</Link>
      </PageHeader>

      {data.assignments.length === 0 ? (
        <EmptyState icon={BookOpenCheck} title="No assignments yet" action={<Link to="/admin/assignments/new" className="btn-primary">Create an assignment</Link>}>
          Add a title, due date and OneDrive link, then choose who it&apos;s for.
        </EmptyState>
      ) : (
        <ul className="panel divide-y divide-line overflow-hidden">
          {data.assignments.map((a, i) => {
            const percent = a.totalGroups ? Math.round((a.confirmedGroups / a.totalGroups) * 100) : 0;
            const due = dueInfo(a.dueDate, percent === 100 && a.totalGroups > 0);
            return (
              <li key={a.id} className="enter grid items-center gap-x-6 gap-y-3 p-5 transition-colors duration-150 hover:bg-sunken/60 md:grid-cols-[1fr_15rem_auto]" style={{ '--i': Math.min(i, 8) + 1 }}>
                <div className="min-w-0">
                  <Link to={`/admin/assignments/${a.id}`} className="font-serif text-[1.15rem] font-semibold text-ink hover:text-accent">{a.title}</Link>
                  <p className="mt-0.5 text-sm text-ink-2">
                    Due {fmtDateTime(a.dueDate)} · {a.assignToAll ? 'All students' : 'Selected groups'}
                    <span className={`ml-2 font-medium ${due.tone === 'bad' ? 'text-bad' : due.tone === 'gold' ? 'text-gold' : due.tone === 'ok' ? 'text-ok' : 'text-ink-3'}`}>{due.label}</span>
                  </p>
                </div>
                <ProgressBar percent={percent} size="sm" detail={`${a.confirmedGroups} of ${a.totalGroups} groups`} />
                <div className="flex gap-1">
                  <Link to={`/admin/assignments/${a.id}`} className="btn-secondary">Track</Link>
                  <Link to={`/admin/assignments/${a.id}/edit`} className="btn-quiet !px-2.5" aria-label={`Edit ${a.title}`} title="Edit"><Pencil size={16} /></Link>
                  <button className="btn-quiet !px-2.5 text-bad" onClick={() => setPending(a)} aria-label={`Delete ${a.title}`} title="Delete"><Trash2 size={16} /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        danger
        busy={busy}
        title="Delete this assignment?"
        body={`"${pending?.title}" and every submission confirmation for it will be removed. This can't be undone.`}
        confirmLabel="Delete assignment"
        onConfirm={remove}
        onCancel={() => setPending(null)}
      />
    </>
  );
}
