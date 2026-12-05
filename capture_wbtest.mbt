test "reordered repeats and late proofs cannot promote an early read" {
  let e = new_engine()
  ignore(e.begin(4, 4, 1))
  assert_eq(e.sample(4, 2, true, b"A", b"B"), "unverified:2")
  ignore(e.confirm(4, 0))
  assert_eq(e.sample(4, 2, true, b"A", b"B"), "reject:duplicate")
  assert_eq(e.sample(4, 1, false, b"A", b"A"), "unverified:0")
  assert_eq(e.sample(4, 0, true, b"A", b"B"), "verified:2")
  assert_eq(e.finish(4), "summary:4:3:1:2:2:8")
  assert_eq(e.begin(4, 4, 1), "reject:condition")
}
