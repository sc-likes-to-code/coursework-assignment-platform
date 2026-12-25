import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpenCheck, CheckCircle2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { dueInfo } from '../../lib/hooks';
import GroupPanel, { CreateGroupForm } from '../../components/GroupPanel';
import { EmptyState, ErrorMessage, PageHeader, PageSkeleton, ProgressBar, Segmented, StatusBadge, TypeBadge } from '../../components/ui';

const TONE = { ok: 'text-ok', bad: 'text-bad', gold: 'text-gold', muted: 'text-ink-3' };

function DateBlock({ date, tone }) {
  const d = new Date(date);
  const edge = tone === 'bad' ? 'border-bad/50' : tone === 'gold' ? 'border-gold/50' : 'border-line';
  return (
    <div className={`flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-md border bg-sunken ${edge}`} aria-hidden>
      <span className="text-xs font-medium text-ink-2">{d.toLocaleString(undefined, { month: 'short' })}</span>
      <span className="font-serif text-2xl font-semibold leading-none text-ink">{d.getDate()}</span>
    </div>
  );
}

function AssignmentRow({ a, index }) {
  const due = dueInfo(a.dueDate, a.status === 'acknowledged');
  return (
    <li className="enter" style={{ '--i': Math.min(index, 8) + 2 }}>
      <Link to={`/student/assignments/${a.id}`} className="flex gap-4 p-5 transition-colors duration-150 hover:bg-sunken/60">
        <DateBlock date={a.dueDate} tone={due.tone} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="font-serif text-[1.15rem] font-semibold text-ink">{a.title}</h2>
            <span className={`text-sm font-medium ${TONE[due.tone]}`}>{due.label}</span>
          </div>
          {a.description && <p className="mt-1 line-clamp-2 text-sm text-ink-2">{a.description}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <TypeBadge type={a.submissionType} />
            <StatusBadge status={a.status} late={a.late} dueDate={a.dueDate} />
          </div>
        </div>
      </Link>
    </li>
  );
}

export default function CoursePage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useAsync(() => api.get(`/courses/${id}`), [id], { refreshMs: 30_000 });
  const [filter, setFilter] = useState('all');

  if (loading) return <PageSkeleton />;
  if (!data) return <ErrorMessage error={error} onRetry={reload} />;
  const { course, assignments, group } = data;
  const done = assignments.filter((a) => a.status === 'acknowledged');
  const todo = assignments.filter((a) => a.status !== 'acknowledged');
  const shown = { all: assignments, todo, done }[filter];

  return (
    <>
      <PageHeader crumbs={[{ to: '/student', label: 'My courses' }]} title={course.title} subtitle={[course.code, course.professorName, course.term].filter(Boolean).join(' · ')} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {assignments.length === 0 ? (
            <EmptyState icon={BookOpenCheck} title="No assignments yet">They&apos;ll appear here with a due date once your professor posts them.</EmptyState>
          ) : (
            <>
              <div className="panel enter mb-5 px-5 py-4" style={{ '--i': 1 }}>
                <ProgressBar percent={Math.round((done.length / assignments.length) * 100)} label="Your progress" detail={`${done.length} of ${assignments.length} acknowledged`} />
              </div>
              <div className="enter mb-4" style={{ '--i': 1 }}>
                <Segmented
                  label="Filter assignments"
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: 'all', label: 'All', count: assignments.length },
                    { value: 'todo', label: 'To do', count: todo.length },
                    { value: 'done', label: 'Done', count: done.length },
                  ]}
                />
              </div>
              {shown.length === 0 ? (
                <EmptyState icon={CheckCircle2} title={filter === 'todo' ? 'Nothing left to do' : 'Nothing finished yet'}>
                  {filter === 'todo' ? 'Every assignment in this course is acknowledged.' : 'Work appears here once it is acknowledged.'}
                </EmptyState>
              ) : (
                <ul key={filter} className="panel divide-y divide-line overflow-hidden">
                  {shown.map((a, i) => <AssignmentRow key={a.id} a={a} index={i} />)}
                </ul>
              )}
            </>
          )}
        </div>
        <aside className="enter" style={{ '--i': 3 }}>
          {group ? (
            <GroupPanel group={group} onChange={reload} />
          ) : (
            <section className="panel p-5">
              <h2 className="font-serif text-lg font-semibold">Your group</h2>
              <p className="mb-4 mt-1 text-sm text-ink-2">You need a group to submit group work. Create one, or give its leader your email so they can add you.</p>
              <CreateGroupForm courseId={course.id} onCreated={reload} />
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
