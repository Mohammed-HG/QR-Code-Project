import React from "react";
import { test, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { defaultSettings } from "./site-defaults";
vi.mock("./LocationMap", () => ({ default: () => <div>Map</div> }));
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });

test("a signed-in owner saves a dynamic code and edits its destination through the library", async () => {
  const user = userEvent.setup(),
    id = "a".repeat(32);
  let code = null;
  const fetcher = vi.fn(async (url, options = {}) => {
    const body = options.body ? JSON.parse(options.body) : null;
    if (url === "/api/site")
      return json({
        settings: structuredClone(defaultSettings),
        revision: 0,
        capabilities: { emailVerification: true },
      });
    if (url === "/api/users/me")
      return json({
        user: { id: 1, username: "owner", role: "user" },
        csrfToken: "review-csrf",
      });
    if (url === "/api/codes" && options.method === "POST") {
      expect(options.headers["X-CSRF-Token"]).toBe("review-csrf");
      code = {
        id,
        title: body.title,
        kind: body.values.kind,
        values: body.values,
        dynamic: true,
        enabled: true,
        revision: 0,
        stableUrl: "https://example.com/r/" + id,
      };
      return json(code, 201);
    }
    if (url === "/api/codes") return json({ codes: code ? [code] : [] });
    if (url === "/api/codes/" + id + "/render")
      return new Response(new Blob(["test PNG"], { type: "image/png" }), {
        headers: { "content-type": "image/png" },
      });
    if (url === "/api/codes/" + id && options.method === "POST") {
      expect(body.revision).toBe(0);
      code = { ...code, title: body.title, values: body.values, revision: 1 };
      return json(code);
    }
    if (url === "/api/codes/" + id) return json(code);
    throw new Error("Unexpected request " + url);
  });
  vi.stubGlobal("fetch", fetcher);
  render(<App />);
  await screen.findByLabelText("Code name");
  await user.type(
    screen.getByLabelText("Website link"),
    "https://example.com/first",
  );
  await user.type(screen.getByLabelText("Code name"), "Owner saved code");
  await user.click(
    screen.getByRole("button", { name: "Save code", exact: true }),
  );
  await screen.findByText("Saved to your account.");
  expect(code.values.text).toBe("https://example.com/first");
  expect(code.dynamic).toBe(true);
  await user.click(screen.getByRole("button", { name: "Welcome, owner", exact: true }));
  await user.click(screen.getByRole("link", { name: "My codes", exact: true }));
  await screen.findByRole("heading", { name: "Owner saved code" });
  await user.click(
    screen.getByRole("button", { name: "Edit code", exact: true }),
  );
  await screen.findByDisplayValue("https://example.com/first");
  expect(screen.getByRole("dialog").textContent).toContain("Quick edit");
  expect(window.location.pathname).toBe("/codes");
  await user.type(screen.getByLabelText("Text below QR (optional)"),"My caption");
  await user.clear(screen.getByLabelText("Website link"));
  await user.type(
    screen.getByLabelText("Website link"),
    "https://example.com/second",
  );
  await user.click(
    screen.getByRole("button", { name: "Save changes", exact: true }),
  );
  await waitFor(() => expect(code.revision).toBe(1));
  expect(code.stableUrl).toBe("https://example.com/r/" + id);
  expect(code.values.text).toBe("https://example.com/second");
  expect(code.values.caption).toBe("My caption");
  expect(screen.getByRole("dialog")).toBeTruthy();
  await user.click(screen.getByRole("button",{name:/Open full design editor/}));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByLabelText("Text below QR (optional)").value).toBe("My caption");
  const preview=document.querySelector(".preview-panel");
  expect(preview.contains(screen.getByRole("button",{name:"Generate QR code"}))).toBe(true);
  expect(preview.contains(screen.getByRole("button",{name:"Save changes",exact:true}))).toBe(true);
},10000);

test("administrator sign-in waits for email verification before creating the session", async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, "", "/login");
  let verified = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options = {}) => {
      if (url === "/api/site")
        return json({
          settings: structuredClone(defaultSettings),
          revision: 0,
          capabilities: { emailVerification: true },
        });
      if (url === "/api/users/me")
        return json({ error: "Please sign in." }, 401);
      if (url === "/api/login")
        return json(
          { adminVerification: true, challengeId: "b".repeat(64) },
          202,
        );
      if (url === "/api/login/verify") {
        expect(JSON.parse(options.body)).toEqual({
          challengeId: "b".repeat(64),
          otp: "123456",
        });
        verified = true;
        return json({
          user: { id: 1, username: "admin", role: "admin" },
          csrfToken: "admin-csrf",
        });
      }
      if (url === "/api/admin/users")
        return json({
          users: [],
          total: 0,
          page: 1,
          stats: { total: 1, blocked: 0, admins: 1 },
        });
      throw new Error("Unexpected request " + url);
    }),
  );
  render(<App />);
  await user.type(screen.getByLabelText("Username"), "admin");
  await user.type(screen.getByLabelText("Password"), "a local test password");
  await user.click(
    screen.getByRole("button", { name: "Sign in", exact: true }),
  );
  await screen.findByText(
    "Enter the administrator verification code sent to your email.",
  );
  expect(verified).toBe(false);
  expect(screen.queryByRole("link", { name: "Welcome, admin" })).toBeNull();
  await user.type(screen.getByLabelText("Verification code"), "123456");
  await user.click(
    screen.getByRole("button", { name: "Sign in", exact: true }),
  );
  await screen.findByRole("button", { name: "Welcome, admin" });
  expect(verified).toBe(true);
});
