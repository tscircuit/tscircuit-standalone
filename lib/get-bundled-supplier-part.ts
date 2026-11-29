import {
	BundledPartNotFoundError,
	type BundledCatalog,
	type BundledPart,
} from "./catalog";

export const getBundledSupplierPart = (
	supplierPartNumber: string,
	catalog: BundledCatalog,
): BundledPart => {
	const normalized = supplierPartNumber.trim().toUpperCase();
	const matchedPart = /^C[1-9]\d*$/.test(normalized)
		? catalog.get(normalized)
		: undefined;
	if (!matchedPart || matchedPart.supplierPartNumber !== normalized) {
		throw new BundledPartNotFoundError(supplierPartNumber);
	}
	return matchedPart;
};
