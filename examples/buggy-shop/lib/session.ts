import { cookies } from 'next/headers';
import { data } from './data';

export const OWNER = 'owner@cornershop.test';

/** The email of the signed-in user, or null. */
export async function currentEmail() {
  const id = (await cookies()).get('session')?.value;
  return (id && data.sessions[id]) || null;
}
