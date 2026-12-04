import { describe, expect, it } from "vitest";

import { formatEstimatedDelivery, formatEventLocation, formatStatusLabel } from "@/lib/formatters";
import {
  activePackages,
  applyRefreshItems,
  archivedPackages,
  emptyCollection,
  migrateLegacyHistory,
  parseCollection,
  renamePackage,
  setArchived,
  upsertTracked,
} from "@/lib/packageStore";
import type { MainStatus, TrackResult } from "@/lib/trackTypes";

function makeResult(number: string, status: MainStatus, description = "In transito"): TrackResult {
  return {
    number,
    carrierCode: 1,
    carrierNames: ["Poste Italiane"],
    status,
    subStatus: null,
    origin: null,
    destination: null,
    estimatedDelivery: { from: "2026-12-08", to: null },
    daysInTransit: 2,
    events: [
      {
        id: "0",
        timeIso: "2026-12-04T10:00:00+01:00",
        rawDate: null,
        rawTime: null,
        description,
        location: "IT",
        carrierName: "Poste Italiane",
      },
    ],
    lastSync: null,
  };
}

describe("packageStore", () => {
  it("migra la vecchia cronologia e archivia i pacchi già consegnati", () => {
    const legacy = JSON.stringify([
      { number: "AA1", carrierName: "GLS", status: "InTransit", searchedAt: 100 },
      { number: "BB2", carrierName: null, status: "Delivered", searchedAt: 200 },
      { broken: true },
    ]);
    const migrated = migrateLegacyHistory(legacy);
    expect(migrated.version).toBe(1);
    expect(migrated.packages).toHaveLength(2);
    expect(migrated.packages[0]).toMatchObject({ number: "AA1", carrierName: "GLS", archivedAt: null });
    expect(migrated.packages[1]).toMatchObject({ number: "BB2", archivedAt: 200 });
  });

  it("scarta dati salvati con versione sconosciuta", () => {
    expect(parseCollection(JSON.stringify({ version: 2, packages: [] }))).toEqual(emptyCollection);
    expect(parseCollection("non json")).toEqual(emptyCollection);
  });

  it("archivia automaticamente al passaggio a Consegnato, una sola volta", () => {
    let change = upsertTracked(emptyCollection, "AA1", makeResult("AA1", "InTransit"), 1_000);
    expect(change.newlyArchived).toHaveLength(0);

    change = applyRefreshItems(
      change.collection,
      [{ number: "AA1", ok: true, pending: false, result: makeResult("AA1", "Delivered", "Consegnato") }],
      2_000,
    );
    expect(change.newlyArchived.map((item) => item.number)).toEqual(["AA1"]);
    expect(archivedPackages(change.collection)[0]).toMatchObject({ archivedAt: 2_000, deliveredAt: "2026-12-04T10:00:00+01:00" });
    expect(change.collection.lastRefreshAt).toBe(2_000);

    // Ripristinato a mano: resta in corso anche se lo stato è ancora "Consegnato".
    const restored = setArchived(change.collection, "AA1", false, 3_000);
    const again = upsertTracked(restored, "AA1", makeResult("AA1", "Delivered", "Consegnato"), 4_000);
    expect(again.newlyArchived).toHaveLength(0);
    expect(activePackages(again.collection)).toHaveLength(1);
  });

  it("il refresh ignora i pacchi archiviati e gli errori", () => {
    let collection = upsertTracked(emptyCollection, "AA1", makeResult("AA1", "InTransit"), 1_000).collection;
    collection = upsertTracked(collection, "BB2", makeResult("BB2", "InTransit"), 1_000).collection;
    collection = setArchived(collection, "BB2", true, 1_500);

    const { collection: next } = applyRefreshItems(
      collection,
      [
        { number: "AA1", ok: false, code: "NOT_FOUND" },
        { number: "BB2", ok: true, pending: false, result: makeResult("BB2", "Exception") },
      ],
      2_000,
    );
    expect(next.packages.find((item) => item.number === "AA1")?.updatedAt).toBe(1_000);
    expect(next.packages.find((item) => item.number === "BB2")?.status).toBe("InTransit");
  });

  it("rinomina con massimo 40 caratteri e nome vuoto = nessun nome", () => {
    const collection = upsertTracked(emptyCollection, "AA1", null, 1_000).collection;
    expect(renamePackage(collection, "AA1", "  Cuffie  ").packages[0].name).toBe("Cuffie");
    expect(renamePackage(collection, "AA1", "x".repeat(60)).packages[0].name).toHaveLength(40);
    expect(renamePackage(collection, "AA1", "   ").packages[0].name).toBeNull();
  });
});

describe("formatters", () => {
  it("consegna stimata: giorno singolo e intervallo", () => {
    expect(formatEstimatedDelivery({ from: "2026-12-08T00:00:00Z", to: "2026-12-08T00:00:00Z" })).toEqual({
      long: "martedì 8 dicembre",
      short: "mar 8 dic",
    });
    expect(formatEstimatedDelivery({ from: "2026-12-05", to: "2026-12-09" })?.long).toBe("tra il 5 e il 9 dicembre");
    expect(formatEstimatedDelivery({ from: "2026-12-08", to: "2026-12-11" })?.long).toBe("tra l'8 e l'11 dicembre");
    expect(formatEstimatedDelivery({ from: "2026-11-30", to: "2026-12-02" })?.long).toBe(
      "tra il 30 novembre e il 2 dicembre",
    );
    expect(formatEstimatedDelivery({ from: null, to: null })).toBeNull();
  });

  it("codice paese nella timeline → nome del paese", () => {
    expect(formatEventLocation("IT")).toBe("Italia");
    expect(formatEventLocation("Milano")).toBe("Milano");
    expect(formatEventLocation("LOS ANGELES, CA")).toBe("LOS ANGELES, CA");
  });

  it("NotFound senza eventi = In attesa", () => {
    expect(formatStatusLabel("NotFound", "it", false)).toBe("In attesa");
    expect(formatStatusLabel("NotFound", "it", true)).toBe("Nessuna informazione");
    expect(formatStatusLabel("Delivered", "en", true)).toBe("Delivered");
  });
});
