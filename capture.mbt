///|
pub fn Engine::sample(self : Engine, id : Int32, repeat : Int32, timing_proven : Bool, expected : Bytes, observed : Bytes) -> String {
  if !self.active || self.group_id != id { return "reject:stale" }
  if repeat < 0 || repeat >= self.planned { return "reject:repeat" }
  if self.seen[repeat] { return "reject:duplicate" }
  if expected.length() > 1048576 { return "reject:payload" }
  let errors = bit_errors(expected, observed)
  if errors < 0 { return "reject:payload" }
  self.seen[repeat] = true
  self.completed += 1
  if !timing_proven || self.ready != self.required {
    self.uncertain += 1
    return "unverified:\{errors}"
  }
  self.errors += errors.to_int64()
  self.bits += expected.length().to_int64() * 8L
  "verified:\{errors}"
}

///|
/// Result columns: group, observed repeats, missing, timing-unverified, eligible errors, eligible bits.
pub fn Engine::finish(self : Engine, id : Int32) -> String {
  if !self.active || self.group_id != id { return "reject:stale" }
  self.active = false
  let missing = self.planned - self.completed
  "summary:\{id}:\{self.completed}:\{missing}:\{self.uncertain}:\{self.errors}:\{self.bits}"
}
