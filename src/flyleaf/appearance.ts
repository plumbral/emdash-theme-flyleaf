import { normalizePalette } from "./palettes";

export const FLYLEAF_PLUGIN_ID = "flyleaf";
export const APPEARANCE_PATH = "/appearance";

export function readingPreset(value: unknown) {
	return value === "technical" ? "technical" : "book";
}

export function layoutWidth(value: unknown): "wide" | "narrow" {
	return value === "wide" ? "wide" : "narrow";
}

export function readAppearance(settings: Record<string, unknown>) {
	return {
		homeHeading: typeof settings.homeHeading === "string" ? settings.homeHeading.trim().slice(0, 96) : "",
		signatureMediaId: typeof settings.signatureMediaId === "string" ? settings.signatureMediaId : "",
		signatureAlt: typeof settings.signatureAlt === "string" ? settings.signatureAlt : "",
		readingPreset: readingPreset(settings.readingPreset),
		layoutWidth: layoutWidth(settings.layoutWidth),
		palette: normalizePalette(settings.palette),
		enableReactions: settings.enableReactions === true,
		enableCommentSketch: settings.enableCommentSketch !== false,
		enableCommentReplies: settings.enableCommentReplies !== false,
		showHomeSeries: settings.showHomeSeries !== false,
	};
}

export type AppearanceSettings = ReturnType<typeof readAppearance>;
