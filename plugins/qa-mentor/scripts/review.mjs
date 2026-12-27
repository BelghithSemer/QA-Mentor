// Opens a page where the user confirms, corrects or rejects the use cases. Every answer is saved at once.
// The page is served only on this computer, at an address with a random key, until the user presses Finish.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { applyAnswers } from './lib/answers.mjs';
import { html, raw } from './lib/html.mjs';
import { openPage } from './lib/open.mjs';
import { cli, fail, isObject, loadUseCases, saveUseCases, UserError } from './lib/store.mjs';

const HELP = `Usage: node review.mjs <command>
  open                 Open the review page and wait until the user has finished
  serve                The same, but only print the address`;
const HOURS = 4;
const LIMIT = 1_000_000;

const PLUGIN = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, PLUGIN), 'utf8');

function page(useCases, nonce) {
  // "<" is written as \u003c, so text from the project cannot end the script element.
  const data = JSON.stringify(useCases).replaceAll('<', '\\u003c');
  return String(html`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Review the use cases</title>
<style nonce="${nonce}">${raw(read('dashboard/style.css') + read('review/style.css'))}</style>
</head>
<body>
<div class="wrap" id="app"></div>
<script nonce="${nonce}" type="application/json" id="data">${raw(data)}</script>
<script nonce="${nonce}">${raw(read('review/page.js'))}</script>
</body>
</html>`);
}

async function body(request) {
  let text = '';
  for await (const part of request.setEncoding('utf8')) {
    text += part;
    if (text.length > LIMIT) fail('This answer is too long.');
  }
  try { return JSON.parse(text); } catch { fail('This answer cannot be read.'); }
}

function report(before) {
  const { useCases } = loadUseCases();
  const count = (s) => useCases.filter((u) => u.status === s).length;
  const lines = [`Review finished. ${useCases.length} use cases: ${count('confirmed')} confirmed, ${count('unconfirmed')} unconfirmed, ${count('rejected')} rejected`];
  const changed = useCases.flatMap((u) => {
    const old = before.get(u.id);
    const fields = old ? Object.keys(u).filter((k) => k !== 'status' && JSON.stringify(u[k]) !== JSON.stringify(old[k])) : [];
    return fields.length ? [`  ${u.id} (${fields.join(', ')}) ${u.title}\n    Expected: ${u.expected}`] : [];
  });
  if (changed.length) lines.push('The user changed the text of:', ...changed);
  return lines.join('\n');
}

async function serve(show) {
  const { useCases } = loadUseCases();
  if (!useCases.length) fail('There are no use cases to review yet.');
  const before = new Map(useCases.map((u) => [u.id, u]));
  const base = `/${randomBytes(16).toString('hex')}/`;

  await new Promise((done, stop) => {
    let timer;
    const end = (message) => { clearTimeout(timer); console.log(message); server.close(done); server.closeAllConnections(); };
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(() => end(`The page was closed after ${HOURS} hours without an answer. Every answer given before is saved.\n${report(before)}`), HOURS * 3_600_000);
    };

    const server = createServer(async (request, response) => {
      const send = (status, type, text, headers = {}) => response.writeHead(status, {
        'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...headers,
      }).end(text);
      // Other websites can send requests to this computer, but they do not know the key.
      if (request.headers.host !== `127.0.0.1:${server.address().port}` || !request.url.startsWith(base)) return send(404, 'text/plain', 'Not found');
      wait();
      const action = `${request.method} ${request.url.slice(base.length)}`;
      try {
        if (action === 'GET ') {
          const nonce = randomBytes(16).toString('base64');
          return send(200, 'text/html', page(loadUseCases().useCases, nonce), {
            'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
          });
        }
        if (action === 'POST answer') {
          const answers = await body(request);
          const data = loadUseCases();
          if (isObject(answers) && Object.hasOwn(answers, 'undo')) {
            const place = data.useCases.findIndex((u) => u.id === answers.undo);
            if (place < 0 || !before.has(answers.undo)) fail(`There is no use case ${answers.undo}.`);
            data.useCases[place] = before.get(answers.undo);
          } else applyAnswers(data, answers);
          saveUseCases(data);
          return send(200, 'application/json', JSON.stringify(data.useCases));
        }
        if (action === 'POST finish') {
          response.on('finish', () => end(report(before)));
          return send(200, 'application/json', '{}', { Connection: 'close' });
        }
        send(404, 'text/plain', 'Not found');
      } catch (e) {
        if (!(e instanceof UserError)) console.error(e);
        send(e instanceof UserError ? 400 : 500, 'text/plain', e instanceof UserError ? e.message : 'Something went wrong. This answer was not saved.');
      }
    });
    server.on('error', stop);
    server.listen(0, '127.0.0.1', () => {
      const address = `http://127.0.0.1:${server.address().port}${base}`;
      console.log(`Review page: ${address}\nWaiting for the user to press Finish.`);
      wait();
      show(address);
    });
  });
}

await cli({
  open: () => {
    if (process.env.CI || process.env.SSH_CONNECTION) fail('A page cannot be opened here. Show the use cases in the chat instead.');
    return serve(openPage);
  },
  serve: () => serve(() => {}),
}, HELP);
