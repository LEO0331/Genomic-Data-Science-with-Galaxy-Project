import { readFileSync } from "node:fs";
import { POST } from "@/app/api/variants/summary/route";
import expected from "../fixtures/vcf/synthetic.expected.json";

function submit(name: string) {
  return POST(new Request("http://localhost/api/variants/summary", {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: readFileSync(`tests/fixtures/vcf/${name}`, "utf8")
  }));
}

describe("summary API scientific contract", () => {
  it("matches the independent golden summary for every supported classification", async () => {
    const response = await submit("synthetic.vcf");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ summary: expected.summary });
  });

  it("rejects partial input with counts and line diagnostics, not a partial summary", async () => {
    const response = await submit("malformed.vcf");
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body).not.toHaveProperty("summary");
    expect(body).toMatchObject({
      diagnostics: { inputRecords: 4, acceptedRecords: 1, rejectedRecords: 3, omittedIssues: 0,
        issues: [{ line: 3, code: "POSITION" }, { line: 4, code: "REF" }, { line: 5, code: "ALT" }]
      }
    });
  });
});
