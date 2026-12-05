// Node module hooks for dev scripts: load .ts by transpiling (handles parameter properties) and resolve extensionless imports.
import ts from "../node_modules/typescript/lib/typescript.js";
import fs from "node:fs/promises";
export async function resolve(s, c, n) {
  try {
    return await n(s, c);
  } catch (e) {
    if (/^\.{1,2}\//.test(s) && !/\.[cm]?[jt]s$/.test(s)) {
      try {
        return await n(s + ".ts", c);
      } catch {
        return n(s + "/index.ts", c);
      }
    }
    throw e;
  }
}
export async function load(url, c, n) {
  if (url.endsWith(".ts")) {
    const opts = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext };
    return { format: "module", shortCircuit: true, source: ts.transpileModule(await fs.readFile(new URL(url), "utf8"), { compilerOptions: opts }).outputText };
  }
  return n(url, c);
}
