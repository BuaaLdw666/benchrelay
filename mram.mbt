///|
/// Count differing bits. An absent or truncated readback is never a match.
pub fn bit_errors(expected : Bytes, observed : Bytes) -> Int32 {
  if expected.length() == 0 || expected.length() != observed.length() {
    return -1
  }
  let mut errors = 0
  for i in 0..<expected.length() {
    let mut difference = expected[i].to_int() ^ observed[i].to_int()
    while difference != 0 {
      difference = difference & (difference - 1)
      errors += 1
    }
  }
  errors
}
