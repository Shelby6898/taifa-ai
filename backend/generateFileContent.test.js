const assert = require("assert");
const { test } = require("node:test");
const { buildBlueprintPrompt } = require("./generateFileContent");

const schoolRequirements = `
Build a school management system.
Frontend: React with Vite.
Backend: Node.js with Express.
Database: PostgreSQL using raw parameterized SQL through pg, no ORM.
Authentication: JWT with short-lived access tokens and hashed rotating refresh tokens.
Password hashing: bcryptjs.
Deployment: Frontend on Vercel, backend and PostgreSQL on Render.
Responsive web application only.
Roles: admin, headteacher, teacher, student, parent, accountant, support.
Modules: admissions, staff, classes, streams, subjects, attendance, exams, marks,
report cards, fees, payments, receipts, timetables, parent communication,
dashboards and reports.
`;

test("blueprint prompt defines the complete structured JSON contract", () => {
  const prompt = buildBlueprintPrompt(schoolRequirements);

  for (const field of [
    "projectName",
    "frontend",
    "backend",
    "database",
    "authentication",
    "storage",
    "deployment",
    "entities",
    "roles",
    "modules",
    "estimatedFiles",
  ]) {
    assert.ok(prompt.includes(`"${field}"`), `Missing field: ${field}`);
  }
});

test("blueprint prompt preserves exact requested technology and security details", () => {
  const prompt = buildBlueprintPrompt(schoolRequirements);

  for (const requirement of [
    "React with Vite",
    "Node.js with Express",
    "PostgreSQL",
    "raw parameterized SQL through pg, no ORM",
    "JWT with short-lived access tokens and hashed rotating refresh tokens",
    "bcryptjs",
    "Vercel",
    "Render",
  ]) {
    assert.ok(prompt.includes(requirement), `Missing requirement: ${requirement}`);
  }
});

test("blueprint prompt requires separate deployment targets", () => {
  const prompt = buildBlueprintPrompt(schoolRequirements);

  for (const target of ["frontend", "backend", "database"]) {
    assert.ok(
      prompt.includes(`"${target}":`),
      `Missing deployment target: ${target}`
    );
  }

  assert.match(prompt, /deployment object must contain exactly frontend, backend, and database/i);
});

test("blueprint prompt requires complete domain entities, roles and modules", () => {
  const prompt = buildBlueprintPrompt(schoolRequirements);

  assert.match(prompt, /domain entities/i);
  assert.match(prompt, /every user role explicitly required/i);
  assert.match(prompt, /all major functional requirements/i);
  assert.match(prompt, /do not omit a required module/i);
});

test("blueprint prompt marks unspecified technical and hosting choices as assumptions", () => {
  const prompt = buildBlueprintPrompt(schoolRequirements);

  assert.match(prompt, /ASSUMED:/);
  assert.match(prompt, /do not silently invent/i);
  assert.match(prompt, /unspecified provider or technical choice/i);
});

test("blueprint prompt requires estimatedFiles to be a JSON integer", () => {
  const prompt = buildBlueprintPrompt(schoolRequirements);

  assert.match(prompt, /"estimatedFiles": 25/);
  assert.match(prompt, /estimatedFiles must be a JSON integer/i);
});
