import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/translate/route";
import { clearTranslationCacheForTests } from "@/lib/deepl";
import { resetRateLimitsForTests } from "@/lib/rateLimit";
import type { DeepLTranslateRequest, TranslateApiResponse } from "@/lib/translationTypes";

function makeRequest(body: unknown, ip = "10.0.0.1") {
  return new NextRequest("http://localhost/api/translate", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  resetRateLimitsForTests();
  clearTranslationCacheForTests();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("DEEPL_API_KEY", "test-key:fx");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/translate", () => {
  it("traduce in una sola richiesta, salta i testi già in italiano e usa la cache", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        translations: [
          { detected_source_language: "EN", text: "Arrivato al centro di smistamento" },
          { detected_source_language: "ZH", text: "Spedito" },
        ],
      }),
    );

    const texts = [
      "Arrived at the sorting facility",
      "已发货",
      "Il pacco è in consegna",
      "Arrived at the sorting facility",
    ];
    const response = await POST(makeRequest({ texts, target: "it" }));
    const body = (await response.json()) as TranslateApiResponse;

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api-free.deepl.com/v2/translate");
    expect(new Headers(init?.headers).get("Authorization")).toBe("DeepL-Auth-Key test-key:fx");
    const sent = JSON.parse(String(init?.body)) as DeepLTranslateRequest;
    // Niente testo italiano e niente duplicati.
    expect(sent).toEqual({ text: ["Arrived at the sorting facility", "已发货"], target_lang: "IT" });

    expect(body).toEqual({
      ok: true,
      translations: [
        "Arrivato al centro di smistamento",
        "Spedito",
        "Il pacco è in consegna",
        "Arrivato al centro di smistamento",
      ],
    });

    // Seconda richiesta uguale: tutto dalla cache, DeepL non viene chiamato.
    const cachedResponse = await POST(makeRequest({ texts, target: "it" }));
    expect(cachedResponse.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("usa l'endpoint Pro per le chiavi senza :fx", async () => {
    vi.stubEnv("DEEPL_API_KEY", "pro-key");
    fetchMock.mockResolvedValueOnce(
      Response.json({ translations: [{ detected_source_language: "ZH", text: "Spedito" }] }),
    );
    await POST(makeRequest({ texts: ["已发货"], target: "it" }));
    expect(String(fetchMock.mock.calls[0][0])).toBe("https://api.deepl.com/v2/translate");
  });

  it("usa EN-GB come lingua inglese", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ translations: [{ detected_source_language: "ZH", text: "Shipped" }] }),
    );
    await POST(makeRequest({ texts: ["已发货"], target: "en" }));
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)) as DeepLTranslateRequest;
    expect(sent.target_lang).toBe("EN-GB");
  });

  it("chiave mancante: errore MISSING_KEY senza chiamare DeepL", async () => {
    vi.stubEnv("DEEPL_API_KEY", "");
    const response = await POST(makeRequest({ texts: ["Shipped from warehouse"], target: "it" }));
    const body = (await response.json()) as TranslateApiResponse;

    expect(response.status).toBe(503);
    expect(body).toMatchObject({ ok: false, error: { code: "MISSING_KEY" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("quota esaurita (HTTP 456): errore QUOTA_EXCEEDED", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ message: "Quota exceeded" }, { status: 456 }));
    const response = await POST(makeRequest({ texts: ["Shipped from warehouse"], target: "it" }));
    const body = (await response.json()) as TranslateApiResponse;

    expect(response.status).toBe(503);
    expect(body).toMatchObject({ ok: false, error: { code: "QUOTA_EXCEEDED" } });
  });

  it("chiave non valida (HTTP 403): errore INVALID_KEY", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ message: "Forbidden" }, { status: 403 }));
    const response = await POST(makeRequest({ texts: ["Shipped from warehouse"], target: "it" }));
    const body = (await response.json()) as TranslateApiResponse;
    expect(body).toMatchObject({ ok: false, error: { code: "INVALID_KEY" } });
  });

  it("errore di rete: errore NETWORK e la chiave non finisce nei log", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    const response = await POST(makeRequest({ texts: ["Shipped from warehouse"], target: "it" }));
    const body = (await response.json()) as TranslateApiResponse;

    expect(response.status).toBe(504);
    expect(body).toMatchObject({ ok: false, error: { code: "NETWORK" } });
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).not.toContain("test-key");
  });

  it("testi già nella lingua di destinazione: nessuna chiamata a DeepL", async () => {
    const response = await POST(makeRequest({ texts: ["Delivered to the recipient", "12/04"], target: "en" }));
    const body = (await response.json()) as TranslateApiResponse;
    expect(body).toEqual({ ok: true, translations: ["Delivered to the recipient", "12/04"] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("valida numero e lunghezza dei testi", async () => {
    const tooMany = Array.from({ length: 51 }, (_, index) => `Text ${index}`);
    expect((await POST(makeRequest({ texts: tooMany, target: "it" }))).status).toBe(400);
    expect((await POST(makeRequest({ texts: ["x".repeat(501)], target: "it" }))).status).toBe(400);
    expect((await POST(makeRequest({ texts: ["ok"], target: "de" }))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("applica il rate limit", async () => {
    const statuses: number[] = [];
    for (let index = 0; index < 21; index += 1) {
      const response = await POST(makeRequest({ texts: ["12/04"], target: "it" }, "10.0.0.7"));
      statuses.push(response.status);
    }
    expect(statuses.at(-1)).toBe(429);
  });
});
