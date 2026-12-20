import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { toLocalInput } from '../../lib/format';
import { useToast } from '../../components/Toast';
import { ErrorMessage, PageHeader, PageSkeleton, Segmented } from '../../components/ui';

export default function AssignmentFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const { data, error: loadError, loading } = useAsync(async () => {
    const [groups, assignment] = await Promise.all([
      api.get('/admin/groups'),
      editing ? api.get(`/assignments/${id}`) : Promise.resolve(null),
    ]);
    return { groups: groups.groups, assignment: assignment?.assignment };
  }, [id]);

  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <PageSkeleton rows={2} />;
  if (loadError && !data) return <ErrorMessage error={loadError} />;

  // Initialise form state once data arrives.
  const f =
    form ||
    (() => {
      const a = data.assignment;
      return a
        ? { title: a.title, description: a.description, dueDate: toLocalInput(a.dueDate), onedriveLink: a.onedriveLink, assignToAll: a.assignToAll, groupIds: a.groups.map((g) => g.id) }
        : { title: '', description: '', dueDate: '', onedriveLink: '', assignToAll: true, groupIds: [] };
    })();
  const set = (patch) => setForm({ ...f, ...patch });
  const toggleGroup = (gid) => set({ groupIds: f.groupIds.includes(gid) ? f.groupIds.filter((x) => x !== gid) : [...f.groupIds, gid] });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const payload = { ...f, dueDate: new Date(f.dueDate).toISOString(), groupIds: f.assignToAll ? [] : f.groupIds };
    try {
      const res = editing ? await api.put(`/assignments/${id}`, payload) : await api.post('/assignments', payload);
      toast.success(editing ? 'Changes saved' : 'Assignment created');
      navigate(`/admin/assignments/${res.assignment.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  const needsGroups = !f.assignToAll && f.groupIds.length === 0;

  return (
    <>
      <PageHeader title={editing ? 'Edit assignment' : 'New assignment'} subtitle="Students see the title, description, due date and OneDrive link." />
      <form onSubmit={submit} className="panel enter max-w-2xl space-y-6 p-6" style={{ '--i': 1 }}>
        <ErrorMessage error={error} />

        <div>
          <label className="label" htmlFor="title">Title</label>
          <input id="title" className="input" required minLength={2} maxLength={200} value={f.title} onChange={(e) => set({ title: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea id="description" rows={4} className="input resize-y" maxLength={5000} value={f.description} onChange={(e) => set({ description: e.target.value })} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="due">Due date and time</label>
            <input id="due" type="datetime-local" required className="input" value={f.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="link">OneDrive submission link</label>
            <input id="link" type="url" required className="input" placeholder="https://onedrive.live.com/…" value={f.onedriveLink} onChange={(e) => set({ onedriveLink: e.target.value })} />
          </div>
        </div>

        <fieldset>
          <legend className="label">Assign to</legend>
          <Segmented
            label="Assign to"
            value={f.assignToAll ? 'all' : 'groups'}
            onChange={(v) => set({ assignToAll: v === 'all' })}
            options={[{ value: 'all', label: 'All students' }, { value: 'groups', label: 'Specific groups' }]}
          />
          {!f.assignToAll && (
            <div className="pop-in mt-3 max-h-60 overflow-y-auto rounded-md border border-line">
              {data.groups.length === 0 ? (
                <p className="p-4 text-sm text-ink-3">No groups exist yet. Students create groups from their accounts.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {data.groups.map((g) => (
                    <li key={g.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-3.5 py-2.5 transition-colors duration-150 hover:bg-sunken">
                        <input type="checkbox" className="h-4 w-4 accent-accent" checked={f.groupIds.includes(g.id)} onChange={() => toggleGroup(g.id)} />
                        <span className="flex-1 text-sm font-medium text-ink">{g.name}</span>
                        <span className="text-xs text-ink-3">{g.memberCount} member{g.memberCount === 1 ? '' : 's'}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {needsGroups && <p className="mt-2 text-sm text-warn">Choose at least one group, or switch to all students.</p>}
        </fieldset>

        <div className="flex justify-end gap-2 border-t border-line pt-5">
          <Link to="/admin/assignments" className="btn-secondary">Cancel</Link>
          <button className="btn-primary" disabled={busy || needsGroups}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create assignment'}</button>
        </div>
      </form>
    </>
  );
}
