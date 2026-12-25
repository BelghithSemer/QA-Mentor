import { eventSchema } from '@/lib/schemas';
import { store } from '@/lib/store';

export async function POST(req: Request) {
  const input = eventSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return Response.json({ error: input.error.issues[0].message }, { status: 400 });
  const event = { id: crypto.randomUUID(), ...input.data, placesLeft: input.data.capacity };
  store.events.push(event);
  return Response.json(event, { status: 201 });
}
