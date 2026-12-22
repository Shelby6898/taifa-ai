const assert = require("assert");
const { test } = require("node:test");
const crypto = require("crypto");

const {
  startClarification,
  beginBlueprintConfirmation,
  setBlueprintValidation,
  approveBlueprint,
  getBlueprintApproval,
  getPendingClarification,
  clearClarification
} = require("./clarificationState");

function createTestSession() {
  const sessionKey = `blueprint-test-${process.pid}-${crypto.randomBytes(6).toString("hex")}:project`;

  startClarification(sessionKey, {
    description: "Test project",
    questions: [],
    memoryContext: null
  });

  beginBlueprintConfirmation(sessionKey, {
    blueprint: {
      projectName: "Test Project",
      database: "PostgreSQL",
      entities: ["User"]
    }
  });

  return sessionKey;
}

test("blueprint cannot be approved before validation", () => {
  const key = createTestSession();

  try {
    const result = approveBlueprint(key);
    assert.strictEqual(result.success, false);
    assert.strictEqual(getBlueprintApproval(key).approved, false);
  } finally {
    clearClarification(key);
  }
});

test("invalid blueprint validation prevents approval", () => {
  const key = createTestSession();

  try {
    const saved = setBlueprintValidation(key, {
      valid: false,
      issues: ["Missing deployment target"]
    });

    assert.strictEqual(saved.success, true);

    const result = approveBlueprint(key);
    assert.strictEqual(result.success, false);
    assert.strictEqual(getBlueprintApproval(key).approved, false);
  } finally {
    clearClarification(key);
  }
});

test("valid blueprint can be approved", () => {
  const key = createTestSession();

  try {
    setBlueprintValidation(key, {
      valid: true,
      issues: []
    });

    const result = approveBlueprint(key);
    assert.strictEqual(result.success, true);
    assert.strictEqual(getBlueprintApproval(key).approved, true);
  } finally {
    clearClarification(key);
  }
});

test("changing a blueprint after validation prevents approval", () => {
  const key = createTestSession();

  try {
    setBlueprintValidation(key, {
      valid: true,
      issues: []
    });

    getPendingClarification(key).blueprint.database = "MongoDB";

    const result = approveBlueprint(key);
    assert.strictEqual(result.success, false);
    assert.strictEqual(getBlueprintApproval(key).approved, false);
  } finally {
    clearClarification(key);
  }
});

test("submitting a revised blueprint resets previous validation and approval", () => {
  const key = createTestSession();

  try {
    setBlueprintValidation(key, {
      valid: true,
      issues: []
    });
    assert.strictEqual(approveBlueprint(key).success, true);

    beginBlueprintConfirmation(key, {
      blueprint: {
        projectName: "Revised Project",
        database: "PostgreSQL",
        entities: ["User", "School"]
      }
    });

    const approval = getBlueprintApproval(key);
    assert.strictEqual(approval.approved, false);
    assert.strictEqual(approval.validation, null);
  } finally {
    clearClarification(key);
  }
});

test("validated blueprint approval survives module reload", () => {
  const key = createTestSession();
  const modulePath = require.resolve("./clarificationState");

  let restoredState;

  try {
    setBlueprintValidation(key, {
      valid: true,
      issues: []
    });

    assert.strictEqual(approveBlueprint(key).success, true);

    delete require.cache[modulePath];
    restoredState = require("./clarificationState");

    const approval = restoredState.getBlueprintApproval(key);
    assert.strictEqual(approval.approved, true);
    assert.strictEqual(approval.validation.valid, true);
  } finally {
    if (restoredState) {
      restoredState.clearClarification(key);
    } else {
      clearClarification(key);
    }
  }
});


test("malformed validation results cannot be stored", () => {
  const key = createTestSession();

  try {
    for (const invalid of [
      {},
      { valid: "true", issues: [] },
      { valid: true, issues: ["Unexpected issue"] },
      { valid: false, issues: [] },
      { valid: true, issues: [], warnings: "not-an-array" },
      { valid: true, issues: [42] }
    ]) {
      assert.strictEqual(setBlueprintValidation(key, invalid).success, false);
    }

    assert.strictEqual(getBlueprintApproval(key).validation, null);
    assert.strictEqual(approveBlueprint(key).success, false);
  } finally {
    clearClarification(key);
  }
});

test("validation results are stored as defensive copies", () => {
  const key = createTestSession();

  try {
    const validation = {
      valid: true,
      issues: [],
      warnings: ["Confirm hosting assumption"]
    };

    assert.strictEqual(setBlueprintValidation(key, validation).success, true);
    validation.warnings.push("Mutated after storage");

    assert.deepStrictEqual(
      getBlueprintApproval(key).validation.warnings,
      ["Confirm hosting assumption"]
    );
  } finally {
    clearClarification(key);
  }
});
