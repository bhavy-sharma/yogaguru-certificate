import { hasSecret } from '@/lib/auth';
import { autoAllowed, issue } from '@/lib/issue';
import { getStudent } from '@/lib/students';

export const maxDuration = 60;

// Call this from your main website right after isFormSubmitted becomes true.
// It sends the ID card straight away. Calling it twice does not send twice.
export async function POST(request) {
  if (!hasSecret(request)) return Response.json({ error: 'Not allowed' }, { status: 401 });
  const { enrollmentId } = await request.json().catch(() => ({}));
  const s = await getStudent(String(enrollmentId || ''));
  if (!s) return Response.json({ ok: false, message: 'Enrollment not found' }, { status: 404 });
  if (s.state.idCard.canIssue && !autoAllowed(s, 'idCard')) return Response.json({ ok: false, message: 'Automatic sending is off for this student' });
  return Response.json(await issue(s.id, 'idCard'));
}
