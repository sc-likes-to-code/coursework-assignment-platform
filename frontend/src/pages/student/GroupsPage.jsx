import { useState } from 'react';
import { Copy, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/Toast';
import { Avatar, ConfirmDialog, EmptyState, ErrorMessage, PageHeader, PageSkeleton, ProgressBar } from '../../components/ui';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function AddMemberForm({ group, onAdded }) {
  const toast = useToast();
  const [value, setValue] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const v = value.trim();
    setBusy(true);
    setError(null);
    try {
      // Accept either a student email or a student ID.
      await api.post(`/groups/${group.id}/members`, UUID.test(v) ? { studentId: v } : { email: v });
      setValue('');
      toast.success('Member added to the group');
      onAdded();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-2 border-t border-line px-5 py-4">
      <label className="label" htmlFor={`add-${group.id}`}>Add a member</label>
      <div className="flex gap-2">
        <input id={`add-${group.id}`} className="input" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Student email or ID" required />
        <button className="btn-primary shrink-0" disabled={busy}>{busy ? 'Adding…' : 'Add'}</button>
      </div>
      <ErrorMessage error={error} />
    </form>
  );
}

function GroupPanel({ group, me, index, onChange }) {
  const toast = useToast();
  const [pending, setPending] = useState(null); // member being removed
  const [busy, setBusy] = useState(false);
  const isCreator = group.createdBy === me.id;
  const soleCreator = isCreator && group.members.length > 1;

  const confirmRemove = async () => {
    setBusy(true);
    try {
      await api.del(`/groups/${group.id}/members/${pending.id}`);
      toast.success(pending.id === me.id ? `You left ${group.name}` : `${pending.name} removed`);
      setPending(null);
      onChange();
    } catch (err) {
      toast.error(err.message);
      setPending(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel enter overflow-hidden" style={{ '--i': index + 2 }}>
      <header className="px-5 pb-4 pt-5">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold text-ink">{group.name}</h2>
          <span className="text-sm text-ink-3">{group.members.length} member{group.members.length === 1 ? '' : 's'}</span>
        </div>
        <ProgressBar percent={group.progress.percent} label="Group progress" detail={`${group.progress.confirmed} of ${group.progress.total} confirmed`} />
      </header>

      <ul className="divide-y divide-line border-t border-line">
        {group.members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 px-5 py-2.5 transition-colors duration-150 hover:bg-sunken/60">
            <Avatar name={m.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">
                {m.name}
                {m.id === me.id && <span className="font-normal text-ink-3"> (you)</span>}
                {m.id === group.createdBy && <span className="font-normal text-ink-3"> · creator</span>}
              </p>
              <p className="truncate text-xs text-ink-3">{m.email}</p>
            </div>
            {m.id === me.id && !soleCreator && <button className="btn-quiet !px-2.5 !py-1 text-bad" onClick={() => setPending(m)}>Leave</button>}
            {m.id !== me.id && isCreator && <button className="btn-quiet !px-2.5 !py-1 text-bad" onClick={() => setPending(m)}>Remove</button>}
          </li>
        ))}
      </ul>

      <AddMemberForm group={group} onAdded={onChange} />

      <ConfirmDialog
        open={Boolean(pending)}
        danger
        busy={busy}
        title={pending?.id === me.id ? 'Leave this group?' : `Remove ${pending?.name}?`}
        body={pending?.id === me.id ? `You'll stop seeing ${group.name} and its progress.` : `${pending?.name} will no longer be part of ${group.name}.`}
        confirmLabel={pending?.id === me.id ? 'Leave group' : 'Remove member'}
        onConfirm={confirmRemove}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}

export default function GroupsPage() {
  const { user } = useAuth();
  const toast = useToast();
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
      toast.success(`${name} created`);
      setName('');
      reload();
    } catch (err) {
      setCreateError(err);
    } finally {
      setBusy(false);
    }
  };

  const copyId = () =>
    navigator.clipboard?.writeText(user.id).then(() => toast.success('Student ID copied. Share it so classmates can add you.'));

  if (loading) return <PageSkeleton rows={2} />;
  if (error && !data) return <ErrorMessage error={error} />;

  return (
    <>
      <PageHeader title="My groups" subtitle="Create a group, add classmates, and watch your progress together.">
        <button className="btn-secondary" onClick={copyId}><Copy size={16} aria-hidden /> Copy my student ID</button>
      </PageHeader>

      <form onSubmit={create} className="panel enter mb-6 px-5 py-4" style={{ '--i': 1 }}>
        <label className="label" htmlFor="group-name">New group name</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="group-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Team Phoenix" required minLength={2} maxLength={100} />
          <button className="btn-primary shrink-0" disabled={busy}>{busy ? 'Creating…' : 'Create group'}</button>
        </div>
        {createError && <div className="mt-3"><ErrorMessage error={createError} /></div>}
      </form>

      {data.groups.length === 0 ? (
        <EmptyState icon={Users} title="You're not in a group yet">Create one above, or ask a classmate to add you by your email or student ID.</EmptyState>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {data.groups.map((g, i) => <GroupPanel key={g.id} group={g} me={user} index={i} onChange={reload} />)}
        </div>
      )}
    </>
  );
}
