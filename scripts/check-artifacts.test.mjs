import assert from "node:assert/strict";
import test from "node:test";
import { blobHash, validateWorkflow } from "./check-artifacts.mjs";

const workflow = () => ({
  a_galaxy_workflow: true,
  steps: {
    0: { id: 0, type: "data_input", input_connections: {} },
    1: { id: 1, type: "tool", tool_id: "tool", tool_version: "1", outputs: [{ name: "out" }], input_connections: { input: { id: 0, output_name: "output" } } }
  }
});

test("Git blob checksum uses the Git object header", () => {
  assert.equal(blobHash(Buffer.alloc(0)), "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391");
  assert.notEqual(blobHash(Buffer.from("a")), blobHash(Buffer.from("b")));
});

test("workflow graph validation handles valid, dangling, versionless and cyclic edges", () => {
  assert.deepEqual(validateWorkflow(workflow()), { steps: 2, inputs: 1, tools: 1 });
  const dangling = workflow();
  dangling.steps[1].input_connections.input.id = 9;
  assert.throws(() => validateWorkflow(dangling), /Dangling/);
  const output = workflow();
  output.steps[1].input_connections.input.output_name = "missing";
  assert.throws(() => validateWorkflow(output), /Unknown upstream output/);
  const version = workflow();
  version.steps[1].tool_version = "";
  assert.throws(() => validateWorkflow(version), /Missing tool/);
  const cyclic = workflow();
  cyclic.steps[0].input_connections = { input: { id: 1, output_name: "out" } };
  assert.throws(() => validateWorkflow(cyclic), /cycle/);
});
