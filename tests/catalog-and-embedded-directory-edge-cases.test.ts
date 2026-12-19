import { describe, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseBundledPart } from "../lib/catalog-validation"
import { adaptDatasheetPart } from "../lib/datasheet-catalog"
import { restoreEmbeddedDirectory } from "../lib/embedded-directory"

const baseValidPart = {
  manufacturerPartNumber: "TEST-PART",
  componentName: "TestPart",
  footprint: "soic4",
  pinLabels: {
    pin1: ["VCC"],
    pin2: ["GND"],
    pin3: ["IN"],
    pin4: ["OUT"],
  },
  provenance: {
    repository: "tscircuit/common",
    commit: "a".repeat(40),
    path: "lib/TestPart.tsx",
    license: "MIT",
  },
}

describe("adaptDatasheetPart", () => {
  test("normalizes zero-padded numeric pin numbers and ignores Object.prototype keys in pin_attributes", () => {
    const adapted = adaptDatasheetPart({
      datasheet_id: "11111111-1111-4111-8111-111111111111",
      chip_name: "TEST01",
      ai_description: "Test IC",
      footprinter_string: "soic4",
      pin_information: [
        { pin_number: "01", name: ["VCC"], description: "Supply", capabilities: [] },
        { pin_number: "02", name: ["GND"], description: "Ground", capabilities: [] },
        { pin_number: "03", name: ["IN"], description: "Input", capabilities: [] },
        { pin_number: "04", name: ["OUT"], description: "Output", capabilities: [] },
      ],
      pin_attributes: {
        "01": { providesPower: true },
      },
      datasheet_pdf_urls: ["https://example.com/test01.pdf"],
    })
    expect(Object.keys(adapted.pinLabels)).toEqual([
      "pin1",
      "pin2",
      "pin3",
      "pin4",
    ])
    expect(adapted.pinAttributes?.pin1).toEqual({ providesPower: true })

    // Prototype keys like "toString" must fail immediately as unmapped pin_attributes.
    expect(() =>
      adaptDatasheetPart({
        datasheet_id: "11111111-1111-4111-8111-111111111111",
        chip_name: "TEST02",
        ai_description: "Test IC",
        footprinter_string: "soic4",
        pin_information: [
          { pin_number: "1", name: ["VCC"], description: "Supply", capabilities: [] },
          { pin_number: "2", name: ["GND"], description: "Ground", capabilities: [] },
          { pin_number: "3", name: ["IN"], description: "Input", capabilities: [] },
          { pin_number: "4", name: ["OUT"], description: "Output", capabilities: [] },
        ],
        pin_attributes: {
          toString: { providesPower: true },
        },
        datasheet_pdf_urls: ["https://example.com/test02.pdf"],
      }),
    ).toThrow("pinAttributes refer to an unmapped pin toString")
  })
})

describe("parseBundledPart", () => {
  test("wraps malformed datasheetUrls in Invalid standalone catalog error and rejects absolute/dot provenance paths and unknown fields", () => {
    expect(() =>
      parseBundledPart({
        ...baseValidPart,
        provenance: {
          kind: "datasheet-api",
          datasheetId: "11111111-1111-4111-8111-111111111111",
          datasheetUrls: ["not-a-valid-url"],
        },
      }),
    ).toThrow("Invalid standalone catalog: datasheetUrl must be a public HTTPS")

    for (const badPath of ["/etc/passwd", "./lib/Part.tsx", "lib//Part.tsx", "."]) {
      expect(() =>
        parseBundledPart({
          ...baseValidPart,
          provenance: {
            ...baseValidPart.provenance,
            path: badPath,
          },
        }),
      ).toThrow("Invalid standalone catalog: source path must be a repository-relative")
    }

    expect(() =>
      parseBundledPart({
        ...baseValidPart,
        provenance: {
          ...baseValidPart.provenance,
          unexpectedField: "nope",
        },
      }),
    ).toThrow("Invalid standalone catalog: unsupported source provenance field")
  })
})

describe("restoreEmbeddedDirectory", () => {
  test("re-extracts when existing destination marker has a stale bundle id", async () => {
    const dir = mkdtempSync(join(tmpdir(), "standalone-embedded-"))
    try {
      const archivePath = join(dir, "bundle.tar.gz")
      const archive = new Bun.Archive(
        {
          ".tsci-cache.json": JSON.stringify({
            bunVersion: Bun.version,
            executableFiles: [],
            links: {},
          }),
          "payload.txt": "fresh-v2",
        },
        { compress: "gzip" },
      )
      await Bun.write(archivePath, archive)

      const destination = join(dir, "cache-dir")
      await restoreEmbeddedDirectory(
        { archive: archivePath, id: "v1", bunVersion: Bun.version },
        destination,
      )
      writeFileSync(join(destination, "payload.txt"), "stale-v1")

      // Re-restoring with a new bundle id "v2" must replace the stale cache.
      await restoreEmbeddedDirectory(
        { archive: archivePath, id: "v2", bunVersion: Bun.version },
        destination,
      )
      expect(readFileSync(join(destination, "payload.txt"), "utf8")).toBe(
        "fresh-v2",
      )
      expect(readFileSync(join(destination, ".tsci-ready"), "utf8")).toBe("v2")
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
