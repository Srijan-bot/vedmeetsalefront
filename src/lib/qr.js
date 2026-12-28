/**
 * A small QR code maker (ISO 18004), for the UPI code on bills: text as bytes, error correction M, up to 213 bytes.
 * makeQr(text) gives rows of true (dark) and false, or null when the text is too long.
 */

/** For versions 1 to 10: all codewords, error codewords in each block, number of blocks. */
const VERSIONS = [[26, 10, 1], [44, 16, 1], [70, 26, 1], [100, 18, 2], [134, 24, 2], [172, 16, 4], [196, 18, 4], [242, 22, 4], [292, 22, 5], [346, 26, 5]];
const ALIGNMENT = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

const getBit = (number, index) => ((number >>> index) & 1) === 1;

/** Multiplies in the field GF(256) that the error correction works in. */
function multiply(a, b) {
  let result = 0;
  for (let i = 7; i >= 0; i -= 1) result = (result << 1) ^ ((result >>> 7) * 0x11d) ^ (((b >>> i) & 1) * a);
  return result;
}

function getErrorCodewords(data, count) {
  const divisor = new Array(count).fill(0);
  divisor[count - 1] = 1;
  let root = 1;
  for (let i = 0; i < count; i += 1) {
    for (let j = 0; j < count; j += 1) divisor[j] = multiply(divisor[j], root) ^ (divisor[j + 1] ?? 0);
    root = multiply(root, 2);
  }
  const rest = new Array(count).fill(0);
  for (const byte of data) {
    const factor = byte ^ rest.shift();
    rest.push(0);
    divisor.forEach((value, i) => { rest[i] ^= multiply(value, factor); });
  }
  return rest;
}

