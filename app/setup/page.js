import Header from '../header';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { FIELDS, IMAGES, settings } from '@/lib/config';
import { hasImage } from '@/lib/pdf/assets';
import { transport } from '@/lib/mail';

export const dynamic = 'force-dynamic';
const Row = ({ ok, name, children }) => <li className={ok ? 'ok' : 'no'}><b>{name}</b><span>{children}</span></li>;

async function inspect() {
  const db = await getDb();
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).sort();
  const total = await db.collection(settings.enrollments).countDocuments();
  const filled = async (col, keys) => {
    const counts = await Promise.all(keys.map((k) => db.collection(col).countDocuments({ [k]: { $exists: true, $nin: [null, ''] } })));
    return keys.map((k, i) => [k, counts[i]]).filter(([, n]) => n);
  };
  const rows = [];
  rows.push(['isFormSubmitted = true', settings.enrollments, [['isFormSubmitted', await db.collection(settings.enrollments).countDocuments({ isFormSubmitted: true })]].filter(([, n]) => n)]);
  const label = { name: 'Name', fatherName: 'Father name', email: 'Email', phone: 'Phone', photo: 'Photo', startDate: 'Starting date', endDate: 'Completion date' };
  for (const key of Object.keys(label)) rows.push([label[key], settings.enrollments, await filled(settings.enrollments, FIELDS[key])]);
  rows.push(['Father name', settings.users, await filled(settings.users, FIELDS.fatherName)]);
  rows.push(['Course title', settings.courses, await filled(settings.courses, FIELDS.courseName)]);
  return { names, total, rows };
}

export default async function Setup() {
  await requireAdmin();
  const [db, mail, images] = await Promise.all([
    inspect().catch((e) => ({ error: e.message })),
    (async () => { await transport().verify(); return null; })().catch((e) => e.message),
    Promise.all(IMAGES.map(async (i) => ({ ...i, ok: await hasImage(i.file) }))),
  ]);
  return (
    <><Header />
      <main>
        <h1>Setup check</h1>
        <p>Shows whether MongoDB, email and the image files are ready.</p>
        <div className="cols">
          <section>
            <h2>MongoDB</h2>
            {db.error ? <p className="note bad">{db.error}</p> : <>
              <ul className="checks">{['enrollments', 'users', 'courses'].map((k) => <Row key={k} ok={db.names.includes(settings[k])} name={settings[k]}>{db.names.includes(settings[k]) ? 'Found' : `Not found. Set ${k.toUpperCase()}_COLLECTION`}</Row>)}</ul>
              <p>Collections in this database: {db.names.join(', ') || 'none'}</p>
              <h2>Fields</h2>
              <p>How many records have each field filled. There are {db.total} enrollments.</p>
              <ul className="checks">{db.rows.map(([name, col, f]) => <Row key={name + col} ok={f.length > 0} name={name}>{f.length ? f.map(([k, n]) => `${k}: ${n}`).join(', ') : `Nothing in ${col}`}</Row>)}</ul>
            </>}
          </section>
          <section>
            <h2>Images</h2>
            <p>Put these files in assets/images with exactly these names.</p>
            <ul className="checks">{images.map((i) => <Row key={i.file} ok={i.ok || i.optional} name={i.file}>{i.ok ? 'Found' : i.optional ? 'Optional, not added' : 'Missing'}. {i.use}</Row>)}</ul>
            <h2>Email and automation</h2>
            <ul className="checks">
              <Row ok={!mail} name="Mail server">{mail || 'Connected'}</Row>
              <Row ok={settings.autoSend} name="AUTO_SEND">{settings.autoSend ? 'On' : 'Off'}</Row>
              <Row ok={settings.autoSendFrom} name="AUTO_SEND_FROM">{settings.autoSendFrom || 'Not a valid date'}</Row>
              <Row ok={process.env.CRON_SECRET} name="CRON_SECRET">{process.env.CRON_SECRET ? 'Set' : 'Not set'}</Row>
            </ul>
          </section>
        </div>
      </main></>
  );
}
