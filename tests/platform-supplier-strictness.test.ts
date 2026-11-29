import { expect, test } from "bun:test";
import type { AnySourceComponent } from "circuit-json";
import { BundledPartNotFoundError } from "../lib/catalog";
import { createStandalonePlatformConfig } from "../lib/platform";

test("rejects manufacturer part numbers in JLCPCB supplier paths and validates supplier/MPN consistency", async () => {
	const platform = createStandalonePlatformConfig();
	const jlcpcbResolver = platform.footprintLibraryMap?.jlcpcb;
	expect(typeof jlcpcbResolver).toBe("function");
	if (typeof jlcpcbResolver !== "function") return;

	await expect(jlcpcbResolver("ESP32-S3R8")).rejects.toBeInstanceOf(
		BundledPartNotFoundError,
	);
	await expect(jlcpcbResolver("RP2040")).rejects.toBeInstanceOf(
		BundledPartNotFoundError,
	);

	expect(() =>
		platform.partsEngine?.fetchPartCircuitJson?.({
			supplierPartNumber: "ESP32-S3R8",
		}),
	).toThrow(BundledPartNotFoundError);

	expect(() =>
		platform.partsEngine?.fetchPartCircuitJson?.({
			supplierPartNumber: "C2040",
			manufacturerPartNumber: "ESP32-S3R8",
		}),
	).toThrow("RP2040");

	const bogusSupplierComponent: AnySourceComponent = {
		type: "source_component",
		source_component_id: "sc_bogus_supplier",
		ftype: "simple_chip",
		name: "U1",
		supplier_part_numbers: { jlcpcb: ["RP2040"] },
	};
	expect(() =>
		platform.partsEngine?.findPart({ sourceComponent: bogusSupplierComponent }),
	).toThrow(BundledPartNotFoundError);

	const mismatchedComponent: AnySourceComponent = {
		type: "source_component",
		source_component_id: "sc_mismatched_mpn",
		ftype: "simple_chip",
		name: "U2",
		manufacturer_part_number: "ESP32-S3R8",
		supplier_part_numbers: { jlcpcb: ["C2040"] },
	};
	expect(() =>
		platform.partsEngine?.findPart({ sourceComponent: mismatchedComponent }),
	).toThrow("RP2040");
});
