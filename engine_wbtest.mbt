test "two acknowledgements must address the current group and distinct devices" {
  let e = new_engine()
  assert_eq(e.begin(1, 100, 3), "configure")
  assert_eq(e.begin(2, 100, 1), "reject:group-active")
  assert_eq(e.confirm(0, 0), "reject:stale")
  assert_eq(e.confirm(1, 3), "reject:device")
  assert_eq(e.confirm(1, 1), "waiting")
  assert_eq(e.confirm(1, 1), "waiting")
  assert_eq(e.confirm(1, 0), "ready")
}
