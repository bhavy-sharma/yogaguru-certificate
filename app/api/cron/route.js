import { hasSecret } from '@/lib/auth';
import { runAutomatic } from '@/lib/issue';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request) {
  if (!hasSecret(request)) return Response.json({ error: 'Not allowed' }, { status: 401 });
  return Response.json(await runAutomatic());
}
