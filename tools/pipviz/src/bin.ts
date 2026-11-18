import { run, USAGE, UsageError } from "./pipviz.ts";

run(process.argv.slice(2), console.log).then(
  (code) => {
    if (code >= 0) process.exit(code);
  },
  (error: unknown) => {
    console.error(error instanceof UsageError ? `${error.message}\n\n${USAGE}` : error);
    process.exit(2);
  },
);
