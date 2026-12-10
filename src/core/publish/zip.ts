// US-006 AC-6: the release zip. Stored entries (PDFs are compressed
// already), at the root, in name order, with the fixed date 1980-01-01 00:00
// (rule 7: same input, same bytes). Names are UTF-8 (flag bit 11) and the
// entries are marked as made on Unix (version made by 0x0314): marked as DOS,
// macOS's `unzip` shows `Küste` as `K++ste` (G2, SCAR-024). Read by `unzip`
// (SCAR-040). No Zip64: refused above 4 GB or 65,535 files.

export interface ZipFile {
  name: string;
  bytes: Uint8Array;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** CRC-32 (IEEE), as zip uses it. */
export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const MADE_BY_UNIX = 0x0314; // host 3 (Unix), zip 2.0
const NEEDED = 20; // zip 2.0
const UTF8 = 0x0800;
const DOS_TIME = 0; // 00:00:00
const DOS_DATE = (0 << 9) | (1 << 5) | 1; // 1980-01-01
const FILE_MODE = 0o100644; // a regular file, rw-r--r--
const LIMIT = 0xffffffff;

/** US-006 | AC-6: the zip of `files`, sorted by name (code units, as the run sorts). */
export function makeZip(files: readonly ZipFile[]): Uint8Array {
  const sorted = [...files].sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  if (sorted.length > 0xffff) throw new Error('zip: more than 65,535 files');
  const enc = new TextEncoder();
  const entries = sorted.map((f) => ({
    name: enc.encode(f.name),
    bytes: f.bytes,
    crc: crc32(f.bytes),
  }));

  const localSize = entries.reduce(
    (s, e) => s + 30 + e.name.length + e.bytes.length,
    0,
  );
  const centralSize = entries.reduce((s, e) => s + 46 + e.name.length, 0);
  if (localSize + centralSize + 22 > LIMIT)
    throw new Error('zip: larger than 4 GB');

  const out = new Uint8Array(localSize + centralSize + 22);
  const view = new DataView(out.buffer);
  let at = 0;
  const u16 = (v: number) => {
    view.setUint16(at, v, true);
    at += 2;
  };
  const u32 = (v: number) => {
    view.setUint32(at, v >>> 0, true);
    at += 4;
  };
  const bytes = (b: Uint8Array) => {
    out.set(b, at);
    at += b.length;
  };

  const offsets: number[] = [];
  for (const e of entries) {
    offsets.push(at);
    u32(0x04034b50);
    u16(NEEDED);
    u16(UTF8);
    u16(0); // stored
    u16(DOS_TIME);
    u16(DOS_DATE);
    u32(e.crc);
    u32(e.bytes.length);
    u32(e.bytes.length);
    u16(e.name.length);
    u16(0);
    bytes(e.name);
    bytes(e.bytes);
  }
  const central = at;
  entries.forEach((e, i) => {
    u32(0x02014b50);
    u16(MADE_BY_UNIX);
    u16(NEEDED);
    u16(UTF8);
    u16(0);
    u16(DOS_TIME);
    u16(DOS_DATE);
    u32(e.crc);
    u32(e.bytes.length);
    u32(e.bytes.length);
    u16(e.name.length);
    u16(0); // extra
    u16(0); // comment
    u16(0); // disk
    u16(0); // internal attributes
    u32(FILE_MODE * 0x10000); // external attributes: the Unix mode in the high half
    u32(offsets[i]!);
    bytes(e.name);
  });
  const centralEnd = at;
  u32(0x06054b50);
  u16(0);
  u16(0);
  u16(entries.length);
  u16(entries.length);
  u32(centralEnd - central);
  u32(central);
  u16(0);
  return out;
}
