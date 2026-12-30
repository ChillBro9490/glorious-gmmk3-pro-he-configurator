import {
  GLORIOUS_VENDOR_IDS,
  TARGET_MODEL,
  hex,
  inspectDevice,
} from "./device.js";
import { frameChecksumIsValid, pollingFrame } from "./protocol.js";

const APP_VERSION = "0.2.0";

const elements = {
  connectExact: document.querySelector("#connect-exact"),
  connectBroad: document.querySelector("#connect-broad"),
  disconnect: document.querySelector("#disconnect"),
  copyReport: document.querySelector("#copy-report"),
  downloadReport: document.querySelector("#download-report"),
  status: document.querySelector("#status"),
  deviceDetails: document.querySelector("#device-details"),
  checks: document.querySelector("#checks"),
  report: document.querySelector("#report"),
  events: document.querySelector("#events"),
  pollingTest: document.querySelector("#polling-test"),
  pollingStatus: document.querySelector("#polling-status"),
  updateBanner: document.querySelector("#update-banner"),
  updateNow: document.querySelector("#update-now"),
};

let currentDevice = null;
let currentReport = null;
let eventCount = 0;
let operationInProgress = false;
let pollingTestAttempted = false;

function setStatus(message, kind = "") {
  elements.status.textContent = message;
  elements.status.className = `status ${kind}`.trim();
}

function setConnectedUi(connected) {
  elements.disconnect.disabled = !connected || operationInProgress;
  elements.copyReport.disabled = !connected || operationInProgress;
  elements.downloadReport.disabled = !connected || operationInProgress;
  elements.connectExact.disabled = operationInProgress;
  elements.connectBroad.disabled = operationInProgress;
  elements.pollingTest.disabled =
    operationInProgress ||
    pollingTestAttempted ||
    !connected ||
    !currentReport?.readyForNextStage ||
    currentReport?.device.usbId !== "342D:E3DA";
}

function detailRow(label, value) {
  const wrapper = document.createElement("div");
  const term = document.createElement("dt");
  const description = document.createElement("dd");
  term.textContent = label;
  description.textContent = value;
  wrapper.append(term, description);
  return wrapper;
}

function renderReport(report) {
  currentReport = report;
  elements.deviceDetails.replaceChildren(
    detailRow("Felismerés", report.identity.label),
    detailRow("USB-név", report.device.productName || "nincs megadva"),
    detailRow("USB-azonosító", report.device.usbId),
    detailRow("Vendor ID", hex(report.device.vendorId)),
    detailRow("Product ID", hex(report.device.productId)),
    detailRow("Megnyitva", report.device.opened ? "igen" : "nem"),
    detailRow(
      "Következő fejlesztési lépés",
      report.readyForNextStage ? "előkészíthető" : "még nem",
    ),
  );

  elements.checks.replaceChildren(
    ...report.checks.map((check) => {
      const item = document.createElement("li");
      item.className = check.ok ? "pass" : "fail";
      const label = document.createElement("span");
      label.textContent = `${check.ok ? "✓" : "✕"} ${check.label}`;
      const detail = document.createElement("small");
      detail.textContent = check.detail;
      item.append(label, detail);
      return item;
    }),
  );

  elements.report.textContent = JSON.stringify(report, null, 2);
}

function resetUi() {
  currentDevice = null;
  currentReport = null;
  eventCount = 0;
  elements.deviceDetails.replaceChildren(detailRow("Állapot", "Nincs eszköz"));
  elements.checks.innerHTML = '<li class="pending">Csatlakozás után jelennek meg.</li>';
  elements.report.textContent = "Még nincs jelentés.";
  elements.events.innerHTML = "<li>Még nincs esemény.</li>";
  elements.pollingStatus.textContent = "Előbb csatlakoztasd a billentyűzetet.";
  elements.pollingStatus.className = "status";
  setConnectedUi(false);
}

function addEvent(message) {
  if (eventCount === 0) elements.events.replaceChildren();
  eventCount += 1;
  const item = document.createElement("li");
  item.textContent = `${new Date().toLocaleTimeString("hu-HU")} — ${message}`;
  elements.events.prepend(item);
  while (elements.events.children.length > 30) {
    elements.events.lastElementChild.remove();
  }
}

