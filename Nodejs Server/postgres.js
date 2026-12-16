const { Pool, types } = require("pg");
function postgresPool(env) {
  types.setTypeParser(20, (value) =>
    Number.isSafeInteger(Number(value)) ? Number(value) : value,
  );
  const pool = new Pool({
    host: env.DB_HOST,
    port: Number(env.DB_PORT || 5432),
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    max: 10,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000,
    ...(env.DB_SSL_CA
      ? { ssl: { ca: env.DB_SSL_CA, rejectUnauthorized: true } }
      : {}),
  });
  pool.on("error", () => console.error("Idle database connection failed."));
  function wrap(client, release) {
    async function execute(sql, values = []) {
      // Only application-owned SQL reaches this adapter; values always stay parameterized.
      if (sql.startsWith("INSERT INTO security_counters") && sql.includes("ON DUPLICATE KEY UPDATE")) {
        sql =
          "INSERT INTO security_counters (id,hits,expires_at) VALUES (?,1,?) ON CONFLICT (id) DO UPDATE SET hits=CASE WHEN security_counters.expires_at<=? THEN 1 ELSE security_counters.hits+1 END,expires_at=CASE WHEN security_counters.expires_at<=? THEN ? ELSE security_counters.expires_at END";
      }
      let text = sql.replace(
        /\bAS\s+([a-zA-Z][a-zA-Z0-9]*)/g,
        (_match, name) => 'AS "' + name + '"',
      );
      text = text.replace(
        /SUM\((status = 'blocked'|role = 'admin')\)/g,
        "SUM(CASE WHEN $1 THEN 1 ELSE 0 END)",
      );
      text = text.replace(
        "SET title=?,payload=?,enabled=?,revision=revision+1",
        "SET updated_at=CURRENT_TIMESTAMP,title=?,payload=?,enabled=?,revision=revision+1",
      );
      if (text.startsWith("INSERT IGNORE INTO site_settings"))
        text =
          text.replace("INSERT IGNORE", "INSERT") +
          " ON CONFLICT (id) DO NOTHING";
      const insertedUser = /^INSERT INTO users\s/i.test(text);
      if (insertedUser) text += " RETURNING userid";
      let index = 0;
      text = text.replace(/\?/g, () => "$" + ++index);
      try {
        const result = await client.query(text, values);
        const rows = result.rows.map((row) =>
          Object.fromEntries(
            Object.entries(row).map(([key, value]) => [
              key === "userid" ? "UserId" : key,
              value,
            ]),
          ),
        );
        if (result.command === "SELECT") return [rows];
        return [
          {
            affectedRows: result.rowCount,
            insertId: insertedUser ? rows[0]?.UserId : undefined,
          },
        ];
      } catch (error) {
        if (error.code === "23505") error.code = "ER_DUP_ENTRY";
        if (error.code === "40P01") error.code = "ER_LOCK_DEADLOCK";
        throw error;
      }
    }
    return {
      execute,
      query: execute,
      beginTransaction: () => client.query("BEGIN"),
      commit: () => client.query("COMMIT"),
      rollback: () => client.query("ROLLBACK"),
      release,
    };
  }
  return {
    ...wrap(pool),
    dialect: "postgres",
    getConnection: async () => {
      const client = await pool.connect();
      return wrap(client, () => client.release());
    },
    end: () => pool.end(),
  };
}
module.exports = { postgresPool };
