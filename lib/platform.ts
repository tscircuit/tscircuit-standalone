import type { PlatformConfig } from "@tscircuit/props";
import {
	bundledCatalog,
	getBundledFootprintCircuitJson,
	type BundledCatalog,
} from "./catalog";
import {
	createStandaloneFetch,
	OfflineRequestError,
} from "./create-standalone-fetch";
import { createStandalonePartsEngine } from "./create-standalone-parts-engine";
import { getBundledSupplierPart } from "./get-bundled-supplier-part";

export { createStandaloneFetch, OfflineRequestError };

/**
 * Platform hooks for bundled parts and local rendering. Upstream paths that
 * bypass platformFetch still need worker/process isolation before full release.
 */
export const createStandalonePlatformConfig = (
	options: { catalog?: BundledCatalog } = {},
): PlatformConfig => {
	const catalog = options.catalog ?? bundledCatalog;
	return {
		platformFetch: createStandaloneFetch(catalog),
		partsEngine: createStandalonePartsEngine(catalog),
		footprintLibraryMap: {
			jlcpcb: async (supplierPartNumber) => ({
				footprintCircuitJson: getBundledFootprintCircuitJson(
					getBundledSupplierPart(supplierPartNumber, catalog),
				),
			}),
		},
		checkAvailability: false,
		useCloudAutorouter: false,
		allowLegacyAutorouters: false,
		analogSimulationDisabled: true,
		enablePartOrientationAnalysis: false,
		registryApiUrl: "standalone://registry",
		cloudAutorouterUrl: "standalone://disabled",
		projectBaseUrl: "standalone://project/",
	};
};
