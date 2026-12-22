const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { once } = require("node:events");

require("dotenv").config({ path: path.join(__dirname, ".env") });

const jwt = require("jsonwebtoken");
const { app } = require("./server");
const JWT_SECRET = require("./jwtSecret");
const { pool } = require("./db");
const { getOrCreateProjectId } = require("./projectResolver");
const { createPlan, enrichWithDiffs } = require("./planState");
const { getWorkspaceDir } = require("./workspaceResolver");
const { backupFilePath } = require("./backupManager");
const { stopWatching } = require("./fileIndexer");

test("plan apply rejects invalid architecture before filesystem changes", async (t) => {
  const suffix = `${process.pid}-${Date.now()}`;
  const userId = `apply-test-${suffix}`;
  const projectName = `apply-regression-${suffix}`;
  const sessionKey = `${userId}:${projectName}`;
  const workspaceDir = getWorkspaceDir(sessionKey);
  const existingRelativePath = "src/existing.txt";
  const missingRelativePath = "src/new/nested.txt";
  const existingPath = path.join(workspaceDir, existingRelativePath);
  const missingPath = path.join(workspaceDir, missingRelativePath);
  const originalContent = "original content must remain unchanged";
  const backupPath = backupFilePath(sessionKey, existingRelativePath);

  let httpServer;
  let projectId;

  try {
    fs.mkdirSync(path.dirname(existingPath), { recursive: true });
    fs.writeFileSync(existingPath, originalContent, "utf8");

    projectId = await getOrCreateProjectId(sessionKey);

    const plan = await createPlan(sessionKey, {
      description: "HTTP regression: invalid architecture must block apply",
      approvedArchitecture: {},
      files: [
        {
          path: existingRelativePath,
          before: originalContent,
          after: "modified content must never be written"
        },
        {
          path: missingRelativePath,
          before: "",
          after: "new file must never be created"
        }
      ]
    });

    const enriched = await enrichWithDiffs(sessionKey, plan.id, plan.files);
    assert.equal(enriched.success, true);

    httpServer = app.listen(0, "127.0.0.1");
    await once(httpServer, "listening");

    const address = httpServer.address();
    const token = jwt.sign({ id: userId }, JWT_SECRET, { expiresIn: "2m" });

    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/plan/apply`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          planId: plan.id,
          projectName
        })
      }
    );

    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.success, false);
    assert.equal(body.action, "architecture_validation_failed");

    assert.equal(fs.readFileSync(existingPath, "utf8"), originalContent);
    assert.equal(fs.existsSync(missingPath), false);
    assert.equal(fs.existsSync(backupPath), false);
    assert.equal(fs.existsSync(path.dirname(backupPath)), false);
  } finally {
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }

    stopWatching(sessionKey);

    if (projectId) {
      await pool.query("DELETE FROM plans WHERE project_id = $1", [projectId]);
      await pool.query("DELETE FROM plan_campaigns WHERE project_id = $1", [projectId]);
      await pool.query("DELETE FROM conversation_messages WHERE project_id = $1", [projectId]);
      await pool.query("DELETE FROM project_memory_facts WHERE project_id = $1", [projectId]);
      await pool.query("DELETE FROM projects WHERE id = $1", [projectId]);
      await pool.query("DELETE FROM students WHERE id = $1", [userId]);
    }

    fs.rmSync(workspaceDir, { recursive: true, force: true });
    await pool.end();
  }
});
