const { createHash } = require("node:crypto");
class DatabaseRateStore {
  constructor(repository, namespace, now) {
    this.repository = repository;
    this.namespace = namespace;
    this.now = now;
    this.localKeys = false;
  }
  init(options) {
    this.windowMs = options.windowMs;
  }
  key(value) {
    return createHash("sha256")
      .update(this.namespace + ":" + value)
      .digest("hex");
  }
  increment(key) {
    return this.repository.incrementRate(
      this.key(key),
      this.windowMs,
      this.now(),
    );
  }
  decrement(key) {
    return this.repository.decrementRate(this.key(key));
  }
  resetKey(key) {
    return this.repository.resetRate(this.key(key));
  }
}
module.exports = { DatabaseRateStore };
