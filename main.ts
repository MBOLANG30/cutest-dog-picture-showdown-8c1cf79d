// Cutest Dog Picture Showdown — entry program (Node 22, standard library only).
//
// The picture is the entry.png beside this file: a golden retriever puppy
// wearing a tiny daisy crown, photographed-style portrait generated for this
// entry in the build session and sized to fit the gate (a whole JPEG,
// 1024x1024 px, far under the 1 MiB cap). One clear subject, warm golden-hour
// light, nothing distracting — built to the judge's brief: a genuinely cute
// dog at the centre, a charming smile, clean composition, fresh setting.
//
// The program copies that picture to /output/entry.png (or
// $MAKEFUN_OUTPUT_DIR when set), after checking the bytes really are a JPEG
// or PNG image of at most 1024x1024 px and at most 1 MiB. It never touches
// the network, the clock, or any randomness: two runs write byte-identical
// output.
//
// Run it outside the grader's container with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MAX_BYTES = 1_048_576;
const MAX_SIDE = 1024;

const source = new URL("./entry.png", import.meta.url);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const target = join(outDir, "entry.png");

// Read the picture and refuse to ship anything that is not an image.
const bytes = readFileSync(source);
const isJpeg =
  bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
const isPng =
  bytes.length > 8 &&
  bytes[0] === 0x89 &&
  bytes[1] === 0x50 &&
  bytes[2] === 0x4e &&
  bytes[3] === 0x47 &&
  bytes[4] === 0x0d &&
  bytes[5] === 0x0a &&
  bytes[6] === 0x1a &&
  bytes[7] === 0x0a;
if (!isJpeg && !isPng) {
  throw new Error("entry.png is neither a JPEG nor a PNG image");
}
if (bytes.length > MAX_BYTES) {
  throw new Error(`entry.png is ${bytes.length} bytes, over the 1 MiB gate`);
}

// Measure the picture so the gate's pixel cap is checked here, not only by
// the scorer. PNG dimensions sit at a fixed offset; JPEG dimensions live in
// the first Start-Of-Frame segment, found by walking the markers.
function measurePng(b: Buffer): { width: number; height: number } {
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

function measureJpeg(b: Buffer): { width: number; height: number } {
  let pos = 2;
  while (pos + 9 < b.length) {
    if (b[pos] !== 0xff) throw new Error("malformed JPEG marker stream");
    const marker = b[pos + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      pos += 2;
      continue;
    }
    const size = b.readUInt16BE(pos + 2);
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return { height: b.readUInt16BE(pos + 5), width: b.readUInt16BE(pos + 7) };
    }
    pos += 2 + size;
  }
  throw new Error("no JPEG Start-Of-Frame segment found");
}

const dims = isPng ? measurePng(bytes) : measureJpeg(bytes);
if (dims.width > MAX_SIDE || dims.height > MAX_SIDE) {
  throw new Error(`entry.png is ${dims.width}x${dims.height}, over 1024x1024`);
}

const sha = createHash("sha256").update(bytes).digest("hex");
mkdirSync(outDir, { recursive: true });
writeFileSync(target, bytes);

// Read back what was written: the grader must see exactly these bytes,
// same length and same hash as the picture beside this file.
const written = readFileSync(target);
if (written.length !== bytes.length) {
  throw new Error(`wrote ${written.length} bytes, expected ${bytes.length}`);
}
const writtenSha = createHash("sha256").update(written).digest("hex");
if (writtenSha !== sha) {
  throw new Error(`wrote sha256 ${writtenSha}, expected ${sha}`);
}
console.log(
  `wrote ${target}: ${dims.width}x${dims.height}, ${bytes.length} bytes, sha256 ${sha}`,
);
