import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router-dom';
import { BookOpenCheck, Plus } from 'lucide-react';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { useCssVars, dueInfo } from '../../lib/hooks';
import { fmtDate } from '../../lib/format';
import { EmptyState, ErrorMessage, FigureBand, PageHeader, PageSkeleton, ProgressBar } from '../../components/ui';

const short = (s) => (s.length > 16 ? `${s.slice(0, 15)}…` : s);

export default function DashboardPage() {
  const { data, error, loading } = useAsync(() => api.get('/admin/analytics'));
  const c = useCssVars(['ok', 'warn', 'line', 'line-strong', 'ink', 'ink-2', 'surface', 'sunken']);
  if (loading) return <PageSkeleton rows={2} />;
  if (error && !data) return <ErrorMessage error={error} />;

  const { totals, assignments, topGroups } = data;
  const pie = [
    { name: 'Confirmed', value: totals.confirmedSubmissions, color: c.ok },
    { name: 'Awaiting confirmation', value: totals.pendingSubmissions, color: c.warn },
    { name: 'Not submitted', value: totals.outstandingSubmissions, color: c['line-strong'] },
  ].filter((p) => p.value > 0);
  const bars = assignments.map((a) => ({ name: short(a.title), Confirmed: a.confirmed, Pending: a.pending, 'Not submitted': a.notSubmitted }));
  const closing = assignments.filter((a) => new Date(a.dueDate) > new Date() && a.percent < 100).slice(0, 4);

  const tooltip = {
    contentStyle: { background: c.surface, border: `1px solid ${c.line}`, borderRadius: 8, color: c.ink, fontSize: 13, boxShadow: 'none' },
    cursor: { fill: c.sunken },
  };
  const axis = { tick: { fill: c['ink-2'], fontSize: 12 }, stroke: c.line, tickLine: false };

  return (
    <>
      <PageHeader title="Overview" subtitle="How submissions and groups are tracking across your assignments.">
        <Link to="/admin/assignments/new" className="btn-primary"><Plus size={16} aria-hidden /> New assignment</Link>
      </PageHeader>

      <FigureBand
        figures={[
          { label: 'Students', value: totals.students },
          { label: 'Groups', value: totals.groups },
          { label: 'Assignments', value: totals.assignments },
          { label: 'Overall completion', value: totals.overallCompletionPercent, suffix: '%', hint: `${totals.confirmedSubmissions} confirmed` },
        ]}
      />

      {assignments.length === 0 ? (
        <EmptyState icon={BookOpenCheck} title="No assignments yet" action={<Link to="/admin/assignments/new" className="btn-primary">Create an assignment</Link>}>
          Post an assignment with its OneDrive link and submissions will be tracked here.
        </EmptyState>
      ) : (
        <>
          <div className="mb-6 grid gap-5 lg:grid-cols-[1.7fr_1fr]">
            <section className="panel enter px-5 pb-3 pt-5" style={{ '--i': 2 }}>
              <h2 className="mb-4 font-serif text-lg font-semibold">Submissions per assignment</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bars} margin={{ left: -24, right: 4 }} barCategoryGap="28%">
                    <CartesianGrid stroke={c.line} vertical={false} />
                    <XAxis dataKey="name" {...axis} />
                    <YAxis allowDecimals={false} {...axis} axisLine={false} />
                    <Tooltip {...tooltip} />
                    <Legend iconType="square" wrapperStyle={{ fontSize: 13, color: c['ink-2'] }} />
                    <Bar dataKey="Confirmed" stackId="a" fill={c.ok} animationDuration={600} />
                    <Bar dataKey="Pending" stackId="a" fill={c.warn} animationDuration={600} />
                    <Bar dataKey="Not submitted" stackId="a" fill={c['line-strong']} radius={[3, 3, 0, 0]} animationDuration={600} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel enter px-5 pb-3 pt-5" style={{ '--i': 3 }}>
              <h2 className="mb-4 font-serif text-lg font-semibold">Overall status</h2>
              <div className="h-72">
                {pie.length === 0 ? (
                  <p className="pt-24 text-center text-sm text-ink-3">No groups have been created yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pie} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={2} stroke={c.surface} strokeWidth={2} animationDuration={700}>
                        {pie.map((p) => <Cell key={p.name} fill={p.color} />)}
                      </Pie>
                      <Tooltip {...tooltip} />
                      <Legend iconType="square" wrapperStyle={{ fontSize: 13, color: c['ink-2'] }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="panel enter px-5 py-5" style={{ '--i': 4 }}>
              <h2 className="mb-4 font-serif text-lg font-semibold">Closing soon</h2>
              {closing.length === 0 ? (
                <p className="text-sm text-ink-3">No open assignments are due in the future.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {closing.map((a) => (
                    <li key={a.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="mb-1.5 flex items-baseline justify-between gap-3">
                        <Link to={`/admin/assignments/${a.id}`} className="link">{a.title}</Link>
                        <span className={`text-sm ${dueInfo(a.dueDate).tone === 'gold' ? 'font-medium text-gold' : 'text-ink-3'}`}>{fmtDate(a.dueDate)}</span>
                      </div>
                      <ProgressBar percent={a.percent} size="sm" detail={`${a.confirmed} of ${a.total} groups`} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="panel enter px-5 py-5" style={{ '--i': 5 }}>
              <h2 className="mb-4 font-serif text-lg font-semibold">Group performance</h2>
              {topGroups.length === 0 ? (
                <p className="text-sm text-ink-3">Group results appear once assignments are posted.</p>
              ) : (
                <ol className="divide-y divide-line">
                  {topGroups.map((g, i) => (
                    <li key={g.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="mb-1.5 flex items-baseline justify-between gap-3">
                        <span className="font-medium text-ink"><span className="mr-2 text-ink-3">{i + 1}.</span>{g.name}</span>
                        <span className="text-sm text-ink-3">{g.onTime} on time</span>
                      </div>
                      <ProgressBar percent={g.percent} size="sm" detail={`${g.confirmed} of ${g.total}`} />
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
