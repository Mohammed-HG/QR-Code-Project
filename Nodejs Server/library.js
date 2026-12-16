const { randomBytes } = require("node:crypto");
const { Router } = require("express");
const { HttpError } = require("./lib/errors");
const { sealedJson } = require("./lib/sealed-json");
const v = require("./lib/validation");
const { payloadFor, qrOptions, readLogo } = require("./lib/qr");
const designKeys = [
  "dotColor",
  "dotColor2",
  "bgColor",
  "bgColor2",
  "dotGradient",
  "bgGradient",
  "transparent",
  "dotShape",
  "dotGradientAngle",
  "bgGradientAngle",
  "gradientAngle",
  "size",
  "logo",
  "iconId",
  "iconColor",
  "caption",
];
function createLibrary({
  repository,
  config,
  authenticate,
  requireCSRF,
  limit,
  generate,
  readSite,
}) {
  const router = Router();
  const sealed = sealedJson(config.secret);
  const idFor = (value) => {
    if (typeof value !== "string" || !/^[a-f0-9]{32}$/.test(value))
      throw new HttpError(404, "Saved code not found.");
    return value;
  };
  const urlFor = (id) => config.origin + "/r/" + id;
  function publicData(row) {
    const data = sealed.open(row.payload, row.id);
    return {
      id: row.id,
      title: row.title,
      kind: row.kind,
      dynamic: Boolean(row.dynamic),
      enabled: Boolean(row.enabled),
      revision: row.revision,
      values: data,
      stableUrl: row.dynamic ? urlFor(row.id) : null,
    };
  }
  function renderData(code) {
    return code.dynamic
      ? { ...code.values, kind: "url", text: urlFor(code.id) }
      : code.values;
  }
  async function validate(body, existing) {
    const title = v.string(body.title, "Code name", 1, 80).trim();
    if (!title) throw new HttpError(400, "Code name is invalid.");
    const input = v.object(body.values);
    const kind = existing ? existing.kind : input.kind;
    if (!["url", "text", "wifi", "location"].includes(kind))
      throw new HttpError(400, "Unknown QR service.");
    const dynamic = existing
      ? Boolean(existing.dynamic)
      : body.dynamic === true;
    if (
      typeof body.dynamic !== "undefined" &&
      typeof body.dynamic !== "boolean"
    )
      throw new HttpError(400, "Invalid QR options.");
    if (dynamic && kind !== "url")
      throw new HttpError(
        400,
        "Only website links support a fixed redirect code.",
      );
    const data = {
      kind,
      ...Object.fromEntries(
        designKeys
          .filter((key) => input[key] !== undefined)
          .map((key) => [key, input[key]]),
      ),
    };
    for (const key of kind === "wifi"
      ? ["ssid", "password", "encryption"]
      : kind === "location"
        ? ["latitude", "longitude"]
        : ["text"])
      data[key] = input[key];
    const text = payloadFor(data);
    if (kind === "url") {
      data.text = text;
      const target = new URL(text);
      if (
        dynamic &&
        target.origin === config.origin &&
        target.pathname.startsWith("/r/")
      )
        throw new HttpError(
          400,
          "Choose a destination outside the redirect service.",
        );
    }
    qrOptions(data);
    await readLogo(data.logo);
    const features = (await readSite()).settings.features;
    if (
      ((data.logo || data.iconId) && !features.logos) ||
      ((data.dotGradient || data.bgGradient) && !features.gradients) ||
      (data.transparent && !features.transparency) ||
      (kind === "location" && !features.location)
    )
      throw new HttpError(
        403,
        "This feature is disabled by the administrator.",
      );
    await generate(data);
    return { title, data, dynamic, kind };
  }
  router.use(authenticate);
  router.get("/", async (req, res) =>
    res.json({
      codes: await repository.listCodes(req.auth.user.id),
      limit: 50,
    }),
  );
  router.post("/", requireCSRF, limit, async (req, res) => {
    const body = v.object(req.body),
      code = await validate(body),
      id = randomBytes(16).toString("hex");
    await repository.createCode(req.auth.user.id, {
      id,
      title: code.title,
      kind: code.kind,
      dynamic: code.dynamic,
      payload: sealed.seal(code.data, id),
    });
    res
      .status(201)
      .json(publicData(await repository.getCode(req.auth.user.id, id)));
  });
  router.get("/:id", async (req, res) =>
    res.json(
      publicData(
        await repository.getCode(req.auth.user.id, idFor(req.params.id)),
      ),
    ),
  );
  router.post("/:id", requireCSRF, limit, async (req, res) => {
    const id = idFor(req.params.id),
      body = v.object(req.body),
      row = await repository.getCode(req.auth.user.id, id);
    if (!Number.isInteger(body.revision) || typeof body.enabled !== "boolean")
      throw new HttpError(400, "Invalid saved code revision.");
    const code = await validate(body, row);
    await repository.updateCode(req.auth.user.id, id, {
      title: code.title,
      payload: sealed.seal(code.data, id),
      enabled: body.enabled,
      revision: body.revision,
    });
    res.json(publicData(await repository.getCode(req.auth.user.id, id)));
  });
  router.post("/:id/delete", requireCSRF, limit, async (req, res) => {
    const body = v.object(req.body);
    if (!Number.isInteger(body.revision))
      throw new HttpError(400, "Invalid saved code revision.");
    await repository.deleteCode(
      req.auth.user.id,
      idFor(req.params.id),
      body.revision,
    );
    res.status(204).end();
  });
  router.post("/:id/render", requireCSRF, limit, async (req, res) => {
    const code = publicData(
      await repository.getCode(req.auth.user.id, idFor(req.params.id)),
    );
    res.type("png").send(await generate(renderData(code)));
  });
  async function redirect(req, res) {
    res.set({
      "Cache-Control": "no-store, max-age=0",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    });
    const row = await repository.publicCode(idFor(req.params.id));
    if (!row) throw new HttpError(404, "This code is unavailable.");
    const data = sealed.open(row.payload, row.id);
    // Validate again at the trust boundary even if database content is changed.
    res.redirect(302, payloadFor({ kind: "url", text: data.text }));
  }
  return { router, redirect };
}
module.exports = { createLibrary };
