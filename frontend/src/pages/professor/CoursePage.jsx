import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { BookOpenCheck, Copy, Crown, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { fmtDateTime } from '../../lib/format';
import { dueInfo } from '../../lib/hooks';
import { useToast } from '../../components/Toast';
import { Avatar, ConfirmDialog, DataTable, EmptyState, ErrorMessage, PageHeader, PageSkeleton, ProgressBar, Segmented, StatusBreakdown, TypeBadge } from '../../components/ui';

const percent = (n, total) => (total ? Math.round((n / total) * 100) : 0);

function Assignments({ course, assignments, onChange }) {
  const toast = useToast();
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await api.del(`/assignments/${pending.id}`);
      toast.success('Assignment deleted');
      onChange();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPending(null);
      setBusy(false);
    }
  };

  if (assignments.length === 0) {
    return (
      <EmptyState icon={BookOpenCheck} title="No assignments yet" action={<Link to={`/professor/courses/${course.id}/assignments/new`} className="btn-primary">Create an assignment</Link>}>
        Set a deadline and choose individual or group submission.
      </EmptyState>
    );
  }
  return (
    <>
      <ul className="panel divide-y divide-line overflow-hidden">
        {assignments.map((a, i) => {
          const due = dueInfo(a.dueDate, a.total > 0 && a.acknowledged === a.total);
          return (
            <li key={a.id} className="enter grid items-center gap-x-8 gap-y-4 p-5 md:grid-cols-[minmax(0,1fr)_18rem_auto]" style={{ '--i': Math.min(i, 8) + 1 }}>
              <div className="min-w-0">
                <Link to={`/professor/assignments/${a.id}`} className="font-serif text-[1.15rem] font-semibold text-ink hover:text-accent">{a.title}</Link>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-ink-2">
                  <TypeBadge type={a.submissionType} />
                  <span>{fmtDateTime(a.dueDate)}</span>
                  <span className={`font-medium ${{ ok: 'text-ok', bad: 'text-ink-3', gold: 'text-gold', muted: 'text-ink-3' }[due.tone]}`}>{due.tone === 'bad' ? 'Closed' : due.label}</span>
                </div>
              </div>
              <StatusBreakdown {...a} />
              <div className="flex gap-1">
                <Link to={`/professor/assignments/${a.id}`} className="btn-secondary">Submissions</Link>
                <Link to={`/professor/assignments/${a.id}/edit`} className="btn-quiet !px-2.5" aria-label={`Edit ${a.title}`} title="Edit"><Pencil size={16} /></Link>
                <button className="btn-quiet !px-2.5 text-bad" onClick={() => setPending(a)} aria-label={`Delete ${a.title}`} title="Delete"><Trash2 size={16} /></button>
              </div>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={Boolean(pending)}
        danger
        busy={busy}
        title="Delete this assignment?"
        body={`"${pending?.title}" and every submission for it will be removed. This can't be undone.`}
        confirmLabel="Delete assignment"
        onConfirm={remove}
        onCancel={() => setPending(null)}
      />
    </>
  );
}

function Students({ students, joinCode }) {
  if (students.length === 0) return <EmptyState icon={Users} title="No students yet">Share the join code {joinCode}. Students appear here as they join.</EmptyState>;
  return (
    <DataTable head={['Student', 'Roll number', 'Group', 'Acknowledged']}>
      {students.map((s) => (
        <tr key={s.id}>
          <td className="px-4 py-3">
            <span className="flex items-center gap-3">
              <Avatar name={s.name} />
              <span className="min-w-0"><span className="block font-medium text-ink">{s.name}</span><span className="block text-xs text-ink-3">{s.email}</span></span>
            </span>
          </td>
          <td className="px-4 py-3 text-ink-2">{s.rollNumber || '—'}</td>
          <td className="px-4 py-3 text-ink-2">{s.groupName || <span className="text-warn">No group</span>}</td>
          <td className="w-56 px-4 py-3"><ProgressBar size="sm" percent={percent(s.acknowledged, s.total)} detail={`${s.acknowledged} of ${s.total}`} /></td>
        </tr>
      ))}
    </DataTable>
  );
}

function Groups({ groups }) {
  if (groups.length === 0) return <EmptyState icon={Users} title="No groups yet">Students create their own groups from the course page.</EmptyState>;
  return (
    <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {groups.map((g, i) => (
        <li key={g.id} className="panel enter p-5" style={{ '--i': Math.min(i, 8) + 1 }}>
          <h2 className="mb-3 font-serif text-lg font-semibold">{g.name}</h2>
          <ProgressBar size="sm" percent={percent(g.acknowledged, g.total)} label="Group work" detail={`${g.acknowledged} of ${g.total} acknowledged`} />
          <ul className="mt-4 space-y-2">
            {g.members.map((m) => (
              <li key={m.id} className="flex items-center gap-2.5 text-sm text-ink">
                <Avatar name={m.name} size={26} /> {m.name}
                {m.isLeader && <span className="inline-flex items-center gap-1 text-xs font-medium text-gold"><Crown size={13} aria-hidden /> Leader</span>}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export default function CoursePage() {
  const { id } = useParams();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = ['students', 'groups'].includes(params.get('tab')) ? params.get('tab') : 'assignments';
  const { data, error, loading, reload } = useAsync(async () => {
    const [course, people] = await Promise.all([api.get(`/courses/${id}`), api.get(`/courses/${id}/people`)]);
    return { ...course, ...people };
  }, [id]);

  if (loading) return <PageSkeleton />;
  if (!data) return <ErrorMessage error={error} onRetry={reload} />;
  const { course, assignments, students, groups } = data;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(course.joinCode);
      toast.success('Join code copied');
    } catch {
      toast.error(`Couldn't copy. The join code is ${course.joinCode}`);
    }
  };

  return (
    <>
      <PageHeader crumbs={[{ to: '/professor', label: 'My courses' }]} title={course.title} subtitle={[course.code, course.term].filter(Boolean).join(' · ')}>
        <button className="btn-secondary" onClick={copyCode} title="Copy the join code">
          Join code <span className="font-semibold tracking-widest">{course.joinCode}</span> <Copy size={15} aria-hidden />
        </button>
        <Link to={`/professor/courses/${id}/assignments/new`} className="btn-primary"><Plus size={16} aria-hidden /> New assignment</Link>
      </PageHeader>
      <div className="enter mb-5 overflow-x-auto" style={{ '--i': 1 }}>
        <Segmented
          label="Course sections"
          value={tab}
          onChange={(v) => setParams(v === 'assignments' ? {} : { tab: v }, { replace: true })}
          options={[
            { value: 'assignments', label: 'Assignments', count: assignments.length },
            { value: 'students', label: 'Students', count: students.length },
            { value: 'groups', label: 'Groups', count: groups.length },
          ]}
        />
      </div>
      {tab === 'assignments' && <Assignments course={course} assignments={assignments} onChange={reload} />}
      {tab === 'students' && <Students students={students} joinCode={course.joinCode} />}
      {tab === 'groups' && <Groups groups={groups} />}
    </>
  );
}
