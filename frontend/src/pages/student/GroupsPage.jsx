import { useState } from 'react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { useAuth } from '../../context/AuthContext';
import { EmptyState, ErrorMessage, PageHeader, ProgressBar, Spinner } from '../../components/ui';

function AddMemberForm({ groupId, onAdded }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const submit = async (e) => {
    e.preventDefault();
    const v = value.trim();
    setBusy(true);
    setError(null);
    try {
      // Accept either a student email or a student ID.
      await api.post(`/groups/${groupId}/members`, UUID.test(v) ? { studentId: v } : { email: v });
      setValue('');
      onAdded();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-4 space-y-2">
      <label className="label" htmlFor={`add-${groupId}`}>Add a member by student email or ID</label>
      <div className="flex gap-2">
        <input id={`add-${groupId}`} className="input" value={value} onChange={(e) => setValue(e.target.value)} placeholder="classmate@college.edu" required />
        <button className="btn-primary shrink-0" disabled={busy}>{busy ? 'Adding…' : 'Add'}</button>
      </div>
      <ErrorMessage error={error} />
    </form>
  );
}

function GroupCard({ group, me, onChange }) {
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const isCreator = group.createdBy === me.id;

  const remove = async (userId, confirmText) => {
    if (!window.confirm(confirmText)) return;
    setError(null);
    try {
      await api.del(`/groups/${group.id}/members/${userId}`);
      onChange();
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">{group.name}</h2>
        <span className="text-xs text-slate-500">{group.members.length} member{group.members.length === 1 ? '' : 's'}</span>
      </div>

      <ProgressBar percent={group.progress.percent} label={`Progress: ${group.progress.confirmed} of ${group.progress.total} assignments confirmed`} />

      <ul className="mt-4 divide-y divide-slate-100">
        {group.members.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-800">
                {m.name} {m.id === me.id && <span className="text-xs font-normal text-slate-400">(you)</span>}
                {m.id === group.createdBy && <span className="ml-1 rounded bg-indigo-50 px-1.5 py-0.5 text-xs text-indigo-700">creator</span>}
              </p>
              <p className="truncate text-xs text-slate-500">{m.email}</p>
            </div>
            {m.id === me.id && !(isCreator && group.members.length > 1) && (
              <button className="text-xs font-medium text-red-600 hover:underline" onClick={() => remove(m.id, 'Leave this group?')}>Leave</button>
            )}
            {m.id !== me.id && isCreator && (
              <button className="text-xs font-medium text-red-600 hover:underline" onClick={() => remove(m.id, `Remove ${m.name} from the group?`)}>Remove</button>
            )}
          </li>
        ))}
      </ul>

      <ErrorMessage error={error} />
      <AddMemberForm groupId={group.id} onAdded={onChange} />

      <button
        className="mt-3 text-xs text-slate-500 hover:text-slate-700"
        onClick={() => navigator.clipboard?.writeText(me.id).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
        title="Share your student ID so classmates can add you"
      >
        {copied ? '✓ Copied your student ID' : 'Copy my student ID'}
      </button>
    </div>
  );
}

export default function GroupsPage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(() => api.get('/groups'));
  const [name, setName] = useState('');
  const [createError, setCreateError] = useState(null);
  const [busy, setBusy] = useState(false);

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setCreateError(null);
    try {
      await api.post('/groups', { name });
      setName('');
      reload();
    } catch (err) {
      setCreateError(err);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Spinner />;
  if (error && !data) return <ErrorMessage error={error} />;

  return (
    <>
      <PageHeader title="My Groups" subtitle="Create a group, add classmates, and track your progress together." />

      <form onSubmit={create} className="card mb-6">
        <label className="label" htmlFor="group-name">Create a new group</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="group-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Team Phoenix" required minLength={2} maxLength={100} />
          <button className="btn-primary shrink-0" disabled={busy}>{busy ? 'Creating…' : 'Create group'}</button>
        </div>
        <div className="mt-2"><ErrorMessage error={createError} /></div>
      </form>

      {data.groups.length === 0 ? (
        <EmptyState title="You aren't in any groups yet">Create one above, or ask a classmate to add you using your email or student ID.</EmptyState>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.groups.map((g) => (
            <GroupCard key={g.id} group={g} me={user} onChange={reload} />
          ))}
        </div>
      )}
    </>
  );
}
