import { getDb, DOCUMENTS } from '@/lib/db';
import { dayKey, printDate, today } from '@/lib/dates';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Verify | The Yogaguru Institute', robots: { index: false } };

// Public page opened by the QR code. It never shows email, phone or photo.
export default async function Verify({ params }) {
  const { token } = await params;
  const doc = /^[a-f0-9]{32}$/.test(token) ? await (await getDb()).collection(DOCUMENTS).findOne({ token, sentAt: { $exists: true } }) : null;
  if (!doc) return <main className="narrow"><h1>Not found</h1><p className="note bad">This code does not match any certificate or ID card issued by The Yogaguru Institute.</p></main>;
  const card = doc.type === 'idCard';
  const expired = card && dayKey(doc.data.endDate) < today();
  return (
    <main className="narrow">
      <h1>The Yogaguru Institute</h1>
      <p className={expired ? 'note bad' : 'note good'}>{expired ? 'This ID card was issued by us, but it has expired.' : `This ${card ? 'ID card' : 'certificate'} is genuine.`}</p>
      <dl>
        <dt>Name</dt><dd>{doc.data.name}</dd>
        <dt>{card ? 'ID No' : 'Regd. No.'}</dt><dd>{doc.number}</dd>
        <dt>Course</dt><dd>{doc.data.courseTitle}</dd>
       
      </dl>
    </main>
  );
}
