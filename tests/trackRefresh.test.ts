import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/track/route";
import { resetRateLimitsForTests } from "@/lib/rateLimit";
import type { RefreshApiResponse } from "@/lib/trackTypes";

function makeRequest(body: unknown, ip = "10.0.0.1") {
  return new NextRequest("http://localhost/api/track", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

function acceptedItem(number: string, status: string, description: string) {
  return {
    number,
    carrier: 100003,
    track_info: {
      latest_status: { status, sub_status: null },
      time_metrics: { estimated_delivery_date: { from: "2026-12-08T00:00:00Z", to: null } },
      tracking: {
        providers: [
          {
            provider: { name: "Poste Italiane" },
            events: [{ time_iso: "2026-12-04T10:00:00+01:00", description, location: "IT" }],
          },
        ],
      },
    },
  };
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  resetRateLimitsForTests();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("SEC_KEY_17TRACK", "test-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/track mode refresh", () => {
  it("legge più codici con una sola chiamata a /gettrackinfo, senza registrare", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        code: 0,
        data: {
          accepted: [
            acceptedItem("AA111111111IT", "InTransit", "In transito"),
            acceptedItem("BB222222222IT", "Delivered", "Consegnato"),
          ],
          rejected: [{ number: "CC333333333IT", error: { code: -18019909, message: "no info" } }],
        },
      }),
    );

    const response = await POST(
      makeRequest({ mode: "refresh", numbers: ["aa111111111it", "BB222222222IT", "CC333333333IT"] }),
    );
    const body = (await response.json()) as RefreshApiResponse;

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/gettrackinfo$/);
    expect(String(url)).not.toMatch(/register/);
    expect(JSON.parse(String(init?.body))).toEqual([
      { number: "AA111111111IT" },
      { number: "BB222222222IT" },
      { number: "CC333333333IT" },
    ]);

    expect(body.ok).toBe(true);
    if (!body.ok) return;
    expect(body.items).toHaveLength(3);
    expect(body.items[0]).toMatchObject({ number: "AA111111111IT", ok: true, pending: false });
    expect(body.items[1]).toMatchObject({ ok: true, result: { status: "Delivered" } });
    expect(body.items[2]).toEqual({ number: "CC333333333IT", ok: true, pending: true, result: null });
  });

  it("segnala per singolo codice i numeri non registrati", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        code: 0,
        data: {
          accepted: [acceptedItem("AA111111111IT", "InTransit", "In transito")],
          rejected: [{ number: "ZZ999999999IT", error: { code: -18019902, message: "not registered" } }],
        },
      }),
    );

    const response = await POST(makeRequest({ mode: "refresh", numbers: ["AA111111111IT", "ZZ999999999IT"] }));
    const body = (await response.json()) as RefreshApiResponse;

    expect(body.ok).toBe(true);
    if (!body.ok) return;
    expect(body.items[1]).toEqual({ number: "ZZ999999999IT", ok: false, code: "NOT_FOUND" });
  });

  it("rifiuta più di 40 codici senza chiamare 17TRACK", async () => {
    const numbers = Array.from({ length: 41 }, (_, index) => `AB${String(index).padStart(9, "0")}IT`);
    const response = await POST(makeRequest({ mode: "refresh", numbers }));
    const body = (await response.json()) as RefreshApiResponse;

    expect(response.status).toBe(400);
    expect(body.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("valida ogni codice", async () => {
    const response = await POST(makeRequest({ mode: "refresh", numbers: ["AA111111111IT", "x"] }));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("applica il rate limit anche al refresh", async () => {
    fetchMock.mockImplementation(async () => Response.json({ code: 0, data: { accepted: [], rejected: [] } }));
    const statuses: number[] = [];
    for (let index = 0; index < 7; index += 1) {
      const response = await POST(makeRequest({ mode: "refresh", numbers: ["AA111111111IT"] }, "10.0.0.9"));
      statuses.push(response.status);
    }
    expect(statuses.slice(0, 6).every((status) => status === 200)).toBe(true);
    expect(statuses[6]).toBe(429);
  });

  it("gestisce un errore di rete verso 17TRACK", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    const response = await POST(makeRequest({ mode: "refresh", numbers: ["AA111111111IT"] }));
    const body = (await response.json()) as RefreshApiResponse;

    expect(response.status).toBe(504);
    expect(body).toMatchObject({ ok: false, error: { code: "NETWORK" } });
  });

  it("risponde con un errore se la chiave 17TRACK manca", async () => {
    vi.stubEnv("SEC_KEY_17TRACK", "");
    const response = await POST(makeRequest({ mode: "refresh", numbers: ["AA111111111IT"] }));
    const body = (await response.json()) as RefreshApiResponse;

    expect(response.status).toBe(500);
    expect(body).toMatchObject({ ok: false, error: { code: "MISSING_KEY" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