/** Text as data codewords: kind, length, bytes, then padding. */
function toCodewords(bytes, version, capacity) {
  const bits = [];
  const push = (value, length) => { for (let i = length - 1; i >= 0; i -= 1) bits.push(getBit(value, i) ? 1 : 0); };
  push(4, 4);
  push(bytes.length, version < 10 ? 8 : 16);
  bytes.forEach((byte) => push(byte, 8));
  push(0, Math.min(4, capacity * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const words = Array.from({ length: bits.length / 8 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  for (let pad = 0xec; words.length < capacity; pad ^= 0xec ^ 0x11) words.push(pad);
  return words;
}

/** Splits the data into blocks, adds error codewords, and mixes the blocks. */
function interleave(words, errorCount, blockCount) {
  const short = Math.floor(words.length / blockCount);
  const longFrom = blockCount - (words.length % blockCount);
  let start = 0;
  const blocks = Array.from({ length: blockCount }, (_, i) => {
    const data = words.slice(start, (start += short + (i >= longFrom ? 1 : 0)));
    return { data, errors: getErrorCodewords(data, errorCount) };
  });
  const result = [];
  for (let i = 0; i <= short; i += 1) blocks.forEach(({ data }) => i < data.length && result.push(data[i]));
  for (let i = 0; i < errorCount; i += 1) blocks.forEach(({ errors }) => result.push(errors[i]));
  return result;
}

/** Long runs, squares of one colour and too much of one colour make a code harder to scan. */
function getPenalty(grid) {
  const size = grid.length;
  let penalty = 0;
  let dark = 0;
  for (let y = 0; y < size; y += 1) {
    for (const at of [(i) => grid[y][i], (i) => grid[i][y]]) {
      let run = 1;
      for (let i = 1; i <= size; i += 1) {
        if (i < size && at(i) === at(i - 1)) run += 1;
        else {
          if (run >= 5) penalty += run - 2;
          run = 1;
        }
      }
    }
    for (let x = 0; x < size; x += 1) {
      if (grid[y][x]) dark += 1;
      if (x && y && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y - 1][x - 1]) penalty += 3;
    }
  }
  return penalty + Math.floor(Math.abs((dark * 20) / (size * size) - 10)) * 10;
}

export function makeQr(text, forcedMask) {
  const bytes = [...new TextEncoder().encode(text)];
  const index = VERSIONS.findIndex(([total, errors, blocks], i) => bytes.length + (i < 9 ? 2 : 3) <= total - errors * blocks);
  if (index < 0) return null;
  const version = index + 1;
  const [total, errorCount, blockCount] = VERSIONS[index];
  const words = interleave(toCodewords(bytes, version, total - errorCount * blockCount), errorCount, blockCount);

  const size = version * 4 + 17;
  const grid = Array.from({ length: size }, () => new Array(size).fill(false));
  const isFixed = Array.from({ length: size }, () => new Array(size).fill(false));
  const fix = (x, y, dark) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    grid[y][x] = dark;
    isFixed[y][x] = true;
  };
  /** A square of rings around a centre: the big corners, and the small helpers. */
  const drawRings = (cx, cy, radius, isLight) => {
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) fix(cx + dx, cy + dy, !isLight(Math.max(Math.abs(dx), Math.abs(dy))));
    }
  };

  for (let i = 0; i < size; i += 1) {
    fix(6, i, i % 2 === 0);
    fix(i, 6, i % 2 === 0);
  }
  for (const [x, y] of [[3, 3], [size - 4, 3], [3, size - 4]]) drawRings(x, y, 4, (ring) => ring === 2 || ring === 4);
  const places = ALIGNMENT[index];
  const last = places.length - 1;
  places.forEach((x, i) => places.forEach((y, j) => {
    const isCorner = (i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0);
    if (!isCorner) drawRings(x, y, 2, (ring) => ring === 1);
  }));
  if (version >= 7) {
    let rest = version;
    for (let i = 0; i < 12; i += 1) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25);
    const bits = (version << 12) | rest;
    for (let i = 0; i < 18; i += 1) {
      fix(size - 11 + (i % 3), Math.floor(i / 3), getBit(bits, i));
      fix(Math.floor(i / 3), size - 11 + (i % 3), getBit(bits, i));
    }
  }

  /** Error correction M is 00, so only the mask is in these bits. */
  const drawFormat = (mask) => {
    let rest = mask;
    for (let i = 0; i < 10; i += 1) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
    const bits = ((mask << 10) | rest) ^ 0x5412;
    for (let i = 0; i <= 5; i += 1) fix(8, i, getBit(bits, i));
    fix(8, 7, getBit(bits, 6));
    fix(8, 8, getBit(bits, 7));
    fix(7, 8, getBit(bits, 8));
    for (let i = 9; i < 15; i += 1) fix(14 - i, 8, getBit(bits, i));
    for (let i = 0; i < 8; i += 1) fix(size - 1 - i, 8, getBit(bits, i));
    for (let i = 8; i < 15; i += 1) fix(8, size - 15 + i, getBit(bits, i));
    fix(8, size - 8, true);
  };
  drawFormat(0); // keeps these places free for now

  let next = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      for (const x of [right, right - 1]) {
        const y = ((right + 1) & 2) === 0 ? size - 1 - step : step;
        if (isFixed[y][x] || next >= words.length * 8) continue;
        grid[y][x] = getBit(words[next >>> 3], 7 - (next & 7));
        next += 1;
      }
    }
  }

  const withMask = (mask) => {
    drawFormat(mask);
    return grid.map((row, y) => row.map((dark, x) => dark !== (!isFixed[y][x] && MASKS[mask](x, y))));
  };
  if (forcedMask !== undefined) return withMask(forcedMask);
  return MASKS.map((_, mask) => withMask(mask)).sort((a, b) => getPenalty(a) - getPenalty(b))[0];
}

/** The link that UPI apps read from a QR code. Null without an address to pay to. */
export function getUpiLink({ upiId, name, amount, note }) {
  if (!upiId || !(amount > 0)) return null;
  const parts = { pa: upiId, pn: name.slice(0, 40), am: amount.toFixed(2), cu: 'INR', tn: note };
  // The @ stays as it is: some apps do not read it as %40.
  return `upi://pay?${Object.entries(parts).map(([key, value]) => `${key}=${encodeURIComponent(value).replace('%40', '@')}`).join('&')}`;
}
