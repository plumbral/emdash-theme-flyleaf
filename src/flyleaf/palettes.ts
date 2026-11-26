type ColorPair = readonly [light: string, dark: string];
type PaletteDefinition = {
	label: string;
	colors: Record<
		"canvas" | "surface" | "ink" | "muted" | "accent" | "accent-hover" | "action" | "action-hover",
		ColorPair
	>;
};

export const colorPalettes = {
	kami: {
		label: "paletteKami",
		colors: {
			canvas: ["#f5f4ed", "#141413"],
			surface: ["#faf9f5", "#20201e"],
			ink: ["#141413", "#f5f4ed"],
			muted: ["#59564f", "#b1ada2"],
			accent: ["#1b365d", "#84aad6"],
			"accent-hover": ["#2d5a8a", "#9ec0e6"],
			action: ["#1b365d", "#2d5a8a"],
			"action-hover": ["#2d5a8a", "#35679a"],
		},
	},
	pine: {
		label: "palettePine",
		colors: {
			canvas: ["#edf2eb", "#151c18"],
			surface: ["#f7faf5", "#1e2822"],
			ink: ["#202a24", "#edf4ee"],
			muted: ["#4c5e52", "#a5b7aa"],
			accent: ["#2a5946", "#9bc9af"],
			"accent-hover": ["#204435", "#b6dfc6"],
			action: ["#2a5946", "#3d644f"],
			"action-hover": ["#204435", "#486f58"],
		},
	},
	terracotta: {
		label: "paletteTerracotta",
		colors: {
			canvas: ["#f6eee6", "#201916"],
			surface: ["#fcf7f1", "#2b211d"],
			ink: ["#31241d", "#f7ece1"],
			muted: ["#665247", "#c6afa1"],
			accent: ["#8c452f", "#e4a68c"],
			"accent-hover": ["#6f3524", "#f2bca4"],
			action: ["#8c452f", "#8b4a35"],
			"action-hover": ["#6f3524", "#9a523c"],
		},
	},
	dusk: {
		label: "paletteDusk",
		colors: {
			canvas: ["#f1eef5", "#1b1721"],
			surface: ["#faf7fc", "#26212e"],
			ink: ["#2a2331", "#f1ebf7"],
			muted: ["#5e5267", "#bdb1c7"],
			accent: ["#624681", "#c6addd"],
			"accent-hover": ["#4f376c", "#dec7ed"],
			action: ["#624681", "#68507d"],
			"action-hover": ["#4f376c", "#775b8b"],
		},
	},
	sky: {
		label: "paletteSky",
		colors: {
			canvas: ["#edf5fb", "#151d25"],
			surface: ["#f8fcff", "#1e2a35"],
			ink: ["#202c39", "#eaf3fa"],
			muted: ["#496170", "#a9becd"],
			accent: ["#2e5876", "#a4cbe6"],
			"accent-hover": ["#22435d", "#c2dff3"],
			action: ["#2e5876", "#3c5d78"],
			"action-hover": ["#22435d", "#466a85"],
		},
	},
	yellow: {
		label: "paletteYellow",
		colors: {
			canvas: ["#f8f5e5", "#201d16"],
			surface: ["#fffcef", "#2d281b"],
			ink: ["#302a1b", "#f7efd8"],
			muted: ["#635636", "#c8b994"],
			accent: ["#715518", "#dfc681"],
			"accent-hover": ["#594112", "#f0dc9e"],
			action: ["#715518", "#6a5427"],
			"action-hover": ["#594112", "#775f30"],
		},
	},
} as const satisfies Record<string, PaletteDefinition>;

export type PaletteId = keyof typeof colorPalettes;
export const DEFAULT_PALETTE = "kami";
export const paletteIds = Object.keys(colorPalettes) as PaletteId[];

export function normalizePalette(value: unknown): PaletteId {
	return typeof value === "string" && Object.hasOwn(colorPalettes, value)
		? value as PaletteId
		: DEFAULT_PALETTE;
}

export function paletteVariables(id: PaletteId) {
	if (id === DEFAULT_PALETTE) return undefined;

	return Object.fromEntries(Object.entries(colorPalettes[id].colors).map(([role, [light, dark]]) => [
		`--flyleaf-${role}`,
		`light-dark(${light}, ${dark})`,
	]));
}
