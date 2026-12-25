import { Link, useNavigate, useParams } from 'react-router-dom';
import { UserRound, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { toLocalInput } from '../../lib/format';
import { isHttpsUrl, useForm } from '../../lib/useForm';
import { useToast } from '../../components/Toast';
import { BusyButton, ErrorMessage, Field, PageHeader, PageSkeleton } from '../../components/ui';

const TYPES = [
  { value: 'individual', label: 'Individual', hint: 'Each student submits and acknowledges their own work.', icon: UserRound },
  { value: 'group', label: 'Group', hint: 'One submission per group. The leader acknowledges it for everyone.', icon: Users },
];

function AssignmentForm({ course, assignment }) {
  const navigate = useNavigate();
  const toast = useToast();
  const form = useForm(
    {
      title: assignment?.title ?? '',
      description: assignment?.description ?? '',
      dueDate: assignment ? toLocalInput(assignment.dueDate) : '',
      submissionType: assignment?.submissionType ?? 'individual',
      resourceLink: assignment?.resourceLink ?? '',
    },
    {
      title: (v) => v.trim().length < 2 && 'Enter a title',
      dueDate: (v) => {
        if (!v) return 'Choose a due date and time';
        const unchanged = assignment && v === toLocalInput(assignment.dueDate);
        return !unchanged && new Date(v) < new Date() && 'Choose a time in the future';
      },
      resourceLink: (v) => v.trim() !== '' && !isHttpsUrl(v) && 'Enter a full link, starting with https://',
    },
  );

  const save = async (values) => {
    const payload = { ...values, dueDate: new Date(values.dueDate).toISOString() };
    const res = assignment ? await api.put(`/assignments/${assignment.id}`, payload) : await api.post(`/courses/${course.id}/assignments`, payload);
    toast.success(assignment ? 'Changes saved' : 'Assignment posted');
    navigate(`/professor/assignments/${res.assignment.id}`);
  };

  return (
    <form onSubmit={form.submit(save)} className="panel enter max-w-2xl space-y-6 p-5 sm:p-6" style={{ '--i': 1 }} noValidate>
      <ErrorMessage error={form.formError} />
      <Field form={form} name="title" label="Title" maxLength={200} />
      <Field form={form} name="description" label="Description" optional as="textarea" rows={5} maxLength={5000} style={{ resize: 'vertical' }} />
      <fieldset>
        <legend className="label">Submission type</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {TYPES.map(({ value, label, hint, icon: Icon }) => (
            <label key={value} className="cursor-pointer rounded-md border border-line-strong bg-surface p-3.5 transition-colors duration-150 hover:border-ink-3 has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
              <input type="radio" name="submissionType" value={value} checked={form.values.submissionType === value} onChange={() => form.set('submissionType', value)} className="sr-only" />
              <span className="flex items-center gap-2 text-sm font-medium text-ink"><Icon size={17} className="text-accent" aria-hidden /> {label}</span>
              <span className="mt-1 block text-xs text-ink-2">{hint}</span>
            </label>
          ))}
        </div>
        {form.errors.submissionType && <p role="alert" className="mt-1.5 text-xs font-medium text-bad">{form.errors.submissionType}</p>}
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field form={form} name="dueDate" label="Due date and time" type="datetime-local" />
        <Field form={form} name="resourceLink" label="Assignment files" optional type="url" placeholder="https://onedrive.live.com/…" />
      </div>
      <div className="flex justify-end gap-2 border-t border-line pt-5">
        <Link to={assignment ? `/professor/assignments/${assignment.id}` : `/professor/courses/${course.id}`} className="btn-secondary">Cancel</Link>
        <BusyButton busy={form.busy} busyLabel="Saving…">{assignment ? 'Save changes' : 'Post assignment'}</BusyButton>
      </div>
    </form>
  );
}

export function NewAssignmentPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useAsync(() => api.get(`/courses/${id}`), [id]);
  if (loading) return <PageSkeleton rows={2} />;
  if (!data) return <ErrorMessage error={error} onRetry={reload} />;
  return (
    <>
      <PageHeader crumbs={[{ to: '/professor', label: 'My courses' }, { to: `/professor/courses/${id}`, label: data.course.title }]} title="New assignment" />
      <AssignmentForm course={data.course} />
    </>
  );
}

export function EditAssignmentPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useAsync(() => api.get(`/assignments/${id}`), [id]);
  if (loading) return <PageSkeleton rows={2} />;
  if (!data) return <ErrorMessage error={error} onRetry={reload} />;
  return (
    <>
      <PageHeader crumbs={[{ to: `/professor/courses/${data.course.id}`, label: data.course.title }, { to: `/professor/assignments/${id}`, label: data.assignment.title }]} title="Edit assignment" />
      <AssignmentForm course={data.course} assignment={data.assignment} />
    </>
  );
}
