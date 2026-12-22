const test = require("node:test");
const assert = require("node:assert/strict");

const {
  normalizeArchitecture,
  validateArchitectureContract,
} = require("./architectureContract");

function architecture(database = "PostgreSQL") {
  return normalizeArchitecture({
    frontend: "React with Vite",
    backend: "Node.js with Express",
    database,
    authentication: "JWT",
    entities: ["users", "students"],
    estimatedFiles: 20,
  });
}

test("PostgreSQL architecture preserves its exact database identity", () => {
  const result = architecture("PostgreSQL");

  assert.equal(result.databaseIdentity, "postgresql");
  assert.deepEqual(validateArchitectureContract(result, "PostgreSQL"), []);
});

test("Postgres alias matches the PostgreSQL identity", () => {
  const result = architecture("Postgres");

  assert.deepEqual(validateArchitectureContract(result, "PostgreSQL"), []);
});

test("MySQL is rejected when PostgreSQL is required", () => {
  const result = architecture("MySQL");

  const issues = validateArchitectureContract(result, "PostgreSQL");

  assert.ok(issues.some((issue) => issue.includes("PostgreSQL")));
});

test("database identity mismatch inside normalized architecture is rejected", () => {
  const result = architecture("PostgreSQL");
  result.databaseIdentity = "mysql";

  const issues = validateArchitectureContract(result);

  assert.ok(issues.some((issue) => issue.includes("database identity")));
});

test("normalization preserves expanded architecture blueprint fields", () => {
  const result = normalizeArchitecture({
    projectName: "School Management System",
    frontend: "React with Vite",
    backend: "Node.js with Express",
    database: "PostgreSQL",
    databaseImplementation: "Node pg, raw parameterized SQL, no ORM",
    authentication: "JWT with rotating refresh tokens",
    storage: "PostgreSQL",
    platform: "Responsive web only",
    capacity: "1,000 concurrent users",
    security: "RBAC and audit logging",
    privacy: "Kenya Data Protection Act 2019",
    entities: ["users", "students"],
    roles: ["administrator", "teacher"],
    modules: ["Student management", "Attendance"],
    deployment: {
      frontend: "Vercel",
      backend: "Render",
      database: "Render PostgreSQL",
    },
    estimatedFiles: 45,
  });

  assert.equal(result.projectName, "School Management System");
  assert.equal(result.databaseImplementation, "Node pg, raw parameterized SQL, no ORM");
  assert.equal(result.platform, "Responsive web only");
  assert.equal(result.capacity, "1,000 concurrent users");
  assert.equal(result.security, "RBAC and audit logging");
  assert.equal(result.privacy, "Kenya Data Protection Act 2019");
  assert.deepEqual(result.roles, ["administrator", "teacher"]);
  assert.deepEqual(result.modules, ["Student management", "Attendance"]);
  assert.deepEqual(result.deployment, {
    frontend: "Vercel",
    backend: "Render",
    database: "Render PostgreSQL",
  });
});
