test "settling, a late sample and revocation of device readiness" {
  let e = new_engine()
  let p = new_evidence()
  let holds = Array::make(16, 10)
  ignore(e.begin(1, 1, 1))
  p.reset(1)
  assert_eq(p.reading(e, 1, 0, 5, 900, 898, 3, 10), "settling")
  assert_eq(p.reading(e, 1, 0, 15, 900, 900, 3, 10), "ready")
  assert_eq(p.covers(e, -1, 20, holds), false)
  assert_eq(p.covers(e, 14, 20, holds), false)
  assert_eq(p.covers(e, 15, 20, holds), true)
  assert_eq(p.reading(e, 1, 0, 21, 900, 850, 3, 10), "out-of-range")
  assert_eq(p.covers(e, 21, 23, holds), false)
}

test "a stale reading cannot qualify an arbitrarily late capture" {
  let e = new_engine()
  let p = new_evidence()
  let holds = Array::make(16, 10)
  ignore(e.begin(1, 1, 1))
  p.reset(1)
  ignore(p.reading(e, 1, 0, 0, 900, 900, 1, 10))
  ignore(p.reading(e, 1, 0, 10, 900, 900, 1, 10))
  assert_eq(p.covers(e, 2000, 2010, holds), false)
  assert_eq(p.reading(e, 1, 0, 2010, 900, 900, 1, 10), "settling")
}
