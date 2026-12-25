import { spawn } from 'node:child_process';

/** Opens a local page in the user's normal browser. */
export function openPage(file) {
  const [command, ...args] = {
    win32: ['rundll32', 'url.dll,FileProtocolHandler', file],
    darwin: ['open', file],
  }[process.platform] ?? ['xdg-open', file];
  const child = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true });
  child.on('error', () => console.log('It could not be opened by itself. Open the file in your browser.'));
  child.unref();
}
