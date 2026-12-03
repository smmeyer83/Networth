import { readFile, writeFile } from 'node:fs/promises';
import { encryptString, decryptString } from '../src/lib/vault.ts';
import { parseSnapshot } from '../src/lib/schema.ts';

const MAX_BYTES = 2_000_000;

function usage() {
  console.error(
    'Usage: NET_WORTH_PASSPHRASE=\'...\' node scripts/encrypt.mjs <input.json> [output.json]',
  );
  console.error('The passphrase is read only from NET_WORTH_PASSPHRASE, never from arguments.');
}

const passphrase = process.env.NET_WORTH_PASSPHRASE;
const [input, output = 'data.enc.json', extra] = process.argv.slice(2);

if (!passphrase) {
  console.error('Refusing to encrypt: set NET_WORTH_PASSPHRASE in the environment.');
  usage();
  process.exit(1);
}
if (!input || extra || input.startsWith('-')) {
  usage();
  process.exit(1);
}

let parsed;
try {
  const text = await readFile(input, 'utf8');
  if (Buffer.byteLength(text) > MAX_BYTES) {
    console.error('Refusing to encrypt a file larger than 2 MB.');
    process.exit(1);
  }
  parsed = JSON.parse(text);
} catch (error) {
  console.error(`Could not read JSON from ${input}: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}

try {
  parseSnapshot(parsed);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const plaintext = JSON.stringify(parsed);
const envelope = await encryptString(plaintext, passphrase);
const roundTrip = await decryptString(envelope, passphrase);
if (roundTrip !== plaintext) {
  console.error('Round-trip check failed. Nothing was written.');
  process.exit(1);
}

await writeFile(output, `${JSON.stringify(envelope, null, 2)}\n`);
console.log(`Wrote ${output}`);
console.log(`kdf: ${envelope.kdf}`);
console.log(`iterations: ${envelope.iterations}`);
