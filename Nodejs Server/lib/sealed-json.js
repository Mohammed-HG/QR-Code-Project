const {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} = require("node:crypto");
function sealedJson(secret) {
  const key = Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(secret, "hex"),
      Buffer.from("mhg-qr-library"),
      Buffer.from("saved-code-v1"),
      32,
    ),
  );
  return {
    seal(value, id) {
      const nonce = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, nonce);
      cipher.setAAD(Buffer.from(id));
      const encrypted = Buffer.concat([
        cipher.update(JSON.stringify(value), "utf8"),
        cipher.final(),
      ]);
      return [
        "v1",
        nonce.toString("base64"),
        cipher.getAuthTag().toString("base64"),
        encrypted.toString("base64"),
      ].join(".");
    },
    open(value, id) {
      const [version, nonce, tag, encrypted] = value.split(".");
      if (version !== "v1" || !nonce || !tag || !encrypted)
        throw new Error("Invalid saved code.");
      const cipher = createDecipheriv(
        "aes-256-gcm",
        key,
        Buffer.from(nonce, "base64"),
      );
      cipher.setAAD(Buffer.from(id));
      cipher.setAuthTag(Buffer.from(tag, "base64"));
      return JSON.parse(
        Buffer.concat([
          cipher.update(Buffer.from(encrypted, "base64")),
          cipher.final(),
        ]).toString("utf8"),
      );
    },
  };
}
module.exports = { sealedJson };
