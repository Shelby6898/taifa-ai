const { lenientJsonParse } = require("./lenientJsonParse");
const {
  validateArchitectureBlueprint,
} = require("./architectureBlueprintValidator");

const ARCHITECTURE_MARKER =
  "Agreed architecture (technology choices below are binding, not suggestions):";

function resolvePlanArchitecture(plan) {
  if (!plan || typeof plan !== "object" || typeof plan.description !== "string") {
    return {
      success: false,
      action: "architecture_recovery_failed",
      reason: "The plan or its description is invalid.",
    };
  }

  let blueprint = plan.approvedArchitecture ?? null;

  if (blueprint === null && plan.description.includes(ARCHITECTURE_MARKER)) {
    const match = plan.description.match(
      /Agreed architecture \(technology choices below are binding, not suggestions\):\s*(\{[\s\S]*\})/
    );

    if (!match) {
      return {
        success: false,
        action: "architecture_recovery_failed",
        reason: "The plan architecture marker was found, but its blueprint could not be recovered.",
      };
    }

    try {
      blueprint = lenientJsonParse(match[1]);
    } catch (err) {
      return {
        success: false,
        action: "architecture_recovery_failed",
        reason: "The plan architecture is malformed and cannot be recovered.",
      };
    }
  }

  if (
    blueprint !== null &&
    (typeof blueprint !== "object" || Array.isArray(blueprint))
  ) {
    return {
      success: false,
      action: "architecture_recovery_failed",
      reason: "The plan contains an invalid architecture object.",
    };
  }

  if (blueprint === null) {
    return {
      success: true,
      blueprint: null,
      validation: null,
      requirementsText: plan.description,
    };
  }

  const requirementsText = plan.description
    .split(ARCHITECTURE_MARKER)[0]
    .trim();

  const validation = validateArchitectureBlueprint(
    blueprint,
    requirementsText
  );

  if (!validation.valid) {
    return {
      success: false,
      action: "architecture_validation_failed",
      reason: "The plan architecture failed validation.",
      issues: validation.issues,
      warnings: validation.warnings,
    };
  }

  return {
    success: true,
    blueprint,
    validation,
    requirementsText,
  };
}

module.exports = {
  ARCHITECTURE_MARKER,
  resolvePlanArchitecture,
};
