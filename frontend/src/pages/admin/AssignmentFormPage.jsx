import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { toLocalInput } from '../../lib/format';
import { ErrorMessage, PageHeader, Spinner } from '../../components/ui';

export default function AssignmentFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();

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

  if (loading) return <Spinner />;
  if (loadError && !data) return <ErrorMessage error={loadError} />;

  // Initialise form state once data arrives.
  const f =
    form ||
    (() => {
      const a = data.assignment;
      return a
        ? {
            title: a.title, description: a.description, dueDate: toLocalInput(a.dueDate), onedriveLink: a.onedriveLink,
            assignToAll: a.assignToAll, groupIds: a.groups.map((g) => g.id),
          }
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
      navigate(`/admin/assignments/${res.assignment.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={editing ? 'Edit assignment' : 'New assignment'} subtitle="Share the OneDrive submission link and choose who it is assigned to." />
      <form onSubmit={submit} className="card max-w-2xl space-y-5">
        <ErrorMessage error={error} />
        <div>
          <label className="label" htmlFor="title">Title</label>
          <input id="title" className="input" required minLength={2} maxLength={200} value={f.title} onChange={(e) => set({ title: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea id="description" rows={4} className="input" maxLength={5000} value={f.description} onChange={(e) => set({ description: e.target.value })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="due">Due date &amp; time</label>
            <input id="due" type="datetime-local" required className="input" value={f.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="link">OneDrive submission link</label>
            <input id="link" type="url" required className="input" placeholder="https://onedrive.live.com/…" value={f.onedriveLink} onChange={(e) => set({ onedriveLink: e.target.value })} />
          </div>
        </div>

        <fieldset>
          <legend className="label">Assign to</legend>
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" checked={f.assignToAll} onChange={() => set({ assignToAll: true })} /> All students
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={!f.assignToAll} onChange={() => set({ assignToAll: false })} /> Specific groups
            </label>
          </div>
          {!f.assignToAll && (
            <div className="mt-3 max-h-56 overflow-y-auto rounded-lg border border-slate-200 p-2">
              {data.groups.length === 0 ? (
                <p className="p-2 text-sm text-slate-500">No groups exist yet. Students create groups from their account.</p>
              ) : (
                data.groups.map((g) => (
                  <label key={g.id} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50">
                    <input type="checkbox" checked={f.groupIds.includes(g.id)} onChange={() => toggleGroup(g.id)} />
                    <span className="font-medium">{g.name}</span>
                    <span className="text-xs text-slate-500">{g.memberCount} member{g.memberCount === 1 ? '' : 's'}</span>
                  </label>
                ))
              )}
            </div>
          )}
        </fieldset>

        <div className="flex justify-end gap-2">
          <Link to="/admin/assignments" className="btn-secondary">Cancel</Link>
          <button className="btn-primary" disabled={busy || (!f.assignToAll && f.groupIds.length === 0)}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Create assignment'}
          </button>
        </div>
      </form>
    </>
  );
}
