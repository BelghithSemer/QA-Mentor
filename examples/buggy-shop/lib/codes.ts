const CODES = [
  { code: 'WELCOME10', percent: 10, lastDay: '2035-12-31' },
  { code: 'SUMMER25', percent: 25, lastDay: '2025-08-31' },
];

export function findCode(text: string) {
  const wanted = text.trim().toUpperCase();
  return CODES.find((c) => c.code === wanted);
}
