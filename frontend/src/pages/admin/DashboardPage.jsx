import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { EmptyState, ErrorMessage, PageHeader, ProgressBar, Spinner, StatCard } from '../../components/ui';

const COLORS = { confirmed: '#10b981', pending: '#f59e0b', outstanding: '#cbd5e1' };
const short = (s) => (s.length > 14 ? `${s.slice(0, 13)}…` : s);

export default function DashboardPage() {
  const { data, error, loading } = useAsync(() => api.get('/admin/analytics'));
  if (loading) return <Spinner />;
  if (error && !data) return <ErrorMessage error={error} />;

  const { totals, assignments, groups, topGroups } = data;
  const pie = [
    { name: 'Confirmed', value: totals.confirmedSubmissions, color: COLORS.confirmed },
    { name: 'Awaiting confirmation', value: totals.pendingSubmissions, color: COLORS.pending },
    { name: 'Not submitted', value: totals.outstandingSubmissions, color: COLORS.outstanding },
  ].filter((p) => p.value > 0);
  const bars = assignments.map((a) => ({ name: short(a.title), Confirmed: a.confirmed, Pending: a.pending, 'Not submitted': a.notSubmitted }));

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Submission completion and group performance at a glance.">
        <Link to="/admin/assignments/new" className="btn-primary">+ New assignment</Link>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Students" value={totals.students} />
        <StatCard label="Groups" value={totals.groups} />
        <StatCard label="Assignments" value={totals.assignments} />
        <StatCard label="Overall completion" value={`${totals.overallCompletionPercent}%`} hint={`${totals.confirmedSubmissions} confirmed submissions`} />
      </div>

      {assignments.length === 0 ? (
        <EmptyState title="No data yet">Create an assignment to start tracking submissions.</EmptyState>
      ) : (
        <>
          <div className="mb-6 grid gap-4 lg:grid-cols-3">
            <div className="card lg:col-span-2">
              <h2 className="mb-4 font-medium text-slate-900">Submissions per assignment</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bars} margin={{ left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Confirmed" stackId="a" fill={COLORS.confirmed} />
                    <Bar dataKey="Pending" stackId="a" fill={COLORS.pending} />
                    <Bar dataKey="Not submitted" stackId="a" fill={COLORS.outstanding} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <h2 className="mb-4 font-medium text-slate-900">Overall status</h2>
              <div className="h-72">
                {pie.length === 0 ? (
                  <p className="pt-20 text-center text-sm text-slate-500">No groups yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                        {pie.map((p) => <Cell key={p.name} fill={p.color} />)}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card">
              <h2 className="mb-4 font-medium text-slate-900">Top performing groups</h2>
              {topGroups.length === 0 ? (
                <p className="text-sm text-slate-500">No group activity yet.</p>
              ) : (
                <ol className="space-y-4">
                  {topGroups.map((g, i) => (
                    <li key={g.id}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="font-medium text-slate-800">{i + 1}. {g.name}</span>
                        <span className="text-slate-500">{g.onTime} on time</span>
                      </div>
                      <ProgressBar percent={g.percent} label={`${g.confirmed} of ${g.total}`} />
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="card">
              <h2 className="mb-4 font-medium text-slate-900">Completion by assignment</h2>
              <ul className="space-y-4">
                {assignments.map((a) => (
                  <li key={a.id}>
                    <Link to={`/admin/assignments/${a.id}`} className="mb-1 block text-sm font-medium text-indigo-700 hover:underline">{a.title}</Link>
                    <ProgressBar percent={a.percent} label={`${a.confirmed} of ${a.total} groups`} size="sm" />
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {groups.length === 0 && <p className="mt-4 text-sm text-slate-500">No student groups have been created yet.</p>}
        </>
      )}
    </>
  );
}
