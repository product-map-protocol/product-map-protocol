import { Ajv2020, type ErrorObject, type ValidateFunction } from "ajv/dist/2020.js";
import spec from "../../../schema/v0.1/spec.schema.json" with { type: "json" };
import claims from "../../../schema/v0.1/claims.schema.json" with { type: "json" };
import observations from "../../../schema/v0.1/observations.schema.json" with { type: "json" };

export type FileKind = "spec" | "claims" | "observations";

const ajv = new Ajv2020({ allErrors: true, strict: false, validateFormats: false });
ajv.addSchema(spec, "spec.schema.json");
ajv.addSchema(claims, "claims.schema.json");
ajv.addSchema(observations, "observations.schema.json");

const validators: Record<FileKind, ValidateFunction> = {
  spec: ajv.getSchema("spec.schema.json")!,
  claims: ajv.getSchema("claims.schema.json")!,
  observations: ajv.getSchema("observations.schema.json")!,
};

export function validate(kind: FileKind, data: unknown): string[] {
  const check = validators[kind];
  if (check(data)) return [];
  return (check.errors ?? []).filter((error) => error.keyword !== "if").map(describe);
}

function describe(error: ErrorObject): string {
  const at = error.instancePath || "(root)";
  const key = error.params.additionalProperty ?? error.params.unevaluatedProperty;
  if (key !== undefined) return `${at}: unknown key '${key}'`;
  if (error.keyword === "const") return `${at}: must be ${JSON.stringify(error.params.allowedValue)}`;
  if (error.keyword === "propertyNames") return `${at}: '${error.params.propertyName}' isn't allowed as a key here`;
  return `${at}: ${error.message}`;
}
