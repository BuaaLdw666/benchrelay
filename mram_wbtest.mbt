test "unequal lengths and missing words are rejected" {
  assert_eq(bit_errors(b"", b""), -1)
  assert_eq(bit_errors(b"ab", b"a"), -1)
}

test "count individual bit flips" {
  assert_eq(bit_errors(b"abc", b"abc"), 0)
  assert_eq(bit_errors(b"A", b"B"), 2)
}
