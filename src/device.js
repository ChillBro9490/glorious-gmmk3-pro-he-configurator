export const TARGET_MODEL = Object.freeze({
  name: "Glorious GMMK 3 Pro HE 65% Wired (ANSI)",
  protocol: "he",
  settingsUsagePage: 0xffff,
  settingsUsage: 0x02,
  settingsReportId: 0,
  expectedFeatureReportBytes: 64,
  usbIds: Object.freeze([
    Object.freeze({ vendorId: 0x342d, productId: 0xe3da }),
    Object.freeze({ vendorId: 0x3794, productId: 0xb310 }),
    Object.freeze({ vendorId: 0x3794, productId: 0xb300 }),
  ]),
});

export const GLORIOUS_VENDOR_IDS = Object.freeze([0x320f, 0x342d, 0x3794]);

const HE_RANGES = Object.freeze([
  Object.freeze({ vendorId: 0x342d, first: 0xe3d7, last: 0xe3f4 }),
  Object.freeze({ vendorId: 0x3794, first: 0xb300, last: 0xb33b }),
]);

export function hex(value, width = 4) {
  if (!Number.isInteger(value) || value < 0) return "ismeretlen";
  return `0x${value.toString(16).toUpperCase().padStart(width, "0")}`;
}

export function usbId(vendorId, productId) {
  return `${hex(vendorId).slice(2)}:${hex(productId).slice(2)}`;
}

export function identifyDevice(vendorId, productId) {
  const exact = TARGET_MODEL.usbIds.some(
    (id) => id.vendorId === vendorId && id.productId === productId,
  );
  if (exact) {
    return {
      status: "exact-target",
      label: TARGET_MODEL.name,
      isTarget: true,
      isGloriousHeFamily: true,
    };
  }

  const heFamily = HE_RANGES.some(
    (range) =>
      range.vendorId === vendorId &&
      productId >= range.first &&
      productId <= range.last,
  );
  if (heFamily) {
    return {
      status: "he-family",
      label: "Glorious GMMK 3 HE / Pro HE család (nem a pontos célmodell)",
      isTarget: false,
      isGloriousHeFamily: true,
    };
  }

  if (GLORIOUS_VENDOR_IDS.includes(vendorId)) {
    return {
      status: "glorious-other",
      label: "Egyéb Glorious USB-eszköz",
      isTarget: false,
      isGloriousHeFamily: false,
    };
  }

  return {
    status: "unknown",
    label: "Ismeretlen USB-eszköz",
    isTarget: false,
    isGloriousHeFamily: false,
  };
}

function reportBytes(report) {
  const bits = (report?.items ?? []).reduce(
    (sum, item) => sum + (item.reportSize ?? 0) * (item.reportCount ?? 0),
    0,
  );
  return Math.ceil(bits / 8);
}

function summarizeReports(reports = []) {
  return reports.map((report) => ({
    reportId: report.reportId ?? 0,
    bytes: reportBytes(report),
    itemCount: report.items?.length ?? 0,
  }));
}

export function summarizeCollection(collection) {
  return {
    usagePage: collection.usagePage,
    usage: collection.usage,
    inputReports: summarizeReports(collection.inputReports),
    outputReports: summarizeReports(collection.outputReports),
    featureReports: summarizeReports(collection.featureReports),
    children: (collection.children ?? []).map(summarizeCollection),
  };
}

export function findCollection(collections, usagePage, usage) {
  for (const collection of collections ?? []) {
    if (collection.usagePage === usagePage && collection.usage === usage) {
      return collection;
    }
    const nested = findCollection(collection.children, usagePage, usage);
    if (nested) return nested;
  }
  return null;
}

export function inspectDevice(device) {
  const identity = identifyDevice(device.vendorId, device.productId);
  const settingsCollection = findCollection(
    device.collections,
    TARGET_MODEL.settingsUsagePage,
    TARGET_MODEL.settingsUsage,
  );
  const featureReport = settingsCollection?.featureReports?.find(
    (report) => (report.reportId ?? 0) === TARGET_MODEL.settingsReportId,
  );
  const featureReportBytes = featureReport ? reportBytes(featureReport) : null;

  const checks = [
    {
      id: "exact-model",
      label: "Pontos célmodell USB-azonosítója",
      ok: identity.isTarget,
      detail: usbId(device.vendorId, device.productId),
    },
    {
      id: "settings-collection",
      label: "HE beállítási HID gyűjtemény (0xFFFF / 0x02)",
      ok: Boolean(settingsCollection),
      detail: settingsCollection ? "megtalálva" : "nem található",
    },
    {
      id: "feature-report",
      label: "0-s feature report",
      ok: Boolean(featureReport),
      detail: featureReport ? `${featureReportBytes} bájt` : "nem található",
    },
    {
      id: "feature-report-size",
      label: "Várt 64 bájtos feature report",
      ok: featureReportBytes === TARGET_MODEL.expectedFeatureReportBytes,
      detail:
        featureReportBytes === null
          ? "nem mérhető"
          : `${featureReportBytes} / ${TARGET_MODEL.expectedFeatureReportBytes} bájt`,
    },
  ];

  return {
    generatedAt: new Date().toISOString(),
    readOnly: false,
    writeTest: "profile-1-polling-8000hz-once",
    device: {
      productName: device.productName || null,
      vendorId: device.vendorId,
      productId: device.productId,
      usbId: usbId(device.vendorId, device.productId),
      opened: Boolean(device.opened),
    },
    identity,
    checks,
    readyForNextStage: checks.every((check) => check.ok),
    collections: (device.collections ?? []).map(summarizeCollection),
  };
}

