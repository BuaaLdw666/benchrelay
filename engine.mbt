///|
pub struct Engine {
  mut group_id : Int
  mut active : Bool
  mut planned : Int
  mut required : Int
  mut ready : Int
  mut completed : Int
  mut uncertain : Int
  mut errors : Int64
  mut bits : Int64
  mut seen : Array[Bool]
}

///|
pub fn new_engine() -> Engine {
  { group_id: -1, active: false, planned: 0, required: 0, ready: 0,
    completed: 0, uncertain: 0, errors: 0L, bits: 0L, seen: [] }
}

///|
/// One live group at a time. The caller must archive the previous group first.
pub fn Engine::begin(self : Engine, id : Int, repeats : Int, devices : Int) -> String {
  if self.active { return "reject:group-active" }
  if id <= self.group_id || repeats < 1 || repeats > 100000 || devices < 1 || devices > 65535 {
    return "reject:condition"
  }
  self.group_id = id
  self.active = true
  self.planned = repeats
  self.required = devices
  self.ready = 0
  self.completed = 0
  self.uncertain = 0
  self.errors = 0L
  self.bits = 0L
  self.seen = Array::make(repeats, false)
  "configure"
}

///|
/// A device is ready only after its adapter has obtained acceptable readback.
pub fn Engine::confirm(self : Engine, id : Int, slot : Int) -> String {
  if !self.active || self.group_id != id { return "reject:stale" }
  if slot < 0 || slot > 15 { return "reject:device" }
  let bit = 1 << slot
  if (self.required & bit) == 0 { return "reject:device" }
  self.ready = self.ready | bit
  if self.ready == self.required { "ready" } else { "waiting" }
}
