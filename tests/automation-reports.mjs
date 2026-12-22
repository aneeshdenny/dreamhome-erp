import assert from "node:assert/strict";
import { fetch, origin } from "./session.mjs";
const res = await fetch(origin + "/automation?view=reports");
const source = (await res.text()).split("<script>self.__next_f")[0];
assert.equal(res.status, 200);
const files = Array.from(
  source.matchAll(/href="(\/api\/automation\/reports\?id=[^"]+)"/g),
);
assert.ok(files.length >= 2);
for (const [, url] of files) {
  const download = await fetch(origin + url);
  assert.equal(download.status, 200);
  assert.match(download.headers.get("cache-control"), /no-store/);
  const filename = download.headers.get("content-disposition");
  const signature = Buffer.from(await download.arrayBuffer())
    .subarray(0, 2)
    .toString();
  assert.equal(signature, filename.includes("pdf") ? "%P" : "PK");
}
assert.equal(
  (await fetch(origin + "/api/automation/reports?id=missing")).status,
  404,
);
console.log("PASS: authenticated report archive and file downloads");
