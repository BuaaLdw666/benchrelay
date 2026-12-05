///|
/// Inputs use the adapter's declared integer unit, e.g. mV or milli-degrees.
/// Timestamps are elapsed ms on a shared run clock (at most 24 days).
pub struct Evidence {
  mut group_id : Int32
  since : Array[Int32]
  last_read : Array[Int32]
}

///|
pub fn new_evidence() -> Evidence {
  { group_id: -1, since: Array::make(16, -1), last_read: Array::make(16, -1) }
}

///|
pub fn Evidence::reset(self : Evidence, id : Int32) -> Unit {
  self.group_id = id
  for slot in 0..<16 {
    self.since[slot] = -1
    self.last_read[slot] = -1
  }
}

///|
pub fn Evidence::reading(self : Evidence, engine : Engine, id : Int32, slot : Int32, now : Int32, target : Int32, measured : Int32, tolerance : Int32, settle : Int32) -> String {
  if !engine.active || id != self.group_id || engine.group_id != id { return "reject:stale" }
  if slot < 0 || slot > 15 || (engine.required & (1 << slot)) == 0 { return "reject:device" }
  if now < 0 || now > 2000000000 || tolerance < 0 || settle < 0 || settle > 86400000 {
    return "reject:range"
  }
  let prior = self.last_read[slot]
  if prior > now { return "reject:past-readback" }
  if prior >= 0 && now - prior > 1500 {
    self.since[slot] = -1
    engine.ready = engine.ready & (65535 ^ (1 << slot))
  }
  self.last_read[slot] = now
  let delta = measured.to_int64() - target.to_int64()
  if delta > tolerance.to_int64() || delta < -tolerance.to_int64() {
    self.since[slot] = -1
    engine.ready = engine.ready & (65535 ^ (1 << slot))
    return "out-of-range"
  }
  if self.since[slot] < 0 { self.since[slot] = now }
  if now - self.since[slot] < settle { return "settling" }
  engine.confirm(id, slot)
}

///|
/// The adapter supplies a conservative lower bound for acquisition start in the
/// shared clock. -1 means unknown. Readback observations assume device stability
/// between polls; this does not certify an unobserved analogue transient.
pub fn Evidence::covers(self : Evidence, engine : Engine, started : Int32, now : Int32, holds : Array[Int32]) -> Bool {
  if started < 0 || started > now || holds.length() != 16 ||
     self.group_id != engine.group_id || engine.required != engine.ready { return false }
  for slot in 0..<16 {
    if (engine.required & (1 << slot)) != 0 {
      if self.last_read[slot] < 0 || now - self.last_read[slot] > 1500 { return false }
      if self.since[slot] < 0 || started - self.since[slot] < holds[slot] { return false }
    }
  }
  true
}
