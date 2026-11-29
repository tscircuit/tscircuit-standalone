import type { PartsEngine } from "@tscircuit/props";
import { assertMatchingManufacturerPart } from "./assert-matching-manufacturer-part";
import { getBundledFootprintCircuitJson, type BundledCatalog } from "./catalog";
import { getBundledSupplierPart } from "./get-bundled-supplier-part";

export const createStandalonePartsEngine = (
	catalog: BundledCatalog,
): PartsEngine => ({
	fetchPartAvailability: () => undefined,
	findPart: ({ sourceComponent }) => {
		if (sourceComponent.type !== "source_component") return {};
		const supplierNumbers = sourceComponent.supplier_part_numbers?.jlcpcb;
		const declaredMpn = sourceComponent.manufacturer_part_number;
		if (supplierNumbers?.length) {
			const resolvedSupplierNumbers: string[] = [];
			for (const supplierPartNumber of supplierNumbers) {
				const part = getBundledSupplierPart(supplierPartNumber, catalog);
				assertMatchingManufacturerPart(part, {
					supplierPartNumber,
					manufacturerPartNumber: declaredMpn,
				});
				if (!part.supplierPartNumber) {
					throw new Error(`Supplier part ${supplierPartNumber} is not bundled`);
				}
				resolvedSupplierNumbers.push(part.supplierPartNumber);
			}
			return { jlcpcb: resolvedSupplierNumbers };
		}
		const manufacturerPartNumber = declaredMpn;
		if (!manufacturerPartNumber) return {};
		const part = catalog.get(manufacturerPartNumber);
		if (!part) {
			throw new Error(
				`Manufacturer part ${manufacturerPartNumber} is not bundled in tscircuit standalone. No network lookup was attempted.`,
			);
		}
		return part.supplierPartNumber ? { jlcpcb: [part.supplierPartNumber] } : {};
	},
	fetchPartCircuitJson: ({ supplierPartNumber, manufacturerPartNumber }) => {
		if (supplierPartNumber) {
			const part = getBundledSupplierPart(supplierPartNumber, catalog);
			assertMatchingManufacturerPart(part, {
				supplierPartNumber,
				manufacturerPartNumber,
			});
			return getBundledFootprintCircuitJson(part);
		}
		const part = manufacturerPartNumber
			? catalog.get(manufacturerPartNumber)
			: undefined;
		if (!part) {
			throw new Error(
				`Manufacturer part ${manufacturerPartNumber ?? "(unspecified)"} is not bundled in tscircuit standalone. No network lookup was attempted.`,
			);
		}
		return getBundledFootprintCircuitJson(part);
	},
});
