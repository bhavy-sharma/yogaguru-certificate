import { hasSecret, isAdmin } from '@/lib/auth';
import { getStudent } from '@/lib/students';
import { printData } from '@/lib/issue';
import { renderDocument } from '@/lib/pdf/render';

export const maxDuration = 60;

// Admin preview and download. Your main website can also call it with the CRON_SECRET,
// from its server only, to offer a download button; it then gets issued documents only.
export async function GET(request, { params }) {
  const admin = await isAdmin();
  if (!admin && !hasSecret(request)) return new Response('Not allowed', { status: 401 });
  const { id, type } = await params;
  if (!['idCard', 'certificate'].includes(type)) return new Response('Not found', { status: 404 });
  const s = await getStudent(id);
  if (!s) return new Response('Not found', { status: 404 });
  const issued = s[type]?.sentAt ? s[type] : null;
  if (!issued && !admin) return new Response('Not issued yet', { status: 404 });
  try {
    const pdf = await renderDocument(type, issued || { number: '0000/0000', data: printData(s, type), preview: true });
    const name = `${type === 'idCard' ? 'ID-Card' : 'Certificate'}-${issued ? issued.number.replace('/', '-') : 'preview'}.pdf`;
    return new Response(pdf, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${name}"`, 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error('[document]', e);
    return new Response(`Could not make the PDF: ${e.message}`, { status: 422 });
  }
}
