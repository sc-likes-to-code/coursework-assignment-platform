import { Link } from 'react-router-dom';
import { ArrowRight, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import GroupPanel from '../../components/GroupPanel';
import { CardGridSkeleton, EmptyState, ErrorMessage, PageHeader } from '../../components/ui';

export default function GroupsPage() {
  const { data, error, loading, reload } = useAsync(async () => {
    const [g, c] = await Promise.all([api.get('/groups'), api.get('/courses')]);
    return { groups: g.groups, ungrouped: c.courses.filter((course) => !g.groups.some((x) => x.courseId === course.id)) };
  });

  if (loading) return <CardGridSkeleton cards={2} />;
  if (!data) return <ErrorMessage error={error} onRetry={reload} />;
  const { groups, ungrouped } = data;

  return (
    <>
      <PageHeader title="My groups" subtitle="You can be in one group per course. The leader manages members and signs off group work." />
      {groups.length === 0 && ungrouped.length === 0 && (
        <EmptyState icon={Users} title="No groups yet" action={<Link to="/student" className="btn-primary">Go to my courses</Link>}>Join a course first, then create a group from its page.</EmptyState>
      )}
      {ungrouped.length > 0 && (
        <ul className="panel enter mb-6 divide-y divide-line" style={{ '--i': 1 }}>
          {ungrouped.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
              <span className="text-ink-2"><span className="font-medium text-ink">{c.code} {c.title}</span>: you have no group yet</span>
              <Link to={`/student/courses/${c.id}`} className="btn-secondary">Set up a group <ArrowRight size={15} aria-hidden /></Link>
            </li>
          ))}
        </ul>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {groups.map((g, i) => (
          <div key={g.id} className="enter" style={{ '--i': i + 2 }}>
            <GroupPanel group={g} onChange={reload} eyebrow={<Link to={`/student/courses/${g.courseId}`} className="link mb-1 inline-block text-sm">{g.courseCode} {g.courseTitle}</Link>} />
          </div>
        ))}
      </div>
    </>
  );
}
