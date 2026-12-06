import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { csrfOriginCheck } from "../lib/csrfOriginCheck.js";
import { checkLoginRateLimit, getClientIp } from "../middleware/securityMiddleware.js";
import notificationController from "../controller/notificationController.js";
import postController from "../controller/postController.js";
import adminController from "../controller/adminController.js";

function createMockReq({
  method = "GET",
  headers = {},
  session = {},
  params = {},
  query = {},
  body = {},
  xhr = false,
  ip = "127.0.0.1",
} = {}) {
  const normalized = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
  );
  return {
    method,
    headers: normalized,
    session,
    params,
    query,
    body,
    xhr,
    ip,
    get(name) {
      return normalized[name.toLowerCase()];
    },
  };
}

function createMockRes() {
  return {
    statusCode: 200,
    redirectUrl: null,
    body: null,
    jsonBody: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    redirect(url) {
      this.redirectUrl = url;
      return this;
    },
    send(payload) {
      this.body = payload;
      return this;
    },
    json(payload) {
      this.jsonBody = payload;
      return this;
    },
  };
}

describe("feature: csrfOriginCheck multi-host & local dev flow", () => {
  it("allows 127.0.0.1 origin when host is localhost in non-production", () => {
    const req = createMockReq({
      method: "POST",
      headers: {
        host: "localhost:3500",
        origin: "http://127.0.0.1:3500",
      },
    });
    const res = createMockRes();
    let nextCalled = false;
    csrfOriginCheck(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  });

  it("allows requests matching x-forwarded-host behind a reverse proxy", () => {
    const req = createMockReq({
      method: "POST",
      headers: {
        host: "internal:3500",
        "x-forwarded-host": "blog.example.com, proxy.internal",
        origin: "https://blog.example.com",
      },
    });
    const res = createMockRes();
    let nextCalled = false;
    csrfOriginCheck(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  });

  it("blocks Origin: null with a cross-origin Referer", () => {
    const req = createMockReq({
      method: "POST",
      headers: {
        host: "blog.example.com",
        origin: "null",
        referer: "https://attacker.example/csrf.html",
      },
    });
    const res = createMockRes();
    let nextCalled = false;
    csrfOriginCheck(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
  });
});

describe("feature: notificationController auth boundaries", () => {
  it("redirects unauthenticated page requests to /auth/login", async () => {
    const req = createMockReq({ session: {} });
    const res = createMockRes();
    await notificationController.listNotificationsPage(req, res);
    assert.equal(res.redirectUrl, "/auth/login");
  });

  it("returns 401 JSON for unauthenticated /notifications/api requests", async () => {
    const req = createMockReq({ session: {} });
    const res = createMockRes();
    await notificationController.getNotificationsApi(req, res);
    assert.equal(res.statusCode, 401);
    assert.equal(res.jsonBody.success, false);
  });

  it("returns 401 JSON for unauthenticated markAsRead XHR requests", async () => {
    const req = createMockReq({
      method: "POST",
      session: {},
      xhr: true,
      params: { id: "1" },
    });
    const res = createMockRes();
    await notificationController.markAsRead(req, res);
    assert.equal(res.statusCode, 401);
    assert.equal(res.jsonBody.success, false);
  });
});

describe("feature: postController input & auth boundaries", () => {
  it("returns 404 for non-numeric post id in showPost", async () => {
    const req = createMockReq({ params: { id: "not-a-number" } });
    const res = createMockRes();
    await postController.showPost(req, res);
    assert.equal(res.statusCode, 404);
    assert.equal(res.body, "Post not found");
  });

  it("returns 400 JSON for non-numeric post id in giveCoffeeTip", async () => {
    const req = createMockReq({
      method: "POST",
      params: { id: "abc" },
      session: { userId: 1 },
    });
    const res = createMockRes();
    await postController.giveCoffeeTip(req, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.jsonBody.success, false);
  });
});

describe("feature: adminController & securityMiddleware boundaries", () => {
  it("rejects invalid receipt filenames with 400", () => {
    const req = createMockReq({ params: { filename: "../../.env" } });
    const res = createMockRes();
    adminController.getDonationReceipt(req, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body, "Invalid receipt filename.");
  });

  it("redirects invalid backup download filenames to /admin/backups?error=not_found", () => {
    const req = createMockReq({ params: { filename: "../package.json" } });
    const res = createMockRes();
    adminController.downloadBackup(req, res);
    assert.equal(res.redirectUrl, "/admin/backups?error=not_found");
  });

  it("reports unlocked for unseen IPs and extracts client IP from req.ip", () => {
    const req = createMockReq({ ip: "203.0.113.10" });
    assert.equal(getClientIp(req), "203.0.113.10");
    assert.deepEqual(checkLoginRateLimit("203.0.113.10"), { isLocked: false });
  });
});
