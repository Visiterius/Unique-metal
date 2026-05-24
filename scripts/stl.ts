/**
 * Tiny binary-STL generator.
 *
 * We generate a sample mesh programmatically so the demo always has a real .stl
 * for the three.js viewer to show — no need to find a public-domain file.
 * The shape is a low-poly "molar-ish" blob: a UV sphere, flattened a little and
 * given four rounded cusps on top, which reads as a tooth when rotated.
 *
 * Binary STL layout:
 *   80-byte header (ignored) | uint32 triangle count | per triangle:
 *   3x float32 normal, 3x (3x float32 vertex), uint16 attribute byte count
 */

type Vec3 = [number, number, number];

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Build the molar-ish vertex for given spherical angles. */
function toothVertex(theta: number, phi: number): Vec3 {
  // Base sphere
  let x = Math.sin(theta) * Math.cos(phi);
  let y = Math.cos(theta);
  let z = Math.sin(theta) * Math.sin(phi);

  // Flatten vertically so it's wider than tall (like a molar crown).
  y *= 0.7;

  // Add four cusps on the occlusal (top) surface: bump the radius near the top
  // following a 4-fold pattern around the vertical axis.
  const topness = Math.max(0, y); // 0 at equator, ~0.7 at top
  const cusp = 0.18 * topness * Math.cos(4 * phi);
  const r = 1 + cusp;
  x *= r;
  z *= r;

  // Scale to a few millimetres (purely cosmetic for the viewer).
  return [x * 6, y * 6, z * 6];
}

/** Returns a Buffer containing a binary STL of the sample molar mesh. */
export function generateMolarStl(latBands = 18, longBands = 24): Buffer {
  const triangles: { normal: Vec3; verts: [Vec3, Vec3, Vec3] }[] = [];

  for (let lat = 0; lat < latBands; lat++) {
    const theta1 = (lat / latBands) * Math.PI;
    const theta2 = ((lat + 1) / latBands) * Math.PI;
    for (let lon = 0; lon < longBands; lon++) {
      const phi1 = (lon / longBands) * 2 * Math.PI;
      const phi2 = ((lon + 1) / longBands) * 2 * Math.PI;

      const a = toothVertex(theta1, phi1);
      const b = toothVertex(theta2, phi1);
      const c = toothVertex(theta2, phi2);
      const d = toothVertex(theta1, phi2);

      // Two triangles per quad (skip degenerate ones at the poles).
      pushTri(triangles, a, b, c);
      pushTri(triangles, a, c, d);
    }
  }

  const count = triangles.length;
  const buffer = Buffer.alloc(84 + count * 50);
  buffer.write("LabFlow sample molar STL", 0, "ascii"); // header (80 bytes)
  buffer.writeUInt32LE(count, 80);

  let offset = 84;
  for (const tri of triangles) {
    buffer.writeFloatLE(tri.normal[0], offset);
    buffer.writeFloatLE(tri.normal[1], offset + 4);
    buffer.writeFloatLE(tri.normal[2], offset + 8);
    offset += 12;
    for (const v of tri.verts) {
      buffer.writeFloatLE(v[0], offset);
      buffer.writeFloatLE(v[1], offset + 4);
      buffer.writeFloatLE(v[2], offset + 8);
      offset += 12;
    }
    buffer.writeUInt16LE(0, offset); // attribute byte count
    offset += 2;
  }

  return buffer;
}

function pushTri(
  out: { normal: Vec3; verts: [Vec3, Vec3, Vec3] }[],
  a: Vec3,
  b: Vec3,
  c: Vec3,
) {
  // Drop zero-area triangles (happens at the sphere poles).
  const n = cross(sub(b, a), sub(c, a));
  if (Math.hypot(n[0], n[1], n[2]) < 1e-6) return;
  out.push({ normal: normalize(n), verts: [a, b, c] });
}
