import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  TARGET_MODEL,
  identifyDevice,
  inspectDevice,
} from "../src/device.js";

function targetDevice(overrides = {}) {
  return {
    productName: "GMMK 3 Pro HE",
    vendorId: 0x342d,
    productId: 0xe3da,
    opened: true,
    collections: [
      {
        usagePage: 0x0001,
        usage: 0x0006,
        inputReports: [],
        outputReports: [],
        featureReports: [],
        children: [
          {
            usagePage: 0xffff,
            usage: 0x0002,
            inputReports: [{ reportId: 0, items: [{ reportSize: 8, reportCount: 64 }] }],
            outputReports: [],
            featureReports: [{ reportId: 0, items: [{ reportSize: 8, reportCount: 64 }] }],
            children: [],
          },
        ],
      },
    ],
    ...overrides,
  };
}

test("mindhárom ismert célmodell USB-azonosítót felismeri", () => {
  for (const id of TARGET_MODEL.usbIds) {
    const identity = identifyDevice(id.vendorId, id.productId);
    assert.equal(identity.isTarget, true);
    assert.equal(identity.status, "exact-target");
  }
});

test("más HE modell nem számít pontos célmodellnek", () => {
  const identity = identifyDevice(0x342d, 0xe3db);
  assert.equal(identity.isTarget, false);
  assert.equal(identity.isGloriousHeFamily, true);
});

test("a teljes diagnosztika csak akkor kész, ha minden ellenőrzés sikerül", () => {
  const report = inspectDevice(targetDevice());
  assert.equal(report.readOnly, false);
  assert.equal(report.readyForNextStage, true);
  assert.equal(report.device.usbId, "342D:E3DA");
  assert.equal(report.checks.every((check) => check.ok), true);
});

test("hiányzó beállítási gyűjteménynél nem engedi a következő lépést", () => {
  const report = inspectDevice(targetDevice({ collections: [] }));
  assert.equal(report.readyForNextStage, false);
  assert.equal(report.checks.find((check) => check.id === "settings-collection").ok, false);
});

test("rossz feature report méretnél nem engedi a következő lépést", () => {
  const device = targetDevice();
  device.collections[0].children[0].featureReports[0].items[0].reportCount = 32;
  const report = inspectDevice(device);
  assert.equal(report.readyForNextStage, false);
  assert.equal(report.checks.find((check) => check.id === "feature-report-size").ok, false);
});

test("a diagnosztika nem tartalmaz sorozatszám mezőt", () => {
  const report = inspectDevice(targetDevice({ serialNumber: "nem-kerülhet-bele" }));
  assert.equal(JSON.stringify(report).includes("nem-kerülhet-bele"), false);
  assert.equal("serialNumber" in report.device, false);
});

test("csak egyetlen engedélyezett HID írási hívás van", async () => {
  const app = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
  const device = await readFile(new URL("../src/device.js", import.meta.url), "utf8");
  const protocol = await readFile(new URL("../src/protocol.js", import.meta.url), "utf8");

  assert.equal(app.match(/sendFeatureReport/g)?.length, 1);
  for (const source of [app, device, protocol]) {
    assert.equal(source.includes(".sendReport("), false);
    assert.equal(source.includes("receiveFeatureReport"), false);
  }
  assert.equal(device.includes("sendFeatureReport"), false);
  assert.equal(protocol.includes("sendFeatureReport"), false);
});

