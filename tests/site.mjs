import assert from "node:assert/strict";
import sharp from "sharp";
import { fetch, origin } from "./session.mjs";
const projectId = "home";
async function post(data, path = "site") {
  return fetch(origin + "/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, ...data }),
  });
}
async function save(data, status = 200, path = "site") {
  const res = await post(data, path);
  const body = await res.json();
  assert.equal(
    res.status,
    status,
    data.kind + " " + JSON.stringify(body).slice(0, 300),
  );
  return body.data;
}
const manage = (kind, resource, id, status = 200) =>
  save({ kind, resource, id }, status, "site/manage");
async function page(view) {
  const res = await fetch(origin + "/construction?view=" + view);
  assert.equal(res.status, 200);
  return (await res.text()).split("<script>self.__next_f")[0];
}
const totals = async () =>
  (await (await fetch(origin + "/api/dashboard/summary")).json()).data;
const before = await totals();
const date = "2020-04-10";
const stageData = {
  kind: "stage",
  name: "Roof framing",
  startDate: "2020-04-01",
  endDate: "2020-04-30",
  progress: "30",
  budget: "30000",
};
await save({ ...stageData, startDate: "2020-05-01" }, 400, "construction");
await save({ ...stageData, endDate: "" }, 400, "construction");
await save({ ...stageData, progress: "101" }, 400, "construction");
const stage = await save(stageData, 200, "construction");
const stageId = stage.id;
assert.equal(stage.status, "IN_PROGRESS");
assert.ok((await page("timeline")).includes("Overdue"));
const done = await save(
  { ...stageData, id: stageId, progress: 100 },
  200,
  "construction",
);
assert.equal(done.status, "COMPLETED");
assert.ok((await page("timeline")).includes("Progress history"));
const vendor = (name, role = "contractor") =>
  save({ kind: "vendor", name, role }, 200, "construction");
const oak = await vendor("Oak Works"),
  beam = await vendor("Beam Builders"),
  store = await vendor("Stone Store", "vendor");
const log = {
  kind: "log",
  stageId,
  date,
  activity: "Roof supports inspected",
  weather: "Cloudy",
  blockers: "Awaiting fixings",
};
await save({ ...log, date: "2021-02-29" }, 400);
await save({ ...log, stageId: "missing" }, 400);
await save({ ...log, projectId: "another" }, 400);
const entry = await save(log);
assert.ok(
  (await page("log&date=" + date + "&stage=" + stageId)).includes(log.activity),
);
assert.ok(!(await page("log&date=2020-04-09")).includes(log.activity));
await save({ ...log, id: entry.id, activity: "Roof supports fixed" });
await manage("archive", "log", entry.id);
await manage("restore", "log", entry.id);
assert.ok((await page("log")).includes("Roof supports fixed"));

const material = await save({
  kind: "material",
  name: "Cement",
  unit: "bags",
  minimum: "2",
});
const move = {
  kind: "move",
  date,
  stageId,
  materialId: material.id,
  quantity: "10.125",
  direction: "RECEIVED",
};
const delivered = await save(move);
const use = { ...move, quantity: "6.125", direction: "USED" };
await save({ ...use, date: "2020-04-09" }, 400);
await save({ ...use, quantity: "-1" }, 400);
assert.deepEqual(
  (await Promise.all([post(use), post(use)])).map((r) => r.status).sort(),
  [200, 400],
);
const more = await save({ ...use, quantity: "2.125" });
await manage("archive", "move", delivered.id, 400);
await manage("archive", "move", more.id);
await manage("restore", "move", more.id);
const inventory = await page("materials");
assert.ok(inventory.includes("Reorder") && inventory.includes("1.875"));
await save(
  {
    kind: "material",
    id: material.id,
    name: "Cement",
    unit: "kg",
    minimum: "2",
  },
  400,
);

