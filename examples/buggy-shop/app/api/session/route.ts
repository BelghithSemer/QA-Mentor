import { cookies } from 'next/headers';
import { data } from '@/lib/data';
import { sessionSchema } from '@/lib/validation';

export async function POST(req: Request) {
  const input = sessionSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return Response.json({ error: input.error.issues[0].message }, { status: 400 });
  const id = crypto.randomUUID();
  data.sessions[id] = input.data.email;
  (await cookies()).set('session', id, { httpOnly: true, sameSite: 'lax' });
  return Response.json({ email: input.data.email });
}

export async function DELETE() {
  const jar = await cookies();
  delete data.sessions[jar.get('session')?.value ?? ''];
  jar.delete('session');
  return Response.json({});
}
