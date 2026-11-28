import { normalizePalette } from "./palettes";

export const FLYLEAF_PLUGIN_ID = "flyleaf";
export const APPEARANCE_PATH = "/appearance";
export const DEFAULT_AUTO_EXCERPT_LENGTH = 120;
export const MAX_AUTO_EXCERPT_LENGTH = 400;

export function readingPreset(value: unknown) {
	return value === "technical" ? "technical" : "book";
}

export function layoutWidth(value: unknown): "wide" | "narrow" {
	return value === "wide" ? "wide" : "narrow";
}

export function autoExcerptLength(value: unknown): number {
	const parsed = typeof value === "number"
		? value
		: typeof value === "string" && value.trim() !== ""
			? Number(value)
			: Number.NaN;
	if (!Number.isFinite(parsed)) return DEFAULT_AUTO_EXCERPT_LENGTH;
	return Math.min(MAX_AUTO_EXCERPT_LENGTH, Math.max(0, Math.trunc(parsed)));
}

export function readAppearance(settings: Record<string, unknown>) {
	return {
		homeHeading: typeof settings.homeHeading === "string" ? settings.homeHeading.trim().slice(0, 96) : "",
		signatureMediaId: typeof settings.signatureMediaId === "string" ? settings.signatureMediaId : "",
		signatureAlt: typeof settings.signatureAlt === "string" ? settings.signatureAlt : "",
		readingPreset: readingPreset(settings.readingPreset),
		layoutWidth: layoutWidth(settings.layoutWidth),
		autoExcerptLength: autoExcerptLength(settings.autoExcerptLength),
		palette: normalizePalette(settings.palette),
		enableReactions: settings.enableReactions === true,
		enableCommentSketch: settings.enableCommentSketch !== false,
		enableCommentReplies: settings.enableCommentReplies !== false,
		showHomeSeries: settings.showHomeSeries !== false,
	};
}

export type AppearanceSettings = ReturnType<typeof readAppearance>;
