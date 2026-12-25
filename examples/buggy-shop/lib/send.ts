const GENERAL = 'Something went wrong. Please try again.';

export class Refused extends Error {}

/** Sends JSON and returns the answer. Throws the server's message when the request was refused. */
export async function send(url: string, body: unknown = {}, method = 'POST') {
  const res = await fetch(url, { method, body: JSON.stringify(body) });
  const answer = await res.json().catch(() => null);
  if (!res.ok) throw new Refused(answer?.error ?? GENERAL);
  return answer;
}

export const messageOf = (e: unknown) => (e instanceof Refused ? e.message : GENERAL);
