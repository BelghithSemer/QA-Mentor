// Loaded into the app and the tests before anything else. Blocks every connection that leaves this computer,
// so a test can never charge a card, send an email or change real data by accident.
import net from 'node:net';

const LOCAL = /^(localhost|.*\.localhost|127(\.\d+){3}|0\.0\.0\.0|::1|::ffff:127(\.\d+){3})$/i;
const connect = net.Socket.prototype.connect;

net.Socket.prototype.connect = function (...args) {
  // Node calls this with (options), (port, host), (path) or an already normalised [options, callback].
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = first !== null && typeof first === 'object'
    ? (first.path ? null : first.host)
    : (typeof args[1] === 'string' ? args[1] : null);
  if (host && !LOCAL.test(host)) {
    const error = new Error(`qa-mentor blocked a connection to ${host}. Tests may only use this computer, so mock this service.`);
    error.code = 'QA_MENTOR_BLOCKED';
    process.stderr.write(`[qa-mentor] blocked ${host}\n`);
    process.nextTick(() => this.destroy(error));
    return this;
  }
  return connect.apply(this, args);
};