const quote = {
  kind: "quote",
  date,
  scope: "Roof framing",
  amount: "4500",
  vendorId: oak.id,
  stageId,
};
await save({ ...quote, vendorId: store.id }, 400);
await save({ ...quote, validUntil: "2020-03-31" }, 400);
const expired = await save({
  ...quote,
  validUntil: "2020-04-12",
  amount: "2500",
});
await manage("award", "quote", expired.id, 400);
const first = await save(quote);
const second = await save({
  ...quote,
  scope: " Roof   FRAMING ",
  amount: "5750",
  vendorId: beam.id,
});
const comparison = await page("quotes");
assert.ok(
  comparison.includes("1,250 above lowest") && comparison.includes("Expired"),
);
await manage("award", "quote", first.id);
await manage("award", "quote", second.id, 400);
await manage("archive", "quote", first.id, 400);
await save({ ...quote, id: first.id, amount: "50" }, 400);
await save(
  { kind: "vendor", name: "Oak Works", role: "vendor", id: oak.id },
  400,
  "construction",
);
await manage("reopen", "quote", first.id);
await manage("award", "quote", second.id);
assert.ok((await page("quotes")).includes("Awarded to Beam Builders"));

const worker = {
  kind: "worker",
  name: "Ravi",
  trade: "Mason",
  dailyRate: "800.25",
};
const { id: workerId } = await save(worker);
const shift = {
  kind: "attendance",
  workerId,
  date,
  stageId,
  shift: "HALF",
  extra: "10",
};
const half = await save(shift);
await save(shift, 409);
await save({ ...shift, shift: "ABSENT", date: "2020-04-11" }, 400);
await save({ ...worker, id: workerId, dailyRate: "850" });
await save({ ...shift, shift: "FULL", extra: "", date: "2020-04-11" });
const wage = { kind: "wage", workerId, date, amount: "410.13", method: "CASH" };
await save({ ...wage, amount: 411 }, 400);
const payment = await save(wage);
await manage("archive", "attendance", half.id, 400);
await manage("archive", "wage", payment.id);
await manage("archive", "attendance", half.id);
await manage("restore", "wage", payment.id, 400);
await manage("restore", "attendance", half.id);
await manage("restore", "wage", payment.id);
await save({ ...wage, date: "2020-04-11", amount: 851 }, 400);
const labour = await page("labour");
assert.ok(
  labour.includes("1,260.13") &&
    labour.includes("410.13") &&
    labour.includes("850"),
);
assert.deepEqual(await totals(), before);

const sample = await sharp({
  create: { width: 150, height: 85, channels: 3, background: "#34908d" },
})
  .withMetadata()
  .png()
  .toBuffer();
async function upload(bytes, type, expected) {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    projectId,
    stageId,
    date,
    caption: "Framing inspection",
  }))
    form.append(key, value);
  form.set("photo", new Blob([bytes], { type }), "roof.png");
  const res = await fetch(origin + "/api/site/photos", {
    method: "POST",
    body: form,
  });
  const message = await res.json();
  assert.equal(res.status, expected, JSON.stringify(message));
  return message.data;
}
await upload(Buffer.from("invalid"), "image/png", 415);
await upload(sample, "image/jpeg", 415);
await upload(Buffer.alloc(8 * 1024 * 1024 + 20000), "image/png", 413);
const photo = await upload(sample, "image/png", 200);
const url = origin + "/api/site/photos?id=" + photo.id;
for (const suffix of ["", "&thumb=1"]) {
  const res = await fetch(url + suffix);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "image/jpeg");
  assert.match(res.headers.get("cache-control"), /no-store/);
  const info = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
  assert.equal(info.width, 150);
  assert.equal(info.exif, undefined);
}
assert.ok((await page("photos")).includes("Framing inspection"));
await manage("archive", "photo", photo.id);
assert.equal((await fetch(url)).status, 404);
await manage("restore", "photo", photo.id);
assert.equal((await fetch(url)).status, 200);
assert.ok(
  (await (await fetch(origin + "/admin")).text()).includes("/api/site/manage"),
);
console.log(
  "PASS: stage dates, progress, daily logs, concurrent stock, quote comparison and awards, attendance, wages, protected photos and restores",
);
