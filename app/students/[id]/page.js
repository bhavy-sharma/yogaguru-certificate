import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '../../header';
import Status from '../../status';
import ActionForm from '../../action-form';
import { saveDetailsAction, sendAction } from '../../actions';
import { requireAdmin } from '@/lib/auth';
import { blockers, getStudent } from '@/lib/students';
import { COURSES } from '@/lib/config';
import { printDate } from '@/lib/dates';

export const dynamic = 'force-dynamic';
const TITLES = { idCard: 'ID card', certificate: 'Certificate' };

export default async function Student({ params }) {
  await requireAdmin();
  const s = await getStudent((await params).id);
  if (!s) notFound();
  const o = s.override;
  const blocked = { idCard: await blockers(s, 'idCard'), certificate: await blockers(s, 'certificate') };
  const canPreview = (t) => !s.checks.some((c) => !c.ok && c.on.includes(t) && !['Form submitted', 'Payment', 'Email'].includes(c.label));

  return (
    <><Header />
      <main>
        <p><Link href="/">All students</Link></p>
        <h1>{s.name || 'No name'}</h1>
        <p>{s.courseName || 'Course not found'}, {printDate(s.startDate) || 'no start date'} to {printDate(s.endDate) || 'no completion date'}</p>
        <div className="cols">
          <section>
            <h2>Database check</h2>
            <ul className="checks">{s.checks.map((c) => <li key={c.label} className={c.ok ? 'ok' : 'no'}><b>{c.label}</b><span>{c.ok ? 'OK' : c.problem}</span></li>)}</ul>
          </section>
          <section>
            <h2>Correct details</h2>
            <p>Leave a box empty to use the value from MongoDB. Your main records are not changed.</p>
            <ActionForm action={saveDetailsAction} label="Save details" quiet className="stack">
              <input type="hidden" name="id" value={s.id} />
              <label>Title<select name="salutation" defaultValue={o.salutation || ''}><option value="">Automatic ({s.salutation || 'none'})</option>{['Mr.', 'Mrs.', 'Ms.', 'Dr.'].map((v) => <option key={v}>{v}</option>)}</select></label>
              <label>Name<input name="name" defaultValue={o.name || ''} placeholder={s.name} maxLength={100} /></label>
              <label>Father or husband name<input name="fatherName" defaultValue={o.fatherName || ''} placeholder={s.fatherName || 'Not in database'} maxLength={100} /></label>
              <label>Designation on ID card<input name="designation" defaultValue={o.designation || ''} placeholder={s.designation} maxLength={100} /></label>
              <label>Course hours<select name="hours" defaultValue={o.hours || ''}><option value="">Automatic ({s.hours || 'not found'})</option>{Object.keys(COURSES).map((h) => <option key={h}>{h}</option>)}</select></label>
            </ActionForm>
          </section>
        </div>
        <div className="cols">
          {Object.keys(TITLES).map((type) => {
            const doc = s[type], sent = Boolean(doc?.sentAt);
            const src = `/api/documents/${s.id}/${type}`;
            return (
              <section key={type}>
                <div className="head"><h2>{TITLES[type]}</h2><Status state={s.state[type]} doc={doc} /></div>
                {sent && <p>Sent to {doc.sentTo} on {printDate(doc.sentAt)}.</p>}
                {doc?.lastError && <p className="note bad">Last error: {doc.lastError}</p>}
                {blocked[type].length > 0 && <ul className="note bad">{blocked[type].map((b) => <li key={b}>{b}</li>)}</ul>}
                <ActionForm action={sendAction} disabled={blocked[type].length > 0} quiet={sent}
                  label={sent ? 'Send again with latest details' : `Send ${TITLES[type]} by email`} busy="Sending…"
                  confirm={`Email the ${TITLES[type]} to ${s.email}?`}>
                  <input type="hidden" name="id" value={s.id} /><input type="hidden" name="type" value={type} />
                </ActionForm>
                {canPreview(type) ? <><p><a href={src} target="_blank">Open PDF</a></p><iframe className={type} src={`${src}#toolbar=0&view=Fit`} title={`${TITLES[type]} preview`} /></> : <p className="empty">The preview appears when the missing details are filled in.</p>}
              </section>);
          })}
        </div>
      </main></>
  );
}
