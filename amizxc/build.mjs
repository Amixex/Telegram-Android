import * as esbuild from 'esbuild';
import { polyfillNode } from 'esbuild-plugin-polyfill-node';
import fs from 'fs';

const { API_ID = '', API_HASH = '' } = process.env;
if (!/^\d+$/.test(API_ID) || !/^[0-9a-f]{32}$/.test(API_HASH)) throw new Error('Check API_ID and API_HASH');

await esbuild.build({
  entryPoints: ['tg.js'], bundle: true, minify: true, format: 'iife', outfile: 'www/tg.js',
  define: { __API_ID__: API_ID, __API_HASH__: JSON.stringify(API_HASH), global: 'globalThis' },
  alias: { crypto: './node_modules/telegram/crypto/crypto.js' },
  plugins: [polyfillNode({ polyfills: { fs: 'empty', net: 'empty', crypto: false } })],
});
const html = fs.readFileSync('index.html', 'utf8');
const at = html.lastIndexOf('</body>');
fs.writeFileSync('www/index.html', html.slice(0, at) + '<script src="tg.js"></script>\n' + html.slice(at));
