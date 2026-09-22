import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import console from 'node:console';
const assets = readdirSync('dist/client/assets').filter((f) =>
  f.endsWith('.js'),
);
console.log(
  JSON.stringify(
    {
      javascript: assets.map((file) => {
        const data = readFileSync('dist/client/assets/' + file);
        return {
          file,
          rawBytes: data.length,
          gzipBytes: gzipSync(data).length,
        };
      }),
      lockfileEntries: Object.keys(
        JSON.parse(readFileSync('package-lock.json', 'utf8')).packages,
      ).length,
    },
    null,
    2,
  ),
);
