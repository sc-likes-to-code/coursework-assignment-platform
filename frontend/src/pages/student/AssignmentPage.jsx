import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Crown, ExternalLink, Pencil, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { fmtDate, fmtDateTime } from '../../lib/format';
import { dueInfo } from '../../lib/hooks';
import { isHttpsUrl, useForm } from '../../lib/useForm';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/Toast';
import { MemberRow } from '../../components/GroupPanel';
import Seal from '../../components/Seal';
import { AnimatedCheck, BusyButton, ConfirmDialog, ErrorMessage, Field, Modal, PageHeader, PageSkeleton, ProgressBar, StatusBadge, TypeBadge } from '../../components/ui';

const STEP = { not_submitted: 0, submitted: 1, acknowledged: 2 };

/* Two steps with a progress bar. Each check draws itself when its step completes. */
function Progress({ status, submission, isGroup }) {
  const step = STEP[status];
  const steps = [
    { title: 'Submitted', detail: submission ? `${submission.submittedBy ?? 'Former student'}, ${fmtDateTime(submission.submittedAt)}` : 'Share a link to your work' },
    {
      title: 'Acknowledged',
      detail: submission?.acknowledgedAt
        ? `${submission.acknowledgedBy ?? 'Former student'}, ${fmtDateTime(submission.acknowledgedAt)}`
        : isGroup ? 'The group leader signs off for everyone' : 'Confirm that this is your final version',
    },
  ];
  return (
    <section className="panel p-5" aria-label="Submission progress">
      <ProgressBar percent={step * 50} label={isGroup ? 'Group progress' : 'Your progress'} detail={`${step} of 2 steps`} />
      <ol className="mt-5 space-y-4">
        {steps.map((s, i) => {
          const complete = step > i;
          return (
            <li key={s.title} className="flex gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center">
                {complete ? <AnimatedCheck size={24} /> : (
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${step === i ? 'border-accent text-accent' : 'border-line-strong text-ink-3'}`}>{i + 1}</span>
                )}
              </span>
              <div>
                <p className={`text-sm font-medium ${complete || step === i ? 'text-ink' : 'text-ink-3'}`}>{s.title}</p>
                <p className="text-xs text-ink-2">{s.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function SubmitForm({ assignment, submission, isGroup, onSubmitted, onCancel }) {
  const toast = useToast();
  const form = useForm(
    { workLink: submission?.workLink ?? '', note: submission?.note ?? '' },
    { workLink: (v) => (!v.trim() ? 'Paste a link to your work' : !isHttpsUrl(v) && 'Enter a full link, starting with https://') },
  );
  const submit = async (values) => {
    await api.put(`/assignments/${assignment.id}/submission`, values);
    toast.success(submission ? 'Submission updated' : 'Work submitted');
    await onSubmitted();
  };
  return (
    <form onSubmit={form.submit(submit)} className="space-y-4" noValidate>
      <ErrorMessage error={form.formError} />
      <Field form={form} name="workLink" label="Link to your work" type="url" placeholder="https://onedrive.live.com/…" hint={isGroup ? 'Make sure your professor and group can open it.' : 'Make sure your professor can open it.'} />
      <Field form={form} name="note" label="Note" optional as="textarea" rows={3} maxLength={1000} style={{ resize: 'vertical' }} />
      <div className="flex flex-wrap gap-2">
        <BusyButton busy={form.busy} busyLabel="Submitting…">{submission ? 'Save new version' : 'Submit work'}</BusyButton>
        {onCancel && <button type="button" className="btn-secondary" onClick={onCancel} disabled={form.busy}>Cancel</button>}
      </div>
    </form>
  );
}

function SubmittedWork({ submission }) {
  return (
    <div className="rounded-md border border-line bg-sunken px-4 py-3 text-sm">
      <a href={submission.workLink} target="_blank" rel="noopener noreferrer" className="link inline-flex max-w-full items-center gap-1.5">
        <span className="truncate">{submission.workLink}</span> <ExternalLink size={14} className="shrink-0" aria-hidden />
      </a>
      {submission.note && <p className="mt-2 whitespace-pre-line break-words text-ink-2">{submission.note}</p>}
    </div>
  );
}

export default function AssignmentPage() {
  const { id } = useParams();
  const { user } = useAuth();
  // Background refresh: when the leader acknowledges, the other members see it without reloading.
  const { data, error, loading, reload } = useAsync(() => api.get(`/assignments/${id}`), [id], { refreshMs: 10_000 });
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sealed, setSealed] = useState(false);
  const toast = useToast();

  if (loading) return <PageSkeleton rows={2} />;
  if (!data) return <ErrorMessage error={error} onRetry={reload} />;
  const { assignment, course, group, submission, permissions } = data;
  const isGroup = assignment.submissionType === 'group';
  const status = submission?.status ?? 'not_submitted';
  const due = dueInfo(assignment.dueDate, status === 'acknowledged');
  const leader = group?.members.find((m) => m.isLeader);

  const acknowledge = async () => {
    setBusy(true);
    try {
      await api.post(`/assignments/${id}/submission/acknowledge`);
      setSealed(true);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setConfirming(false);
      setBusy(false);
      reload();
    }
  };

  let body;
  if (isGroup && !group) {
    body = (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-gold/40 bg-gold-soft px-4 py-3 text-sm text-ink">
        <span className="flex items-center gap-2"><Users size={17} className="shrink-0 text-gold" aria-hidden /> You need a group in this course before you can submit.</span>
        <Link to={`/student/courses/${course.id}`} className="btn-secondary">Set up a group</Link>
      </div>
    );
  } else if (status === 'not_submitted') {
    body = <SubmitForm assignment={assignment} isGroup={isGroup} onSubmitted={reload} />;
  } else if (status === 'acknowledged') {
    body = (
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <Seal date={fmtDate(submission.acknowledgedAt)} size={104} animate={false} />
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-ink-2">
            {isGroup ? <><strong className="font-medium text-ink">{submission.acknowledgedBy}</strong> acknowledged this for everyone in {group.name}.</> : 'You acknowledged this as your final version.'}
          </p>
          <SubmittedWork submission={submission} />
        </div>
      </div>
    );
  } else if (editing) {
    body = <SubmitForm assignment={assignment} submission={submission} isGroup={isGroup} onCancel={() => setEditing(false)} onSubmitted={async () => { await reload(); setEditing(false); }} />;
  } else {
    body = (
      <div className="space-y-4">
        <SubmittedWork submission={submission} />
        <p className="text-sm text-ink-2">
          {permissions.canAcknowledge
            ? `Check the link, then acknowledge it as final${isGroup ? ` for all ${group.members.length} members` : ''}. You can replace it until then.`
            : `Waiting for ${leader?.name} to acknowledge this for the group. Anyone in the group can still replace the link.`}
        </p>
        <div className="flex flex-wrap gap-2">
          {permissions.canAcknowledge && <button className="btn-ok" onClick={() => setConfirming(true)}>Acknowledge submission</button>}
          <button className="btn-secondary" onClick={() => setEditing(true)}><Pencil size={15} aria-hidden /> Replace link</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader crumbs={[{ to: '/student', label: 'My courses' }, { to: `/student/courses/${course.id}`, label: course.title }]} title={assignment.title}>
        <TypeBadge type={assignment.submissionType} />
        <StatusBadge status={status} late={submission?.late} dueDate={assignment.dueDate} />
      </PageHeader>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <section className="panel enter p-5 sm:p-6" style={{ '--i': 1 }}>
            <p className="text-sm">
              <span className="font-medium text-ink">Due {fmtDateTime(assignment.dueDate)}</span>
              <span className={`ml-2 font-medium ${{ ok: 'text-ok', bad: 'text-bad', gold: 'text-gold', muted: 'text-ink-3' }[due.tone]}`}>{due.label}</span>
            </p>
            <p className="mt-3 max-w-prose whitespace-pre-line break-words text-ink-2">{assignment.description || 'No description was added.'}</p>
            {assignment.resourceLink && (
              <a href={assignment.resourceLink} target="_blank" rel="noopener noreferrer" className="link mt-4 inline-flex items-center gap-1.5 text-sm">
                Open assignment files <ExternalLink size={14} aria-hidden />
              </a>
            )}
          </section>

          <section className="panel enter p-5 sm:p-6" style={{ '--i': 2 }} aria-live="polite">
            <h2 className="mb-4 font-serif text-lg font-semibold">{isGroup ? 'Group submission' : 'Your submission'}</h2>
            <div key={`${status}-${editing}`} className="fade-in">{body}</div>
          </section>
        </div>

        <aside className="enter space-y-6" style={{ '--i': 3 }}>
          <Progress status={status} submission={submission} isGroup={isGroup} />
          {group && (
            <section className="panel overflow-hidden">
              <header className="px-5 py-4">
                <h2 className="font-serif text-lg font-semibold">{group.name}</h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-2"><Crown size={13} className="text-gold" aria-hidden /> The leader&apos;s acknowledgment counts for everyone.</p>
              </header>
              <ul className="divide-y divide-line border-t border-line">
                {group.members.map((m) => (
                  <MemberRow key={m.id} member={m} me={user.id}>
                    {status === 'acknowledged' && <span className="shrink-0" title="Acknowledged"><AnimatedCheck /><span className="sr-only">Acknowledged</span></span>}
                  </MemberRow>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={confirming}
        busy={busy}
        title={isGroup ? 'Acknowledge for your whole group?' : 'Acknowledge this submission?'}
        body={isGroup ? `This marks the work as final for every member of ${group?.name}. It can't be undone.` : "This marks your work as final. You won't be able to replace the link afterwards."}
        confirmLabel="Acknowledge"
        onConfirm={acknowledge}
        onCancel={() => setConfirming(false)}
      />
      {sealed && (
        <Modal open onClose={() => setSealed(false)}>
          <div className="flex flex-col items-center py-2 text-center">
            <Seal date={fmtDate(new Date())} />
            <h2 className="mt-5 font-serif text-2xl font-semibold text-ink">Submission acknowledged</h2>
            <p className="mt-1.5 max-w-xs text-ink-2">{isGroup ? `Recorded for every member of ${group?.name}.` : 'Your work is recorded as final.'} Your professor can see it now.</p>
            <button className="btn-primary mt-6 min-w-32" onClick={() => setSealed(false)}>Done</button>
          </div>
        </Modal>
      )}
    </>
  );
}
