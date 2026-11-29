import type { BundledPart } from "./catalog";
import { normalizeChipName } from "./datasheet-catalog";

export const assertMatchingManufacturerPart = (
	part: BundledPart,
	declaration: {
		supplierPartNumber: string;
		manufacturerPartNumber?: string;
	},
): void => {
	if (
		declaration.manufacturerPartNumber &&
		normalizeChipName(part.manufacturerPartNumber) !==
			normalizeChipName(declaration.manufacturerPartNumber)
	) {
		throw new Error(
			`Part ${declaration.supplierPartNumber} is ${part.manufacturerPartNumber}, which does not match declared manufacturer part ${declaration.manufacturerPartNumber}.`,
		);
	}
};