function onInputReport(event) {
  if (event.device !== currentDevice) return;
  // Privacy: a nyers bájtokat nem jelenítjük meg, mert billentyű- vagy
  // travel-információt is tartalmazhatnak.
  addEvent(`Input report ${event.reportId}: ${event.data.byteLength} bájt`);
}

async function disconnect(message = "Lekapcsolva.") {
  if (operationInProgress) return;
  operationInProgress = true;
  setConnectedUi(Boolean(currentDevice));
  try {
    const device = currentDevice;
    if (device) {
      device.removeEventListener("inputreport", onInputReport);
      if (device.opened) {
        try {
          await device.close();
        } catch {
          // A fizikai leválasztás már bezárhatta az eszközt.
        }
      }
    }
    resetUi();
    setStatus(message, "ok");
  } finally {
    operationInProgress = false;
    setConnectedUi(Boolean(currentDevice));
  }
}

async function connect(filters) {
  if (operationInProgress) return;
  if (!("hid" in navigator)) {
    setStatus(
      "Ez a böngésző nem támogatja a WebHID-et. Használj Brave-et, Chrome-ot vagy Edge-et számítógépen.",
      "error",
    );
    return;
  }

  operationInProgress = true;
  setConnectedUi(Boolean(currentDevice));
  let candidate = null;
  try {
    setStatus("Válaszd ki a billentyűzetet a böngésző ablakában…");
    const devices = await navigator.hid.requestDevice({ filters });
    if (!devices.length) {
      setStatus("Nem választottál eszközt.", "error");
      return;
    }

    [candidate] = devices;
    if (!candidate.opened) await candidate.open();

    if (currentDevice && currentDevice !== candidate) {
      currentDevice.removeEventListener("inputreport", onInputReport);
      if (currentDevice.opened) {
        try {
          await currentDevice.close();
        } catch {
          // Az előző eszköz már lekapcsolódhatott.
        }
      }
    }

    currentDevice = candidate;
    candidate.removeEventListener("inputreport", onInputReport);
    candidate.addEventListener("inputreport", onInputReport);
    eventCount = 0;
    elements.events.innerHTML = "<li>Még nincs esemény.</li>";

    const report = inspectDevice(candidate);
    renderReport(report);

    if (report.readyForNextStage) {
      setStatus(
        "Siker: az USB-azonosító alapján ez a célmodell, és a beállítási felülete is rendben van. A polling teszt engedélyezve.",
        "ok",
      );
    } else if (report.identity.isGloriousHeFamily) {
      setStatus(
        "Glorious HE eszközt találtam, de nem minden ellenőrzés sikerült. Küldd el a diagnosztikai jelentést.",
        "error",
      );
    } else {
      setStatus(
        "Ez nem a keresett billentyűzet vagy nem a megfelelő USB-felülete. Küldd el a diagnosztikai jelentést.",
        "error",
      );
    }
  } catch (error) {
    if (candidate && candidate !== currentDevice && candidate.opened) {
      try {
        await candidate.close();
      } catch {
        // A sikertelen csatlakozás után nincs további teendő.
      }
    }
    const cancelled = error?.name === "NotFoundError";
    setStatus(
      cancelled
        ? "A kiválasztást megszakítottad."
        : `Nem sikerült csatlakozni: ${error?.message || "ismeretlen hiba"}`,
      "error",
    );
  } finally {
    operationInProgress = false;
    setConnectedUi(Boolean(currentDevice));
  }
}

