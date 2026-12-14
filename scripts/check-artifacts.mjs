import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function blobHash(bytes) {
  return createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
}

export function validateWorkflow(workflow) {
  if (workflow.a_galaxy_workflow !== "true" && workflow.a_galaxy_workflow !== true) throw new Error("Not a Galaxy workflow");
  const steps = workflow.steps;
  if (!steps || typeof steps !== "object" || Array.isArray(steps)) throw new Error("Invalid step map");
  const dependencies = new Map();
  let inputs = 0;
  let tools = 0;
  for (const [key, step] of Object.entries(steps)) {
    if (!Number.isSafeInteger(step.id) || step.id < 0 || String(step.id) !== key) throw new Error("Invalid step ID");
    if (step.type === "data_input") inputs++;
    else if (step.type === "tool") {
      tools++;
      if (typeof step.tool_id !== "string" || !step.tool_id || typeof step.tool_version !== "string" || !step.tool_version) {
        throw new Error(`Missing tool identity or version at step ${key}`);
      }
    } else throw new Error(`Unsupported step type at ${key}`);
    const parents = [];
    for (const connection of Object.values(step.input_connections ?? {}).flat()) {
      if (!connection || !Number.isSafeInteger(connection.id) || !Object.hasOwn(steps, String(connection.id))) {
        throw new Error(`Dangling input at step ${key}`);
      }
      const parent = steps[connection.id];
      const validOutput = parent.type === "data_input" ? connection.output_name === "output" :
        parent.outputs?.some(output => output.name === connection.output_name);
      if (!validOutput) throw new Error(`Unknown upstream output at step ${key}`);
      parents.push(String(connection.id));
    }
    dependencies.set(key, parents);
  }
  const visiting = new Set();
  const complete = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error(`Workflow cycle at step ${id}`);
    if (complete.has(id)) return;
    visiting.add(id);
    for (const parent of dependencies.get(id)) visit(parent);
    visiting.delete(id);
    complete.add(id);
  }
  for (const id of dependencies.keys()) visit(id);
  return { steps: complete.size, inputs, tools };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const manifest = JSON.parse(readFileSync("docs/artifact-manifest.json", "utf8"));
  if (manifest.algorithm !== "git-blob-sha1") throw new Error("Unknown checksum scheme");
  for (const artifact of manifest.artifacts) {
    const bytes = readFileSync(artifact.path);
    if (bytes.length !== artifact.bytes || blobHash(bytes) !== artifact.hash) throw new Error(`Artifact changed: ${artifact.path}`);
    if (artifact.sameAs && !bytes.equals(readFileSync(artifact.sameAs))) throw new Error(`Artifact copy differs: ${artifact.path}`);
  }
  for (const { path, steps, inputs, tools } of manifest.workflows) {
    const result = validateWorkflow(JSON.parse(readFileSync(path, "utf8")));
    if (result.steps !== steps || result.inputs !== inputs || result.tools !== tools) throw new Error(`Workflow shape changed: ${path}`);
  }
  console.log(`Verified ${manifest.artifacts.length} artifacts and ${manifest.workflows.length} workflow DAGs.`);
}
