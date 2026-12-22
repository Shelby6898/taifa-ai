const SQL_DATABASES = [
  "postgresql",
  "postgres",
  "mysql",
  "mariadb",
  "sqlite",
  "sql server",
  "mssql",
];

const NOSQL_DATABASES = [
  "mongodb",
  "mongo",
  "firestore",
  "dynamodb",
  "couchdb",
  "cassandra",
];

function normalizeDatabaseName(value) {
  return String(value || "").trim();
}

function normalizeDatabaseIdentity(database) {
  const name = normalizeDatabaseName(database).toLowerCase();

  if (name.includes("postgresql") || name.includes("postgres")) {
    return "postgresql";
  }

  if (name.includes("mysql") || name.includes("mariadb")) {
    return "mysql";
  }

  if (name.includes("sqlite")) {
    return "sqlite";
  }

  if (name.includes("mongodb") || name.includes("mongo")) {
    return "mongodb";
  }

  if (name.includes("firestore")) {
    return "firestore";
  }

  if (name.includes("dynamodb")) {
    return "dynamodb";
  }

  if (name.includes("couchdb")) {
    return "couchdb";
  }

  if (name.includes("cassandra")) {
    return "cassandra";
  }

  if (name.includes("sql server") || name.includes("mssql")) {
    return "sqlserver";
  }

  return "unknown";
}

function detectDatabaseFamily(database) {
  const name = normalizeDatabaseName(database).toLowerCase();

  if (SQL_DATABASES.some((db) => name.includes(db))) {
    return "sql";
  }

  if (NOSQL_DATABASES.some((db) => name.includes(db))) {
    return "nosql";
  }

  return "unknown";
}

function buildTerminology(database, family) {
  if (family === "sql") {
    return {
      database: database,
      family: "sql",

      schemaContainer: "table",
      schemaContainers: "tables",

      record: "row",
      records: "rows",

      field: "column",
      fields: "columns",

      relationship: "foreign key relationship",
      relationships: "foreign key relationships",

      persistence: "database",
      query: "SQL query",
      model: "model",
    };
  }

  if (family === "nosql") {
    return {
      database: database,
      family: "nosql",

      schemaContainer: "collection",
      schemaContainers: "collections",

      record: "document",
      records: "documents",

      field: "field",
      fields: "fields",

      relationship: "document relationship",
      relationships: "document relationships",

      persistence: "database",
      query: "database query",
      model: "document model",
    };
  }

  return {
    database: database,
    family: "unknown",

    schemaContainer: "data structure",
    schemaContainers: "data structures",

    record: "record",
    records: "records",

    field: "field",
    fields: "fields",

    relationship: "relationship",
    relationships: "relationships",

    persistence: "database",
    query: "database query",
    model: "data model",
  };
}

function normalizeEntities(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entity) => String(entity).trim())
    .filter(Boolean);
}

function normalizeArchitecture(raw) {
  if (!raw || typeof raw !== "object") {
    throw new Error("Architecture must be an object");
  }

  const database = normalizeDatabaseName(raw.database);
  if (!database) {
    throw new Error("Architecture must specify a database");
  }

  const family = detectDatabaseFamily(database);

  return {
    version: 1,

    projectName: raw.projectName || null,
    frontend: raw.frontend || null,
    backend: raw.backend || null,

    database,
    databaseIdentity: normalizeDatabaseIdentity(database),
    databaseFamily: family,
    databaseImplementation: raw.databaseImplementation || null,

    authentication: raw.authentication || null,
    storage: raw.storage || null,
    platform: raw.platform || null,
    capacity: raw.capacity || null,
    security: raw.security || null,
    privacy: raw.privacy || null,

    entities: normalizeEntities(
      Array.isArray(raw.entities) ? raw.entities : raw.collections
    ),
    roles: normalizeEntities(raw.roles),
    modules: normalizeEntities(raw.modules),

    deployment: raw.deployment || null,

    estimatedFiles: Number.isInteger(raw.estimatedFiles)
      ? raw.estimatedFiles
      : null,

    terminology: buildTerminology(database, family),
  };
}

function validateArchitectureContract(architecture, expectedDatabase) {
  const issues = [];

  if (!architecture || typeof architecture !== "object") {
    issues.push("Architecture is missing.");
    return issues;
  }

  if (!architecture.database) {
    issues.push("Architecture database is missing.");
  } else {
    const actualIdentity = normalizeDatabaseIdentity(architecture.database);

    if (architecture.databaseIdentity !== actualIdentity) {
      issues.push("Architecture database identity does not match its database name.");
    }

    if (expectedDatabase) {
      const expectedIdentity = normalizeDatabaseIdentity(expectedDatabase);

      if (
        expectedIdentity !== "unknown" &&
        actualIdentity !== expectedIdentity
      ) {
        issues.push(
          `Architecture database must preserve the required ${expectedDatabase} identity.`
        );
      }
    }
  }

  if (!["sql", "nosql", "unknown"].includes(architecture.databaseFamily)) {
    issues.push(
      `Invalid database family: ${architecture.databaseFamily}`
    );
  }

  if (!architecture.terminology) {
    issues.push("Architecture terminology is missing.");
  }

  if (!Array.isArray(architecture.entities)) {
    issues.push("Architecture entities must be an array.");
  }

  return issues;
}

function getArchitectureTerms(architecture) {
  if (!architecture) return null;

  if (architecture.terminology) {
    return architecture.terminology;
  }

  return buildTerminology(
    architecture.database,
    architecture.databaseFamily ||
      detectDatabaseFamily(architecture.database)
  );
}

module.exports = {
  SQL_DATABASES,
  NOSQL_DATABASES,
  detectDatabaseFamily,
  normalizeDatabaseIdentity,
  buildTerminology,
  normalizeArchitecture,
  getArchitectureTerms,
  validateArchitectureContract,
};
