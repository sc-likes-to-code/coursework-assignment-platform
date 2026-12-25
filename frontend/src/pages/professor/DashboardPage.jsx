import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Plus, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { useForm } from '../../lib/useForm';
import { useToast } from '../../components/Toast';
import { BusyButton, CardGridSkeleton, EmptyState, ErrorMessage, Field, FigureBand, Modal, PageHeader, StatusBreakdown } from '../../components/ui';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function CourseCard({ course, index }) {
  return (
    <li className="enter" style={{ '--i': Math.min(index, 8) + 2 }}>
      <Link to={`/professor/courses/${course.id}`} className="panel card-link group flex h-full flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="text-sm font-medium text-gold">{[course.code, course.term].filter(Boolean).join(' · ')}</span>
          <ArrowRight size={18} className="text-ink-3 transition-transform duration-150 group-hover:translate-x-1 group-hover:text-accent" aria-hidden />
        </div>
        <h2 className="mt-1 font-serif text-xl font-semibold text-ink">{course.title}</h2>
        <p className="mb-6 mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
          <span className="inline-flex items-center gap-1.5"><Users size={15} aria-hidden /> {plural(course.studentCount, 'student')}</span>
          <span className="inline-flex items-center gap-1.5"><BookOpen size={15} aria-hidden /> {plural(course.assignmentCount, 'assignment')}</span>
        </p>
        <div className="mt-auto">
          {course.total > 0 ? <StatusBreakdown {...course} /> : (
            <p className="text-sm text-ink-3">{course.studentCount === 0 ? `Share the join code ${course.joinCode} to add students.` : 'Submission statuses appear once you post an assignment.'}</p>
          )}
        </div>
      </Link>
    </li>
  );
}

function CreateCourse({ onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const form = useForm(
    { code: '', title: '', term: '', description: '' },
    { code: (v) => v.trim().length < 2 && 'Enter a course code', title: (v) => v.trim().length < 2 && 'Enter a course title' },
  );
  const create = async (values) => {
    const { course } = await api.post('/courses', values);
    toast.success(`${course.code} created`);
    navigate(`/professor/courses/${course.id}`);
  };
  return (
    <Modal open wide onClose={form.busy ? undefined : onClose} title="New course">
      <form onSubmit={form.submit(create)} className="space-y-4" noValidate>
        <ErrorMessage error={form.formError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field form={form} name="code" label="Course code" placeholder="CS301" maxLength={20} />
          <Field form={form} name="term" label="Term" optional placeholder="Winter 2026" maxLength={40} />
        </div>
        <Field form={form} name="title" label="Title" placeholder="Database Systems" maxLength={150} />
        <Field form={form} name="description" label="Description" optional as="textarea" rows={3} maxLength={2000} />
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={form.busy}>Cancel</button>
          <BusyButton busy={form.busy} busyLabel="Creating…">Create course</BusyButton>
        </div>
      </form>
    </Modal>
  );
}

export default function DashboardPage() {
  const { data, error, loading, reload } = useAsync(() => api.get('/courses'));
  const [creating, setCreating] = useState(false);
  if (loading) return <CardGridSkeleton />;
  if (!data) return <ErrorMessage error={error} onRetry={reload} />;

  const { courses } = data;
  const sum = (key) => courses.reduce((n, c) => n + c[key], 0);
  const total = sum('total');
  const newButton = <button className="btn-primary" onClick={() => setCreating(true)}><Plus size={16} aria-hidden /> New course</button>;

  return (
    <>
      <PageHeader title="My courses" subtitle="Student numbers and submission statuses for everything you teach.">{courses.length > 0 && newButton}</PageHeader>
      {courses.length === 0 ? (
        <EmptyState icon={BookOpen} title="No courses yet" action={newButton}>Create a course, then share its join code with your students.</EmptyState>
      ) : (
        <>
          <FigureBand
            figures={[
              { label: 'Enrolments', value: sum('studentCount'), hint: `across ${plural(courses.length, 'course')}` },
              { label: 'Assignments', value: sum('assignmentCount') },
              { label: 'Waiting for acknowledgment', value: sum('submitted') },
              { label: 'Completion', value: total ? Math.round((sum('acknowledged') / total) * 100) : 0, suffix: '%', hint: `${sum('acknowledged')} of ${total} acknowledged` },
            ]}
          />
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {courses.map((c, i) => <CourseCard key={c.id} course={c} index={i} />)}
          </ul>
        </>
      )}
      {creating && <CreateCourse onClose={() => setCreating(false)} />}
    </>
  );
}
