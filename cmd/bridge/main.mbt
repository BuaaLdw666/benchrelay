///|
extern "js" fn expose(callback : (Int32, Int32, Int32, Int32, Int32, Int32, Int32, Int32, Bytes, Bytes) -> String) -> Unit =
  #| (callback) => { module.exports = callback; }

///|
fn main {
  let engine = @bench.new_engine()
  let proof = @bench.new_evidence()
  let holds = Array::make(16, 0)
  expose(fn(op, id, a, b, c, d, f, g, expected, observed) {
    match op {
      0 => {
        let status = engine.begin(id, a, b)
        if status == "configure" { proof.reset(id) }
        status
      }
      1 => {
        let status = proof.reading(engine, id, a, b, c, d, f, g)
        if a >= 0 && a < 16 && (status == "settling" || status == "ready" || status == "waiting") {
          holds[a] = g
        }
        status
      }
      2 => engine.sample(id, a, proof.covers(engine, b, c, holds), expected, observed)
      3 => engine.finish(id)
      _ => "reject:opcode"
    }
  })
}
