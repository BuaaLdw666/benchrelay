export function integer(value, minimum, maximum, name) {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new Error('invalid ' + name);
  }
  return value;
}
export function bytes(hex) {
  if (typeof hex !== 'string' || hex.length === 0 || hex.length > 2097152 ||
      hex.length % 2 || /[^a-f0-9]/i.test(hex)) throw new Error('invalid hex payload');
  const result = new Uint8Array(hex.length / 2);
  for (let i = 0; i < result.length; i++) result[i] = parseInt(hex.slice(2*i, 2*i+2), 16);
  return result;
}
export function loadPlan(raw) {
  const profiles = new Map();
  for (const p of raw.profiles) {
    if (typeof p.name !== 'string' || !p.name || profiles.has(p.name)) throw new Error('invalid profile');
    const repeats = integer(p.repeats, 1, 100000, 'repeats');
    const expected = bytes(p.expected);
    const devices = p.devices.map((d, slot) => {
      integer(slot, 0, 15, 'slot');
      if (typeof d.name !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(d.name)) throw new Error('invalid device');
      const lo = integer(d.min, -1000000000, 1000000000, 'minimum');
      const hi = integer(d.max, lo, 1000000000, 'maximum');
      return {name:d.name, target:integer(d.target, lo, hi, 'target'),
        tolerance:integer(d.tolerance, 0, hi-lo, 'tolerance'),
        settle:integer(d.settle_ms, 0, 86400000, 'settle_ms')};
    });
    if (!devices.length || new Set(devices.map(d => d.name)).size !== devices.length) throw new Error('invalid devices');
    profiles.set(p.name, {repeats, expected, devices});
  }
  if (!profiles.size) throw new Error('empty plan');
  return profiles;
}
