import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Plus } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { dueInfo } from '../../lib/hooks';
import { useForm } from '../../lib/useForm';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/Toast';
import { AnimatedCheck, BusyButton, CardGridSkeleton, EmptyState, ErrorMessage, Field, Modal, PageHeader, ProgressBar } from '../../components/ui';

const TONE = { ok: 'text-ok', bad: 'text-bad', gold: 'text-gold', muted: 'text-ink-3' };

function CourseCard({ course, index }) {
  const done = course.total > 0 && course.acknowledged === course.total;
  const due = course.nextDue && dueInfo(course.nextDue.dueDate);
  return (
    <li className="enter" style={{ '--i': Math.min(index, 8) + 1 }}>
      <Link to={`/student/courses/${course.id}`} className="panel card-link group flex h-full flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="text-sm font-medium text-gold">{course.code}</span>
          <ArrowRight size={18} className="text-ink-3 transition-transform duration-150 group-hover:translate-x-1 group-hover:text-accent" aria-hidden />
        </div>
        <h2 className="mt-1 font-serif text-xl font-semibold text-ink">{course.title}</h2>
        <p className="mt-1 text-sm text-ink-2">{course.professorName}</p>

        <div className="mb-5 mt-5 min-h-11 text-sm">
          {done ? (
            <p className="flex items-center gap-2 font-medium text-ok"><AnimatedCheck size={18} /> All work acknowledged</p>
          ) : due ? (
            <>
              <p className="truncate font-medium text-ink">Next: {course.nextDue.title}</p>
              <p className={`font-medium ${TONE[due.tone]}`}>{due.label}</p>
            </>
          ) : (
            <p className="text-ink-3">No assignments yet</p>
          )}
        </div>
        <div className="mt-auto">
          <ProgressBar
            percent={course.total ? Math.round((course.acknowledged / course.total) * 100) : 0}
            label="Progress"
            detail={`${course.acknowledged} of ${course.total}`}
          />
        </div>
      </Link>
    </li>
  );
}

function JoinCourse({ onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const form = useForm({ joinCode: '' }, { joinCode: (v) => v.trim().length !== 6 && 'Join codes have 6 characters' });
  const join = async (values) => {
    const { course } = await api.post('/courses/join', values);
    toast.success(`You joined ${course.title}`);
    navigate(`/student/courses/${course.id}`);
  };
  return (
    <Modal open onClose={form.busy ? undefined : onClose} title="Join a course">
      <form onSubmit={form.submit(join)} className="space-y-5" noValidate>
        <ErrorMessage error={form.formError} />
        <Field form={form} name="joinCode" label="Join code" hint="Your professor shares this 6-character code." placeholder="DBSYS3" maxLength={6} autoComplete="off" spellCheck={false} style={{ textTransform: 'uppercase', letterSpacing: '0.15em' }} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={form.busy}>Cancel</button>
          <BusyButton busy={form.busy} busyLabel="Joining…">Join course</BusyButton>
        </div>
      </form>
    </Modal>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(() => api.get('/courses'));
  const [joining, setJoining] = useState(false);

  if (loading) return <CardGridSkeleton />;
  if (!data) return <ErrorMessage error={error} onRetry={reload} />;
  const { courses } = data;
  const open = courses.reduce((n, c) => n + c.total - c.acknowledged, 0);
  const joinButton = <button className="btn-primary" onClick={() => setJoining(true)}><Plus size={16} aria-hidden /> Join a course</button>;

  return (
    <>
      <PageHeader
        title={`Hello, ${user.name.split(' ')[0]}`}
        subtitle={courses.length === 0 ? 'Join your first course to get started.' : open === 0 ? "You're all caught up." : `${open} assignment${open === 1 ? '' : 's'} still to finish across your courses.`}
      >
        {courses.length > 0 && joinButton}
      </PageHeader>
      {courses.length === 0 ? (
        <EmptyState icon={BookOpen} title="No courses yet" action={joinButton}>Ask your professor for the course&apos;s join code. Your courses will appear here.</EmptyState>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map((c, i) => <CourseCard key={c.id} course={c} index={i} />)}
        </ul>
      )}
      {joining && <JoinCourse onClose={() => setJoining(false)} />}
    </>
  );
}
