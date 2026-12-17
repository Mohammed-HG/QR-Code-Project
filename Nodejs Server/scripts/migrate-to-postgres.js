const fs = require("node:fs/promises");
const dotenv = require("dotenv");
const { createPool } = require("../db");
const { migrate } = require("./migrate");
async function transfer(sourceEnv, targetEnv) {
  if (targetEnv.DB_ENGINE !== "postgres")
    throw new Error("The target must use PostgreSQL.");
  if (!sourceEnv.AUTH_SECRET || sourceEnv.AUTH_SECRET !== targetEnv.AUTH_SECRET)
    throw new Error(
      "Preserve the same AUTH_SECRET to keep encrypted saved codes readable.",
    );
  if (
    sourceEnv.APP_ORIGIN !== targetEnv.APP_ORIGIN ||
    !sourceEnv.APP_ORIGIN?.startsWith("https://")
  )
    throw new Error("Preserve the existing HTTPS site origin.");
  const status = await fetch(sourceEnv.APP_ORIGIN + "/api/site", {
    signal: AbortSignal.timeout(90000),
  });
  if (!status.ok || !(await status.json()).capabilities?.maintenance)
    throw new Error(
      "Enable MAINTENANCE_MODE on the source service before transferring data.",
    );
  const source = createPool(sourceEnv),
    target = createPool(targetEnv);
  let from, to;
  try {
    await migrate(source);
    await migrate(target);
    from = await source.getConnection();
    to = await target.getConnection();
    await from.beginTransaction();
    await to.beginTransaction();
    const [existing] = await to.execute("SELECT COUNT(*) AS total FROM users");
    const [existingCodes] = await to.execute(
      "SELECT COUNT(*) AS total FROM saved_codes",
    );
    if (Number(existing[0].total) || Number(existingCodes[0].total))
      throw new Error("Use an empty target database.");
    const tables = {
      users: [
        "UserId",
        "username",
        "password",
        "email",
        "display_name",
        "bio",
        "role",
        "status",
        "created_at",
      ],
      site_settings: ["id", "revision", "settings"],
      site_revisions: ["revision", "settings", "actor_id", "created_at"],
      admin_audit: ["id", "actor_id", "action", "target_id", "created_at"],
      saved_codes: [
        "id",
        "user_id",
        "title",
        "kind",
        "dynamic",
        "enabled",
        "revision",
        "payload",
        "created_at",
        "updated_at",
      ],
    };
    const counts = {};
    await to.execute("DELETE FROM site_settings");
    for (const [table, columns] of Object.entries(tables)) {
      const [rows] = await from.execute(
        "SELECT " + columns.join(",") + " FROM " + table + " FOR UPDATE",
      );
      for (const row of rows) {
        const values = columns.map((key) => {
          const value = row[key];
          if (key === "settings" && typeof value !== "string")
            return JSON.stringify(value);
          if (key === "dynamic" || key === "enabled") return Boolean(value);
          return value;
        });
        await to.execute(
          "INSERT INTO " +
            table +
            " (" +
            columns.join(",") +
            ") VALUES (" +
            columns.map(() => "?").join(",") +
            ")",
          values,
        );
      }
      const [copied] = await to.execute(
        "SELECT COUNT(*) AS total FROM " + table,
      );
      if (Number(copied[0].total) !== rows.length)
        throw new Error("Row verification failed.");
      counts[table] = rows.length;
    }
    for (const [table, column] of [
      ["users", "userid"],
      ["admin_audit", "id"],
    ]) {
      await to.query(
        "SELECT setval(pg_get_serial_sequence('" +
          table +
          "','" +
          column +
          "'), GREATEST(COALESCE(MAX(" +
          column +
          "),0),1),MAX(" +
          column +
          ") IS NOT NULL) FROM " +
          table,
      );
    }
    await to.commit();
    await from.commit();
    console.log("Migration verified: " + JSON.stringify(counts));
    console.log(
      "Switch Render to the target DB_ENGINE and DB_* values, preserve AUTH_SECRET and APP_ORIGIN, then disable MAINTENANCE_MODE. Existing sessions and verification codes must be renewed.",
    );
    return counts;
  } catch (error) {
    await to?.rollback();
    await from?.rollback();
    throw error;
  } finally {
    from?.release();
    to?.release();
    await source.end();
    await target.end();
  }
}
async function main() {
  const [sourceFile, targetFile] = process.argv.slice(2);
  if (!sourceFile || !targetFile)
    throw new Error("Pass private source and target environment-file paths.");
  const source = dotenv.parse(await fs.readFile(sourceFile)),
    target = dotenv.parse(await fs.readFile(targetFile));
  await transfer(source, target);
}
if (require.main === module)
  main().catch((error) => {
    console.error("Migration failed: " + (error.code || error.message));
    process.exitCode = 1;
  });
module.exports = { transfer };
