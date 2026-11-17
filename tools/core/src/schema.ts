import { Ajv2020, type ValidateFunction } from "ajv/dist/2020.js";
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
  return (check.errors ?? []).map((error) => `${error.instancePath || "(root)"}: ${error.message}`);
}
