import { describe, it } from "node:test";
import assert from "node:assert/strict";
import auth from "../middleware/authMiddleware.js";
import { csrfOriginCheck } from "../lib/csrfOriginCheck.js";
import { getPhoneInfo } from "../lib/phoneHelper.js";

function createMockReq({ method = "GET", headers = {}, session = {}, xhr = false } = {}) {
  const normalized = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
  );
  return {
    method,
    headers: normalized,
    session,
    xhr,
    get(name) {
      return normalized[name.toLowerCase()];
    },
  };
}

function createMockRes() {
  const res = {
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
  return res;
}

describe("authMiddleware", () => {
  it("redirects unauthenticated browser requests to /auth/login", () => {
    const req = createMockReq({ session: {} });
    const res = createMockRes();
    let nextCalled = false;

    auth(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.redirectUrl, "/auth/login");
  });

  it("returns 401 JSON for unauthenticated XHR/JSON requests", () => {
    const req = createMockReq({
      session: {},
      headers: { accept: "application/json" },
    });
    const res = createMockRes();
    let nextCalled = false;

    auth(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.jsonBody, { error: "Unauthorized. Please log in." });
  });

  it("calls next() when session.userId is present", () => {
    const req = createMockReq({ session: { userId: 42 } });
    const res = createMockRes();
    let nextCalled = false;

    auth(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
  });
});

describe("csrfOriginCheck", () => {
  it("allows safe GET requests without Origin", () => {
    const req = createMockReq({ method: "GET", headers: { host: "localhost:3500" } });
    const res = createMockRes();
    let nextCalled = false;

    csrfOriginCheck(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
  });

  it("allows same-origin POST requests", () => {
    const req = createMockReq({
      method: "POST",
      headers: {
        host: "example.com",
        origin: "https://example.com",
      },
    });
    const res = createMockRes();
    let nextCalled = false;

    csrfOriginCheck(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
  });

  it("blocks cross-origin POST requests with 403", () => {
    const req = createMockReq({
      method: "POST",
      headers: {
        host: "example.com",
        origin: "https://evil.example",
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

  it("blocks cross-origin Referer when Origin is absent", () => {
    const req = createMockReq({
      method: "DELETE",
      headers: {
        host: "example.com",
        referer: "https://evil.example/form",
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

describe("getPhoneInfo", () => {
  it("validates and detects Myanmar local mobile operators", () => {
    const atom = getPhoneInfo("09-791234567");
    assert.equal(atom.isValid, true);
    assert.equal(atom.country, "Myanmar");
    assert.equal(atom.operator, "ATOM");
    assert.equal(atom.formatted, "09791234567");
  });

  it("returns isValid=false for empty or non-string input", () => {
    assert.equal(getPhoneInfo("").isValid, false);
    assert.equal(getPhoneInfo(null).isValid, false);
  });
});
