const test = require("node:test");
const assert = require("node:assert/strict");

const {
  validateArchitectureBlueprint,
} = require("./architectureBlueprintValidator");

const requirements = `
Project: School Management System.

Frontend: React.js with Vite.
Backend: Node.js with Express.js.
Database: PostgreSQL.
Database access: Node.js pg library, raw SQL and parameterized queries.
Do not use MySQL, SQLite, or an ORM.
Authentication: JWT access tokens and securely hashed rotating refresh tokens.
Password security: bcryptjs.
API architecture: RESTful APIs.
Platform: Responsive web application only; no native mobile applications.
Database implementation: Use the Node.js pg library with raw parameterized SQL. Do not use an ORM.
Authentication security: Short-lived JWT access tokens and securely hashed, rotating refresh tokens.
Capacity: Support 1,000 concurrent users with pagination, indexing, and efficient queries.
Security: Role-based access control, audit logging, rate limiting, input validation, secure headers, HTTPS, and safe error handling.
Privacy: Comply with the Kenya Data Protection Act 2019. Protect student and personal data.

Deployment:
- PostgreSQL: Render PostgreSQL
- Backend: Render
- Frontend: Vercel

Required roles: administrator, headteacher, teacher, student, parent, accountant, support staff.

Student management.
Staff management.
Class and academic management.
Attendance management.
Examinations and results.
Fees management.
Timetable management.
Parent communication.
Dashboard and reports.
`;

function validBlueprint() {
  return {
    projectName: "School Management System",
    frontend: "React.js with Vite",
    backend: "Node.js with Express.js and RESTful APIs",
    database: "PostgreSQL",
    authentication: "Short-lived JWT access tokens, securely hashed rotating refresh tokens, bcryptjs",
    storage: "PostgreSQL database storage",
    databaseImplementation: "Node.js pg driver, raw parameterized SQL, no ORM",
    deployment: {
      frontend: "Vercel",
      backend: "Render",
      database: "Render PostgreSQL",
    },
    entities: [
      "users", "students", "parents", "teachers", "staff",
      "classes", "streams", "subjects", "academic_years",
      "terms", "class_assignments", "attendances",
      "examinations", "marks", "fee_structures", "payments",
      "timetables", "announcements", "refresh_tokens", "audit_logs",
    ],
    roles: [
      "administrator", "headteacher", "teacher", "student",
      "parent", "accountant", "support staff",
    ],
    platform: "Responsive web application only; no native mobile applications",
    capacity: "1,000 concurrent users with pagination, indexing, and efficient queries",
    security: "RBAC, audit logging, rate limiting, input validation, secure headers, HTTPS, safe error handling",
    privacy: "Kenya Data Protection Act 2019 compliance and protection of student and personal data",
    modules: [
      "Student management and admissions",
      "Staff management",
      "Class and academic management",
      "Attendance management",
      "Examinations and results",
      "Fees management and payments",
      "Timetable management",
      "Parent communication and announcements",
      "Dashboard and reports",
    ],
    estimatedFiles: 45,
  };
}

test("valid school management blueprint passes", () => {
  const result = validateArchitectureBlueprint(
    validBlueprint(),
    requirements
  );

  assert.equal(result.valid, true, JSON.stringify(result.issues));
});

test("PostgreSQL is required and MySQL is rejected", () => {
  const blueprint = validBlueprint();
  blueprint.database = "MySQL";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some((issue) => issue.includes("PostgreSQL"))
  );
});

test("SQLite is rejected when PostgreSQL is required", () => {
  const blueprint = validBlueprint();
  blueprint.database = "SQLite";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some((issue) => issue.includes("PostgreSQL"))
  );
});

test("all three deployment targets are enforced", () => {
  for (const [target, wrongValue] of [
    ["frontend", "Render"],
    ["backend", "Vercel"],
    ["database", "Neon PostgreSQL"],
  ]) {
    const blueprint = validBlueprint();
    blueprint.deployment[target] = wrongValue;

    const result = validateArchitectureBlueprint(blueprint, requirements);

    assert.equal(result.valid, false, `${target} mismatch should fail`);
  }
});

test("Render MySQL is rejected as the database deployment target", () => {
  const blueprint = validBlueprint();
  blueprint.deployment.database = "Render MySQL";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some((issue) => issue.includes("Database deployment"))
  );
});

test("missing required role is rejected", () => {
  const blueprint = validBlueprint();
  blueprint.roles = blueprint.roles.filter(
    (role) => role !== "headteacher"
  );

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("headteacher")));
});

test("missing required module is rejected", () => {
  const blueprint = validBlueprint();
  blueprint.modules = blueprint.modules.filter(
    (module) => !module.toLowerCase().includes("attendance")
  );

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("attendance")));
});

test("malformed blueprint is rejected", () => {
  const result = validateArchitectureBlueprint([], requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("JSON object")));
});

test("database implementation rejects an ORM", () => {
  const blueprint = validBlueprint();
  blueprint.databaseImplementation = "Node.js pg driver with Prisma ORM";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("no-ORM")));
});

test("database implementation requires raw parameterized SQL", () => {
  const blueprint = validBlueprint();
  blueprint.databaseImplementation = "Node.js pg driver with ORM";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("raw parameterized SQL")));
});

test("database implementation requires the Node.js pg driver", () => {
  const blueprint = validBlueprint();
  blueprint.databaseImplementation = "PostgreSQL with raw parameterized SQL and no ORM";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("Node.js pg")));
});

test("platform rejects native Android development when excluded", () => {
  const blueprint = validBlueprint();
  blueprint.platform = "Responsive web application and native Android app";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("native mobile")));
});

test("platform requires responsive web delivery", () => {
  const blueprint = validBlueprint();
  blueprint.platform = "Desktop application";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("responsive web")));
});

test("capacity rejects fewer than 1,000 concurrent users", () => {
  const blueprint = validBlueprint();
  blueprint.capacity = "500 concurrent users with pagination, indexing, and efficient queries";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("1,000 concurrent users")));
});

test("capacity requires pagination", () => {
  const blueprint = validBlueprint();
  blueprint.capacity = "1,000 concurrent users with indexing and efficient queries";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("pagination")));
});

test("capacity requires indexing and efficient queries", () => {
  const blueprint = validBlueprint();
  blueprint.capacity = "1,000 concurrent users with pagination";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("indexing")));
  assert.ok(result.issues.some((issue) => issue.includes("efficient queries")));
});

test("explicit project identity is preserved", () => {
  const blueprint = validBlueprint();

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, true);
});

test("a mismatched project identity is rejected", () => {
  const blueprint = validBlueprint();
  blueprint.projectName = "School Finance System";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("explicitly requested name")));
});

test("an assumed project identity is rejected when requirements specify a name", () => {
  const blueprint = validBlueprint();
  blueprint.projectName = "ASSUMED: Education Management Platform";

  const result = validateArchitectureBlueprint(blueprint, requirements);

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("explicitly requested name")));
});

test("unspecified project identity requires and accepts an ASSUMED name", () => {
  const blueprint = validBlueprint();
  blueprint.projectName = "ASSUMED: Education Management Platform";

  const result = validateArchitectureBlueprint(
    blueprint,
    requirements.replace(/^Project:.*$/m, "")
  );

  assert.equal(result.valid, true);
  assert.ok(result.warnings.some((warning) => warning.includes("projectName")));
});

test("unspecified project identity rejects an unmarked name", () => {
  const blueprint = validBlueprint();

  const result = validateArchitectureBlueprint(
    blueprint,
    requirements.replace(/^Project:.*$/m, "")
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes("ASSUMED:")));
});
