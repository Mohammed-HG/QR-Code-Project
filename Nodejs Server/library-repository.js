const { HttpError } = require("./lib/errors");
function libraryRepository(pool, transaction) {
  async function activeOwner(connection, userId) {
    const [rows] = await connection.execute(
      "SELECT UserId FROM users WHERE UserId = ? AND status = ? FOR UPDATE",
      [userId, "active"],
    );
    if (!rows.length) throw new HttpError(401, "Please sign in.");
  }
  return {
    async listCodes(userId) {
      const [rows] = await pool.execute(
        "SELECT id,title,kind,dynamic,enabled,revision,created_at AS createdAt,updated_at AS updatedAt FROM saved_codes WHERE user_id = ? ORDER BY created_at DESC,id LIMIT 50",
        [userId],
      );
      return rows;
    },
    async getCode(userId, id) {
      const [rows] = await pool.execute(
        "SELECT * FROM saved_codes WHERE id = ? AND user_id = ?",
        [id, userId],
      );
      if (!rows.length) throw new HttpError(404, "Saved code not found.");
      return rows[0];
    },
    async createCode(userId, code) {
      return transaction(async (connection) => {
        await connection.execute('SELECT id FROM site_settings WHERE id=1 FOR UPDATE');
        await activeOwner(connection, userId);
        const [capacity] = await connection.execute('SELECT COUNT(*) AS total FROM saved_codes');
        if (Number(capacity[0].total) >= 600) throw new HttpError(409, 'The free library is full. Please try again after unused codes are removed.');
        const [rows] = await connection.execute(
          "SELECT COUNT(*) AS total FROM saved_codes WHERE user_id = ?",
          [userId],
        );
        if (Number(rows[0].total) >= 50)
          throw new HttpError(409, "You can save up to 50 codes.");
        await connection.execute(
          "INSERT INTO saved_codes (id,user_id,title,kind,dynamic,payload) VALUES (?,?,?,?,?,?)",
          [code.id, userId, code.title, code.kind, code.dynamic, code.payload],
        );
      });
    },
    async updateCode(userId, id, code) {
      return transaction(async (connection) => {
        await activeOwner(connection, userId);
        const [result] = await connection.execute(
          "UPDATE saved_codes SET title=?,payload=?,enabled=?,revision=revision+1 WHERE id=? AND user_id=? AND revision=?",
          [code.title, code.payload, code.enabled, id, userId, code.revision],
        );
        if (!result.affectedRows) {
          const [rows] = await connection.execute(
            "SELECT id FROM saved_codes WHERE id=? AND user_id=?",
            [id, userId],
          );
          throw new HttpError(
            rows.length ? 409 : 404,
            rows.length
              ? "Code changed. Reload before saving."
              : "Saved code not found.",
          );
        }
      });
    },
    async deleteCode(userId, id, revision) {
      const [result] = await pool.execute(
        "DELETE FROM saved_codes WHERE id=? AND user_id=? AND revision=?",
        [id, userId, revision],
      );
      if (!result.affectedRows)
        throw new HttpError(
          409,
          "Code changed or no longer exists. Reload the library.",
        );
    },
    async publicCode(id) {
      const [rows] = await pool.execute(
        "SELECT c.* FROM saved_codes c JOIN users u ON u.UserId=c.user_id WHERE c.id=? AND c.dynamic=TRUE AND c.enabled=TRUE AND u.status='active'",
        [id],
      );
      return rows[0] || null;
    },
  };
}
module.exports = { libraryRepository };
