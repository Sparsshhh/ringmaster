// Serves the built UI from a private don:// scheme instead of file://.
// Module scripts, fonts and canvas pixel reads all behave like a normal web
// origin, and requests can never escape the renderer folder.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { net, protocol } from 'electron';

export function registerScheme() {
  protocol.registerSchemesAsPrivileged([
    { scheme: 'don', privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true } },
  ]);
}

export function handleScheme() {
  const root = path.join(__dirname, '..', '..', 'renderer');
  protocol.handle('don', (req) => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(root, decodeURIComponent(pathname)));
    if (!file.startsWith(root + path.sep)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
}
