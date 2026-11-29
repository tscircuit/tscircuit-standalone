import {
	bundledCatalog,
	generateBundledComponentTsx,
	getBundledFootprintCircuitJson,
	getBundledPart,
	type BundledCatalog,
} from "./catalog";

export class OfflineRequestError extends Error {
	readonly code = "OFFLINE_REQUEST_NOT_BUNDLED";

	constructor(method: string, url: string) {
		super(
			`Request is not bundled in tscircuit standalone: ${method} ${url}. No network request was attempted.`,
		);
		this.name = "OfflineRequestError";
	}
}

/** Resolve explicit embedded resources; never delegate to the native fetch. */
export const createStandaloneFetch = (
	catalog: BundledCatalog = bundledCatalog,
): typeof fetch => {
	return Object.assign(
		async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
			const request = input instanceof Request ? input : undefined;
			const rawUrl = request?.url ?? String(input);
			const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
			const signal = init?.signal ?? request?.signal;
			if (signal?.aborted) {
				throw (
					signal.reason ?? new DOMException("Request aborted", "AbortError")
				);
			}
			let url: URL;
			try {
				url = new URL(rawUrl);
			} catch {
				throw new OfflineRequestError(method, rawUrl);
			}
			if (
				(method !== "GET" && method !== "HEAD") ||
				url.protocol !== "standalone:" ||
				url.hostname !== "parts" ||
				url.port ||
				url.username ||
				url.password ||
				url.search ||
				url.hash
			) {
				throw new OfflineRequestError(method, rawUrl);
			}
			const match = url.pathname.match(
				/^\/([^/]+)\/(component\.tsx|footprint\.json|metadata\.json)$/,
			);
			if (!match?.[1]) throw new OfflineRequestError(method, rawUrl);
			const part = getBundledPart(decodeURIComponent(match[1]), catalog);
			const resource = match[2];
			const body =
				resource === "component.tsx"
					? generateBundledComponentTsx(part)
					: JSON.stringify(
							resource === "footprint.json"
								? getBundledFootprintCircuitJson(part)
								: part,
						);
			return new Response(method === "HEAD" ? null : body, {
				status: 200,
				headers: {
					"content-type":
						resource === "component.tsx"
							? "text/plain; charset=utf-8"
							: "application/json; charset=utf-8",
				},
			});
		},
		{
			preconnect: (url: string | URL): never => {
				throw new OfflineRequestError("PRECONNECT", String(url));
			},
		},
	) as typeof fetch;
};
