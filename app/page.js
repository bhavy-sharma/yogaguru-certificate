import Link from 'next/link';
import Header from './header';
import Status from './status';
import ActionForm from './action-form';
import { runNowAction } from './actions';
import { requireAdmin } from '@/lib/auth';
import { listStudents } from '@/lib/students';
import { settings } from '@/lib/config';
import { printDate } from '@/lib/dates';

export const dynamic = 'force-dynamic';
const has = (s, ...list) => list.includes(s.state.idCard.status) || list.includes(s.state.certificate.status);
const TABS = {
  all: ['All', () => true],
  ready: ['Ready to send', (s) => has(s, 'ready')],
  missing: ['Details missing', (s) => has(s, 'missing')],
  sent: ['Sent', (s) => has(s, 'sent')],
  failed: ['Failed', (s) => has(s, 'failed', 'sending')],
};

export default async function Home({ searchParams }) {
  await requireAdmin();
  const { q = '', tab = 'all' } = await searchParams;
  let students;
  try { students = await listStudents(); } catch (e) {
    return <><Header /><main><h1>Database not connected</h1><p className="note bad">{e.message}</p><p>Check MONGODB_URI and MONGODB_DB in .env.local, then restart.</p></main></>;
  }
  const needle = String(q).toLowerCase().trim();
  const found = students.filter((s) => !needle || [s.name, s.email, s.phone, s.idCard?.number, s.certificate?.number].some((v) => v?.toLowerCase().includes(needle)));
  const active = TABS[tab] ? tab : 'all';
  const rows = found.filter(TABS[active][1]);

  return (
    <><Header />
      <main>
        <div className="head">
          <div>
            <h1>Students</h1>
            <p>{settings.autoSend && settings.autoSendFrom ? `Automatic sending is on for dates from ${printDate(settings.autoSendFrom)}.` : 'Automatic sending is off. Turn it on in .env.local after checking the previews.'}</p>
          </div>
          <ActionForm action={runNowAction} label="Run automatic sending now" quiet className="right" />
        </div>
        <form className="search"><input type="hidden" name="tab" value={active} /><input type="search" name="q" defaultValue={q} placeholder="Name, email, phone or number" aria-label="Search students" /><button className="btn quiet">Search</button></form>
        <nav className="tabs">{Object.entries(TABS).map(([k, [label, fn]]) =>
          <Link key={k} href={{ pathname: '/', query: { tab: k, ...(q && { q }) } }} aria-current={k === active ? 'page' : undefined}>{label} <b>{found.filter(fn).length}</b></Link>)}</nav>
        {rows.length ? (
          <div className="scroll"><table>
            <thead><tr><th>Student</th><th>Course</th><th>Duration</th><th>ID card</th><th>Certificate</th></tr></thead>
            <tbody>{rows.map((s) => (
              <tr key={s.id}>
                <td><Link href={`/students/${s.id}`}>{s.name || 'No name'}</Link><small>{s.email}</small></td>
                <td>{s.hours ? `${s.hours} hours` : '–'}<small>{s.courseName}</small></td>
                <td className="nowrap">{printDate(s.startDate) || '–'}<small>to {printDate(s.endDate) || '–'}</small></td>
                <td><Status state={s.state.idCard} doc={s.idCard} /></td>
                <td><Status state={s.state.certificate} doc={s.certificate} /></td>
              </tr>))}</tbody>
          </table></div>
        ) : <p className="empty">{students.length ? 'No students match this view.' : `No records in the "${settings.enrollments}" collection. Open Setup check to see the collections your database has.`}</p>}
      </main></>
  );
}
