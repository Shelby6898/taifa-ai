const { normalizeArchitecture, validateArchitectureContract } = require("./architectureContract");

const REQUIRED_FIELDS = [
  "projectName",
  "frontend",
  "backend",
  "database",
  "authentication",
  "databaseImplementation",
  "storage",
  "platform",
  "capacity",
  "security",
  "privacy",
  "deployment",
  "entities",
  "roles",
  "modules",
  "estimatedFiles",
];

const DEPLOYMENT_TARGETS = ["frontend", "backend", "database"];

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function containsAny(text, terms) {
  return terms.some((term) => text.includes(term));
}

function validateArchitectureBlueprint(blueprint, requirementsText = "") {
  const issues = [];
  const warnings = [];

  if (
    !blueprint ||
    typeof blueprint !== "object" ||
    Array.isArray(blueprint)
  ) {
    return {
      valid: false,
      issues: ["Blueprint must be a JSON object."],
      warnings,
    };
  }

  for (const field of REQUIRED_FIELDS) {
    if (!(field in blueprint)) {
      issues.push(`Missing required blueprint field: ${field}.`);
    }
  }

  for (const field of [
    "projectName",
    "frontend",
    "backend",
    "database",
    "authentication",
    "databaseImplementation",
    "storage",
    "platform",
    "capacity",
    "security",
    "privacy",
  ]) {
    if (
      field in blueprint &&
      !isNonEmptyString(blueprint[field])
    ) {
      issues.push(`${field} must be a non-empty string.`);
    }
  }

  if (
    blueprint.deployment &&
    (
      typeof blueprint.deployment !== "object" ||
      Array.isArray(blueprint.deployment)
    )
  ) {
    issues.push("Deployment must be an object with separate targets.");
  } else if (blueprint.deployment) {
    for (const target of DEPLOYMENT_TARGETS) {
      if (!isNonEmptyString(blueprint.deployment[target])) {
        issues.push(
          `Deployment target '${target}' must be a non-empty string.`
        );
      }
    }
  }

  for (const field of ["entities", "roles", "modules"]) {
    if (!Array.isArray(blueprint[field])) {
      issues.push(`${field} must be an array.`);
      continue;
    }

    if (
      blueprint[field].some(
        (item) => !isNonEmptyString(item)
      )
    ) {
      issues.push(`${field} must contain only non-empty strings.`);
    }

    if (field !== "roles" && blueprint[field].length === 0) {
      issues.push(`${field} must contain at least one item.`);
    }
  }

  if (
    "estimatedFiles" in blueprint &&
    (!Number.isInteger(blueprint.estimatedFiles) ||
      blueprint.estimatedFiles < 1)
  ) {
    issues.push("estimatedFiles must be a positive JSON integer.");
  }

  const text = String(requirementsText || "").toLowerCase();

  const explicitProjectMatch = String(requirementsText || "").match(
    /^\s*project\s*:\s*(.+?)\s*\.?\s*$/im
  );

  if (explicitProjectMatch) {
    const requiredProjectName = explicitProjectMatch[1]
      .trim()
      .replace(/[.\s]+$/, "")
      .toLowerCase();

    const actualProjectName = String(blueprint.projectName || "")
      .trim()
      .replace(/[.\s]+$/, "")
      .toLowerCase();

    if (actualProjectName !== requiredProjectName) {
      issues.push(
        `Project identity must preserve the explicitly requested name: ${explicitProjectMatch[1].trim()}.`
      );
    }
  }
  if (
    !explicitProjectMatch &&
    isNonEmptyString(blueprint.projectName) &&
    !blueprint.projectName.trim().toUpperCase().startsWith("ASSUMED:")
  ) {
    issues.push(
      "Project name must be marked ASSUMED: when the requirements do not specify one."
    );
  }

  const database = String(blueprint.database || "").toLowerCase();

  if (database) {
    try {
      const normalizedArchitecture = normalizeArchitecture(blueprint);
      const expectedDatabaseMatch = String(requirementsText || "").match(
        /^\s*database\s*:\s*(.+?)\s*$/im
      );
      const expectedDatabase = expectedDatabaseMatch
        ? expectedDatabaseMatch[1].trim().replace(/[.]$/, "")
        : undefined;

      issues.push(
        ...validateArchitectureContract(
          normalizedArchitecture,
          expectedDatabase
        )
      );
    } catch (err) {
      issues.push(`Database architecture contract failed: ${err.message}`);
    }
  }
  const frontend = String(blueprint.frontend || "").toLowerCase();
  const backend = String(blueprint.backend || "").toLowerCase();
  const platform = String(blueprint.platform || "").toLowerCase();
  const authentication = String(
    blueprint.authentication || ""
  ).toLowerCase();

  const databaseImplementation = String(
    blueprint.databaseImplementation || ""
  ).toLowerCase();

  if (text) {
    if (
      containsAny(text, ["postgresql", "postgres"]) &&
      !containsAny(database, ["postgresql", "postgres"])
    ) {
      issues.push("Blueprint database does not preserve the required PostgreSQL identity.");
    }

    if (
      text.includes("react") &&
      !frontend.includes("react")
    ) {
      issues.push("Blueprint frontend does not preserve the required React technology.");
    }

    if (
      text.includes("vite") &&
      !frontend.includes("vite")
    ) {
      issues.push("Blueprint frontend does not preserve the required Vite tooling.");
    }

    if (
      text.includes("express") &&
      !backend.includes("express")
    ) {
      issues.push("Blueprint backend does not preserve the required Express technology.");
    }

    if (
      text.includes("responsive web application only") &&
      !(
        platform.includes("responsive") &&
        platform.includes("web")
      )
    ) {
      issues.push("Platform must preserve the responsive web application requirement.");
    }

    const platformWithoutExclusions = platform
      .replace(/no native mobile applications?/g, "")
      .replace(/no native mobile apps?/g, "");

    if (
      containsAny(text, ["no native mobile applications", "no native mobile apps"]) &&
      containsAny(platformWithoutExclusions, ["native android", "native ios", "native mobile app"])
    ) {
      issues.push("Platform must not introduce native mobile applications.");
    }

    const requestedConcurrency = text.match(
      /(\d[\d,]*)\s+concurrent users/
    );

    const capacity = String(blueprint.capacity || "").toLowerCase();
    const actualConcurrency = capacity.match(
      /(\d[\d,]*)\s+concurrent users/
    );

    if (requestedConcurrency) {
      const requiredCount = Number(requestedConcurrency[1].replace(/,/g, ""));
      const actualCount = actualConcurrency
        ? Number(actualConcurrency[1].replace(/,/g, ""))
        : 0;

      if (actualCount < requiredCount) {
        issues.push(
          `Capacity must preserve support for at least ${requiredCount.toLocaleString("en-US")} concurrent users.`
        );
      }
    }

    for (const measure of ["pagination", "indexing", "efficient queries"]) {
      if (text.includes(measure) && !capacity.includes(measure)) {
        issues.push(`Capacity must preserve the required ${measure} strategy.`);
      }
    }

    if (
      containsAny(text, ["node.js pg", "node pg", "pg library"]) &&
      !containsAny(databaseImplementation, ["node.js pg", "node pg", "pg driver", "pg library"])
    ) {
      issues.push("Database implementation must preserve the required Node.js pg driver.");
    }

    if (
      text.includes("raw parameterized sql") &&
      !(
        databaseImplementation.includes("raw") &&
        databaseImplementation.includes("parameterized") &&
        databaseImplementation.includes("sql")
      )
    ) {
      issues.push("Database implementation must use raw parameterized SQL.");
    }

    if (
      text.includes("do not use an orm") &&
      !containsAny(databaseImplementation, ["no orm", "without orm", "orm prohibited"])
    ) {
      issues.push("Database implementation must explicitly preserve the no-ORM requirement.");
    }

    if (
      text.includes("bcryptjs") &&
      !authentication.includes("bcryptjs")
    ) {
      issues.push("Blueprint authentication does not preserve bcryptjs.");
    }

    if (
      text.includes("rotating refresh tokens") &&
      !authentication.includes("refresh")
    ) {
      issues.push("Blueprint authentication omits the required refresh-token mechanism.");
    }

    const deploymentText = DEPLOYMENT_TARGETS
      .map((target) =>
        String(blueprint.deployment?.[target] || "").toLowerCase()
      );

    if (
      (/frontend\s*:\s*vercel/.test(text) || text.includes("frontend deployed on vercel")) &&
      !deploymentText[0].includes("vercel")
    ) {
      issues.push("Frontend deployment must preserve the required Vercel target.");
    }

    if (
      text.includes("backend: render") &&
      !deploymentText[1].includes("render")
    ) {
      issues.push("Backend deployment must preserve the required Render target.");
    }

    if (
      text.includes("postgresql: render") &&
      (
        !deploymentText[2].includes("render") ||
        !containsAny(deploymentText[2], ["postgresql", "postgres"])
      )
    ) {
      issues.push("Database deployment must preserve the required Render target.");
    }

    const requestedRoles = [
      "admin",
      "headteacher",
      "teacher",
      "student",
      "parent",
      "accountant",
      "support",
    ];

    const actualRoles = Array.isArray(blueprint.roles)
      ? blueprint.roles.map((role) => String(role).toLowerCase())
      : [];

    for (const role of requestedRoles) {
      if (
        text.includes(role) &&
        !actualRoles.some((actual) => actual.includes(role))
      ) {
        issues.push(`Blueprint omits the required role: ${role}.`);
      }
    }

    const requestedModules = [
      ["student management", ["student", "admission"]],
      ["staff management", ["staff", "teacher"]],
      ["class and academic management", ["class", "subject", "term"]],
      ["attendance management", ["attendance"]],
      ["examinations and results", ["exam", "mark", "result", "report card"]],
      ["fees management", ["fee", "payment", "receipt"]],
      ["timetable management", ["timetable"]],
      ["parent communication", ["parent", "announcement", "communication"]],
      ["dashboard and reports", ["dashboard", "report"]],
    ];

    const actualModules = Array.isArray(blueprint.modules)
      ? blueprint.modules.map((module) => String(module).toLowerCase())
      : [];

    for (const [label, terms] of requestedModules) {
      if (
        text.includes(label) &&
        !actualModules.some((module) =>
          containsAny(module, terms)
        )
      ) {
        issues.push(`Blueprint may be missing the required module: ${label}.`);
      }
    }

    if (
      text.includes("parameterized") &&
      !containsAny(database, ["postgres", "postgresql"])
    ) {
      warnings.push(
        "Confirm that the selected database supports the requested parameterized SQL approach."
      );
    }
  }

  const assumptionFields = [
    "projectName",
    "frontend",
    "backend",
    "database",
    "authentication",
    "storage",
    ...DEPLOYMENT_TARGETS.map((target) =>
      `deployment.${target}`
    ),
  ];

  for (const field of assumptionFields) {
    const value = field.startsWith("deployment.")
      ? blueprint.deployment?.[field.split(".")[1]]
      : blueprint[field];

    if (
      isNonEmptyString(value) &&
      value.trim().toUpperCase().startsWith("ASSUMED:")
    ) {
      warnings.push(`${field} is an assumption and needs user confirmation.`);
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    warnings,
  };
}

module.exports = {
  validateArchitectureBlueprint,
};
