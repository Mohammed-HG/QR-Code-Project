const { createHash } = require("node:crypto");
const { HttpError } = require("./lib/errors");
function securityRepository(pool, transaction) {
  async function counter(connection, id, windowMs, now) {
    await connection.execute(
      "INSERT INTO security_counters (id,hits,expires_at) VALUES (?,1,?) ON DUPLICATE KEY UPDATE hits=IF(expires_at<=?,1,hits+1),expires_at=IF(expires_at<=?, ?,expires_at)",
      [id, now + windowMs, now, now, now + windowMs],
    );
    const [rows] = await connection.execute(
      "SELECT hits,expires_at FROM security_counters WHERE id=?",
      [id],
    );
    return {
      totalHits: Number(rows[0].hits),
      resetTime: new Date(Number(rows[0].expires_at)),
    };
  }
  return {
    async checkProof(email, proofHash, now) {
      const [rows] = await pool.execute(
        "SELECT challenge_id FROM email_challenges WHERE email=? AND proof_hash=? AND proof_expires_at>?",
        [email, proofHash, now],
      );
      if (!rows.length) throw new HttpError(400, "Email verification is required or has expired.");
    },
    async incrementRate(id, windowMs, now) {
      return transaction((connection) =>
        counter(connection, id, windowMs, now),
      );
    },
    async decrementRate(id) {
      await pool.execute(
        "UPDATE security_counters SET hits=CASE WHEN hits>0 THEN hits-1 ELSE 0 END WHERE id=?",
        [id],
      );
    },
    async resetRate(id) {
      await pool.execute("DELETE FROM security_counters WHERE id=?", [id]);
    },
    async reserveEmail(email, now, purpose = 'verification') {
      return transaction(async (connection) => {
        const day = new Date(now).toISOString().slice(0, 10);
        const scope = purpose === 'admin' ? 'admin' : 'verification';
        for (const [label, limit] of [
          ['global:' + scope, scope === 'admin' ? 20 : 220],
          ['recipient:' + scope + ':' + email, 10],
        ]) {
          const id = createHash("sha256")
            .update("mail:" + day + ":" + label)
            .digest("hex");
          const value = await counter(connection, id, 86400000, now);
          if (value.totalHits > limit)
            throw new HttpError(
              429,
              "Email sending limit reached. Please try again tomorrow.",
            );
        }
      });
    },
    async createAdminChallenge(challenge) {
      return transaction(async (connection) => {
        await connection.execute(
          "SELECT UserId FROM users WHERE UserId=? FOR UPDATE",
          [challenge.userId],
        );
        await connection.execute(
          "DELETE FROM admin_login_challenges WHERE user_id=?",
          [challenge.userId],
        );
        await connection.execute(
          "INSERT INTO admin_login_challenges (id,user_id,password_hash,digest,expires_at) VALUES (?,?,?,?,?)",
          [
            challenge.id,
            challenge.userId,
            challenge.passwordHash,
            challenge.digest,
            challenge.expiresAt,
          ],
        );
      });
    },
    async consumeAdminChallenge(id, digest, now) {
      const userId = await transaction(async (connection) => {
        const [rows] = await connection.execute(
          "SELECT * FROM admin_login_challenges WHERE id=? FOR UPDATE",
          [id],
        );
        const row = rows[0];
        if (!row || Number(row.expires_at) <= now || row.attempts >= 5)
          return null;
        await connection.execute(
          "UPDATE admin_login_challenges SET attempts=attempts+1 WHERE id=?",
          [id],
        );
        const { equalHash } = require("./repository");
        if (!equalHash(row.digest, digest)) return null;
        const [users] = await connection.execute(
          "SELECT UserId FROM users WHERE UserId=? AND password=? AND role='admin' AND status='active'",
          [row.user_id, row.password_hash],
        );
        await connection.execute(
          "DELETE FROM admin_login_challenges WHERE id=?",
          [id],
        );
        return users.length
          ? { id: row.user_id, password: row.password_hash }
          : null;
      });
      if (!userId)
        throw new HttpError(400, "Invalid or expired verification code.");
      return userId;
    },
  };
}
module.exports = { securityRepository };