async function runPollingTest() {
  if (
    operationInProgress ||
    pollingTestAttempted ||
    !currentDevice ||
    !currentReport?.readyForNextStage ||
    currentReport.device.usbId !== "342D:E3DA"
  ) return;

  const approved = window.confirm(
    "Elküldjem az egyetlen engedélyezett tesztet?\n\n1. profil: 8000 Hz polling. Más beállításhoz nem nyúl.",
  );
  if (!approved) {
    elements.pollingStatus.textContent = "A tesztet megszakítottad. Nem történt írás.";
    elements.pollingStatus.className = "status";
    return;
  }

  operationInProgress = true;
  pollingTestAttempted = true;
  setConnectedUi(true);
  try {
    // Küldés előtt újra ellenőrizzük ugyanazt az eszközt és felületet.
    const freshReport = inspectDevice(currentDevice);
    if (
      !freshReport.readyForNextStage ||
      freshReport.device.usbId !== "342D:E3DA" ||
      !currentDevice.opened
    ) {
      throw new Error("Az eszköz ellenőrzése küldés előtt nem sikerült.");
    }

    const frame = pollingFrame(0, 8000);
    if (!frameChecksumIsValid(frame)) throw new Error("Hibás parancs-checksum.");

    elements.pollingStatus.textContent = "8000 Hz polling parancs küldése…";
    elements.pollingStatus.className = "status";
    await currentDevice.sendFeatureReport(0, frame);

    elements.pollingStatus.textContent =
      "Siker: a böngésző elküldte a 8000 Hz polling parancsot az 1. profilra. Próbáld ki a billentyűzetet, és szólj, minden rendben van-e.";
    elements.pollingStatus.className = "status ok";
    addEvent("Polling teszt elküldve: 1. profil, 8000 Hz");
  } catch (error) {
    elements.pollingStatus.textContent = `A polling teszt nem sikerült: ${error?.message || "ismeretlen hiba"}`;
    elements.pollingStatus.className = "status error";
  } finally {
    operationInProgress = false;
    setConnectedUi(Boolean(currentDevice));
  }
}

elements.connectExact.addEventListener("click", () => {
  void connect(
    TARGET_MODEL.usbIds.map((id) => ({
      ...id,
      usagePage: TARGET_MODEL.settingsUsagePage,
      usage: TARGET_MODEL.settingsUsage,
    })),
  );
});

elements.connectBroad.addEventListener("click", () => {
  void connect(
    GLORIOUS_VENDOR_IDS.map((vendorId) => ({
      vendorId,
      usagePage: TARGET_MODEL.settingsUsagePage,
      usage: TARGET_MODEL.settingsUsage,
    })),
  );
});

elements.disconnect.addEventListener("click", () => {
  void disconnect();
});

elements.pollingTest.addEventListener("click", () => {
  void runPollingTest();
});

elements.copyReport.addEventListener("click", async () => {
  if (!currentReport) return;
  try {
    await navigator.clipboard.writeText(JSON.stringify(currentReport, null, 2));
    setStatus("A diagnosztikai jelentést a vágólapra másoltam.", "ok");
  } catch {
    setStatus("A másolás nem sikerült; használd a JSON letöltését.", "error");
  }
});

elements.downloadReport.addEventListener("click", () => {
  if (!currentReport) return;
  const blob = new Blob([`${JSON.stringify(currentReport, null, 2)}\n`], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "glorious-diagnosztika.json";
  link.click();
  URL.revokeObjectURL(url);
});

if ("hid" in navigator) {
  navigator.hid.addEventListener("disconnect", (event) => {
    if (event.device === currentDevice) {
      void disconnect("A billentyűzet fizikailag lekapcsolódott.");
    }
  });
} else {
  setStatus(
    "Ez a böngésző nem támogatja a WebHID-et. Használj Brave-et, Chrome-ot vagy Edge-et számítógépen.",
    "error",
  );
  elements.connectExact.disabled = true;
  elements.connectBroad.disabled = true;
}


async function checkForUpdate() {
  try {
    const response = await fetch(`./version.json?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (!response.ok) return;
    const latest = await response.json();
    if (latest.version && latest.version !== APP_VERSION) {
      elements.updateBanner.hidden = false;
    }
  } catch {
    // Helyi fájlból vagy hálózat nélkül a frissítés-ellenőrzés csendben kimarad.
  }
}

elements.updateNow.addEventListener("click", () => {
  const url = new URL(window.location.href);
  url.searchParams.set("v", Date.now().toString());
  window.location.replace(url);
});

void checkForUpdate();
window.setInterval(() => void checkForUpdate(), 60_000);
