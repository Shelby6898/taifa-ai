const test = require("node:test");
const assert = require("node:assert/strict");

const {
  ARCHITECTURE_MARKER,
  resolvePlanArchitecture,
} = require("./planArchitecture");

const {
  validateArchitectureBlueprint,
} = require("./architectureBlueprintValidator");

const requirements = `
Project: School Management System.
Frontend: React.js with Vite.
Backend: Node.js with Express.js.
Database: PostgreSQL.
Database implementation: Node.js pg driver, raw parameterized SQL, no ORM.
Authentication: JWT access tokens, rotating refresh tokens, bcryptjs.
Platform: Responsive web application only; no native mobile applications.
Capacity: Support 1,000 concurrent users with pagination, indexing, and efficient queries.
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
    databaseImplementation: "Node.js pg driver, raw parameterized SQL, no ORM",
    authentication: "JWT access tokens, rotating refresh tokens, bcryptjs",
    storage: "PostgreSQL",
    platform: "Responsive web application only; no native mobile applications",
    capacity: "1,000 concurrent users with pagination, indexing, and efficient queries",
    security: "RBAC, audit logging, rate limiting, input validation, HTTPS",
    privacy: "Kenya Data Protection Act 2019",
    deployment: {
      frontend: "Vercel",
      backend: "Render",
      database: "Render PostgreSQL",
    },
    entities: ["users", "students", "teachers", "classes", "attendance", "payments"],
    roles: [
      "administrator",
      "headteacher",
      "teacher",
      "student",
      "parent",
      "accountant",
      "support staff",
    ],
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

function legacyDescription(blueprintJson) {
  return `${requirements}\n${ARCHITECTURE_MARKER}\n${blueprintJson}`;
}

test("valid persisted architecture is preferred and validated", () => {
  const blueprint = validBlueprint();

  const result = resolvePlanArchitecture({
    description: requirements,
    approvedArchitecture: blueprint,
  });

  assert.equal(result.success, true);
  assert.deepEqual(result.blueprint, blueprint);
  assert.equal(result.validation.valid, true);
});

test("valid legacy architecture is recovered from plan description", () => {
  const blueprint = validBlueprint();

  const result = resolvePlanArchitecture({
    description: legacyDescription(JSON.stringify(blueprint)),
  });

  assert.equal(result.success, true);
  assert.deepEqual(result.blueprint, blueprint);
  assert.equal(result.validation.valid, true);
});

test("legacy architecture with trailing commas is recovered", () => {
  const blueprint = validBlueprint();
  const json = JSON.stringify(blueprint).replace(
    '"estimatedFiles":45',
    '"estimatedFiles":45,'
  );

  const result = resolvePlanArchitecture({
    description: legacyDescription(json),
  });

  assert.equal(result.success, true);
  assert.equal(result.blueprint.estimatedFiles, 45);
});

test("malformed legacy architecture fails closed", () => {
  const result = resolvePlanArchitecture({
    description: legacyDescription('{"projectName":'),
  });

  assert.equal(result.success, false);
  assert.equal(result.action, "architecture_recovery_failed");
});

test("invalid persisted architecture cannot fall back to legacy data", () => {
  const validLegacy = JSON.stringify(validBlueprint());

  const result = resolvePlanArchitecture({
    description: legacyDescription(validLegacy),
    approvedArchitecture: false,
  });

  assert.equal(result.success, false);
  assert.equal(result.action, "architecture_recovery_failed");
});

test("invalid architecture fails blueprint validation", () => {
  const blueprint = validBlueprint();
  blueprint.database = "MySQL";

  const result = resolvePlanArchitecture({
    description: requirements,
    approvedArchitecture: blueprint,
  });

  assert.equal(result.success, false);
  assert.equal(result.action, "architecture_validation_failed");
  assert.ok(result.issues.length > 0);
});

test("human-supplied plans without architecture remain supported", () => {
  const description = "Create a simple static landing page.";

  const result = resolvePlanArchitecture({ description });

  assert.equal(result.success, true);
  assert.equal(result.blueprint, null);
  assert.equal(result.validation, null);
  assert.equal(result.requirementsText, description);
});

test("invalid plan input fails safely", () => {
  const result = resolvePlanArchitecture(null);

  assert.equal(result.success, false);
  assert.equal(result.action, "architecture_recovery_failed");
});
