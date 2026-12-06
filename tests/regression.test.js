import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import auth from "../middleware/authMiddleware.js";
import { enrichPost } from "../lib/postHelper.js";
import { resolveBackupFilePath, BACKUPS_DIR } from "../services/backupService.js";
import { csrfOriginCheck } from "../lib/csrfOriginCheck.js";
import postController from "../controller/postController.js";
import adminController from "../controller/adminController.js";
import { getCachedCategories, invalidateCategoriesCache } from "../lib/categoryCache.js";
import { isSafeReturnTo } from "../controller/authcontroller.js";
import { saveImageIfBase64 } from "../lib/imageUploadHelper.js";

describe("regression: backup path traversal protection", () => {
  it("rejects path traversal and non-backup filenames", () => {
    assert.equal(resolveBackupFilePath("../.env"), null);
    assert.equal(resolveBackupFilePath("..\\..\\package.json"), null);
    assert.equal(resolveBackupFilePath("arbitrary-file.sql.gz"), null);
    assert.equal(resolveBackupFilePath(""), null);
  });

  it("resolves valid backup filenames strictly inside BACKUPS_DIR", () => {
    const resolved = resolveBackupFilePath("backup-auto-2026-12-05_12-00-00.json.gz");
    assert.equal(
      resolved,
      path.join(BACKUPS_DIR, "backup-auto-2026-12-05_12-00-00.json.gz")
    );
  });
});

describe("regression: authMiddleware JSON Content-Type detection", () => {
  it("returns 401 JSON when Content-Type is application/json without Accept header", () => {
    const req = {
      xhr: false,
      session: {},
      headers: { "content-type": "application/json" },
    };
    const res = {
      statusCode: 200,
      jsonBody: null,
      redirectUrl: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.jsonBody = payload;
        return this;
      },
      redirect(url) {
        this.redirectUrl = url;
        return this;
      },
    };
    let nextCalled = false;
    auth(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.jsonBody, { error: "Unauthorized. Please log in." });
  });
});

describe("regression: enrichPost ignores non-approved coffeeTips", () => {
  it("does not count PENDING or REJECTED tips in totalCoffees or hasGivenCoffee", () => {
    const post = {
      id: 99,
      content: "Test content",
      coffeeTips: [
        { id: 1, senderId: 5, status: "PENDING" },
        { id: 2, senderId: 5, status: "REJECTED" },
      ],
      reactions: [],
    };

    const enriched = enrichPost(post, 5);
    assert.equal(enriched.totalCoffees, 0);
    assert.equal(enriched.hasGivenCoffee, false);
  });
});

describe("regression: csrfOriginCheck rejects malformed Origin URLs", () => {
  it("blocks POST requests with unparseable Origin header", () => {
    const req = {
      method: "POST",
      headers: { host: "localhost:3500", origin: "not-a-valid-url" },
      get(name) {
        return this.headers[name.toLowerCase()];
      },
    };
    const res = {
      statusCode: 200,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      send(payload) {
        this.body = payload;
        return this;
      },
    };
    let nextCalled = false;
    csrfOriginCheck(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
  });
});

describe("regression: postController invalid ID and empty input guards", () => {
  const makeRes = () => ({
    statusCode: 200,
    body: null,
    redirectUrl: null,
    status(code) { this.statusCode = code; return this; },
    send(payload) { this.body = payload; return this; },
    redirect(url) { this.redirectUrl = url; return this; },
  });

  it("returns 404 on non-numeric IDs in edit/delete post and comment handlers", async () => {
    const req = { params: { id: "abc", commentId: "xyz" }, session: { userId: 1 }, body: { content: "hi" } };
    for (const handler of [
      postController.showEditForm,
      postController.updatePost,
      postController.deletePost,
      postController.createComment,
      postController.updateComment,
      postController.deleteComment,
    ]) {
      const res = makeRes();
      await handler(req, res);
      assert.equal(res.statusCode, 404);
    }
  });

  it("returns 400 when createPost receives empty title or content", async () => {
    const req = { session: { userId: 1 }, body: { title: "   ", content: "" } };
    const res = makeRes();
    await postController.createPost(req, res);
    assert.equal(res.statusCode, 400);
  });
});

describe("regression: adminController.createCategory missing name guard", () => {
  it("redirects with error=fail instead of throwing TypeError when name is missing", async () => {
    const req = { body: {} };
    const res = {
      redirectUrl: null,
      redirect(url) { this.redirectUrl = url; return this; },
    };
    await adminController.createCategory(req, res);
    assert.equal(res.redirectUrl, "/admin/categories?error=fail");
  });
});

describe("regression: categoryCache invalidation", () => {
  it("refetches categories after invalidateCategoriesCache() is called", async () => {
    invalidateCategoriesCache();
    let calls = 0;
    const mockPrisma = {
      category: {
        async findMany() {
          calls += 1;
          return [{ id: calls, name: `Cat-${calls}` }];
        },
      },
    };

    const first = await getCachedCategories(mockPrisma);
    const second = await getCachedCategories(mockPrisma);
    assert.equal(calls, 1);
    assert.deepEqual(first, second);

    invalidateCategoriesCache();
    const third = await getCachedCategories(mockPrisma);
    assert.equal(calls, 2);
    assert.deepEqual(third, [{ id: 2, name: "Cat-2" }]);
  });
});

describe("regression: isSafeReturnTo prevents open redirects", () => {
  it("blocks protocol-relative, backslash, and external URLs while allowing safe relative paths", () => {
    assert.equal(isSafeReturnTo("//evil.com"), false);
    assert.equal(isSafeReturnTo("/\\evil.com"), false);
    assert.equal(isSafeReturnTo("https://evil.com/login"), false);
    assert.equal(isSafeReturnTo(""), false);
    assert.equal(isSafeReturnTo(null), false);
    assert.equal(isSafeReturnTo("/articles"), true);
    assert.equal(isSafeReturnTo("/posts/new?approved=1"), true);
  });
});

describe("regression: saveImageIfBase64 magic-byte validation", () => {
  it("rejects base64 payloads whose bytes do not match image magic headers", () => {
    const fakePng = "data:image/png;base64," + Buffer.from("not a real png image at all").toString("base64");
    assert.equal(saveImageIfBase64(fakePng, "test"), null);
  });
});
