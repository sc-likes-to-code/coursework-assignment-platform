import { useState } from 'react';
import { Crown, Lock, UserPlus } from 'lucide-react';
import { api } from '../lib/api';
import { isEmail, useForm } from '../lib/useForm';
import { useAuth } from '../context/AuthContext';
import { useToast } from './Toast';
import { Avatar, BusyButton, ConfirmDialog, ErrorMessage, Field, ProgressBar } from './ui';

export function MemberRow({ member, me, children }) {
  return (
    <li className="flex items-center gap-3 px-5 py-2.5">
      <Avatar name={member.name} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-sm font-medium text-ink">
          <span className="truncate">{member.name}</span>
          {member.id === me && <span className="font-normal text-ink-3">(you)</span>}
          {member.isLeader && <span className="inline-flex items-center gap-1 text-xs text-gold"><Crown size={13} aria-hidden /> Leader</span>}
        </p>
        <p className="truncate text-xs text-ink-3">{member.email}</p>
      </div>
      {children}
    </li>
  );
}

export function CreateGroupForm({ courseId, onCreated }) {
  const toast = useToast();
  const form = useForm({ name: '' }, { name: (v) => v.trim().length < 2 && 'Enter a group name' });
  const create = async (values) => {
    await api.post(`/courses/${courseId}/groups`, values);
    toast.success(`${values.name.trim()} created. You're the leader.`);
    onCreated();
  };
  return (
    <form onSubmit={form.submit(create)} className="space-y-3" noValidate>
      <ErrorMessage error={form.formError} />
      <Field form={form} name="name" label="Group name" placeholder="Team Phoenix" maxLength={100} />
      <BusyButton busy={form.busy} busyLabel="Creating…" className="btn-primary w-full">Create group</BusyButton>
    </form>
  );
}

function AddMemberForm({ group, onAdded }) {
  const toast = useToast();
  const form = useForm({ email: '' }, { email: (v) => !isEmail(v) && "Enter a classmate's email" });
  const add = async (values) => {
    await api.post(`/groups/${group.id}/members`, values);
    toast.success('Member added');
    form.fill({ email: '' });
    onAdded();
  };
  return (
    <form onSubmit={form.submit(add)} className="space-y-3 border-t border-line px-5 py-4" noValidate>
      <ErrorMessage error={form.formError} />
      <Field form={form} name="email" id={`email-${group.id}`} label="Add a classmate" type="email" placeholder="name@college.edu" hint="They need to have joined this course." />
      <BusyButton busy={form.busy} busyLabel="Adding…" className="btn-secondary w-full"><UserPlus size={16} aria-hidden /> Add to group</BusyButton>
    </form>
  );
}

// What each member action asks before it runs.
const ACTIONS = {
  remove: {
    title: (m) => `Remove ${m.name}?`,
    body: (m, g) => `${m.name} will no longer be part of ${g.name}.`,
    label: 'Remove member',
    danger: true,
    run: (m, g) => api.del(`/groups/${g.id}/members/${m.id}`),
    done: (m) => `${m.name} removed`,
  },
  leave: {
    title: () => 'Leave this group?',
    body: (_, g) => (g.members.length === 1 ? `You're the only member, so ${g.name} will be deleted.` : `You'll need a new group to submit group work in ${g.courseCode}.`),
    label: 'Leave group',
    danger: true,
    run: (m, g) => api.del(`/groups/${g.id}/members/${m.id}`),
    done: (_, g) => `You left ${g.name}`,
  },
  lead: {
    title: (m) => `Make ${m.name} the leader?`,
    body: () => 'Only the leader can acknowledge submissions and manage members. You will stay in the group as a member.',
    label: 'Make leader',
    run: (m, g) => api.put(`/groups/${g.id}/leader`, { studentId: m.id }),
    done: (m) => `${m.name} is now the leader`,
  },
};

export default function GroupPanel({ group, onChange, heading = group.name, eyebrow }) {
  const { user } = useAuth();
  const toast = useToast();
  const [pending, setPending] = useState(null); // { type, member }
  const [busy, setBusy] = useState(false);
  const leads = group.leaderId === user.id;
  const action = pending && ACTIONS[pending.type];

  const confirm = async () => {
    setBusy(true);
    try {
      await action.run(pending.member, group);
      toast.success(action.done(pending.member, group));
      onChange();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPending(null);
      setBusy(false);
    }
  };

  const button = (type, member, label, tone = '') => (
    <button className={`btn-quiet !px-2 !py-1 !text-xs ${tone}`} onClick={() => setPending({ type, member })} aria-label={`${label}: ${member.name}`}>{label}</button>
  );

  return (
    <section className="panel overflow-hidden">
      <header className="px-5 pb-4 pt-5">
        {eyebrow}
        <h2 className="mb-3 font-serif text-lg font-semibold">{heading}</h2>
        <ProgressBar
          percent={group.total ? Math.round((group.acknowledged / group.total) * 100) : 0}
          size="sm"
          label="Group work"
          detail={`${group.acknowledged} of ${group.total} acknowledged`}
        />
      </header>
      <ul className="divide-y divide-line border-t border-line">
        {group.members.map((m) => (
          <MemberRow key={m.id} member={m} me={user.id}>
            <div className="flex shrink-0">
              {leads && m.id !== user.id && button('lead', m, 'Make leader')}
              {!group.locked && leads && m.id !== user.id && button('remove', m, 'Remove', 'text-bad')}
              {!group.locked && m.id === user.id && (!leads || group.members.length === 1) && button('leave', m, 'Leave', 'text-bad')}
            </div>
          </MemberRow>
        ))}
      </ul>
      {group.locked ? (
        <p className="flex items-start gap-2 border-t border-line px-5 py-3 text-xs text-ink-2">
          <Lock size={14} className="mt-0.5 shrink-0" aria-hidden /> Members are locked because this group has submitted work.
        </p>
      ) : (
        leads && <AddMemberForm group={group} onAdded={onChange} />
      )}
      <ConfirmDialog
        open={Boolean(pending)}
        danger={action?.danger}
        busy={busy}
        title={action?.title(pending.member)}
        body={action?.body(pending.member, group)}
        confirmLabel={action?.label}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}
