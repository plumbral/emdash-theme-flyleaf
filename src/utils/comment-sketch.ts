export type SketchPoint = [number, number];
export type SketchStroke = { points: SketchPoint[]; color: number; size: number };
export type Sketch = SketchStroke[];

export const SKETCH_WIDTH = 384;
export const SKETCH_HEIGHT = 200;
export const MAX_SKETCH_POINTS = 720;
export const MAX_SKETCH_STROKES = 64;
export const DEFAULT_SKETCH_SIZE = 1;

export const sketchColors = [
	{ label: "sketchInk", paint: "var(--color-brand)" },
	{ label: "sketchCoral", paint: "light-dark(#bf464f, #ff8c91)" },
	{ label: "sketchGold", paint: "light-dark(#9b6219, #eac26f)" },
	{ label: "sketchGreen", paint: "light-dark(#237158, #78d5a9)" },
	{ label: "sketchBlue", paint: "light-dark(#356da2, #8fc8f1)" },
	{ label: "sketchPurple", paint: "light-dark(#7750a9, #c7a3ed)" },
] as const;

export const sketchSizes = [
	{ label: "sketchFine", width: 1.5 },
	{ label: "sketchMedium", width: 2.8 },
	{ label: "sketchBold", width: 5.5 },
] as const;

const symbols = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function encodeCommentSketch(sketch: Sketch) {
	if (!sketch.length) return "";
	const encoded = sketch.map(({ points, color, size }) => {
		const pen = symbols[color * sketchSizes.length + size];
		return pen + points.map(([x, y]) => {
			const pair = x * 512 + y;
			return symbols[(pair >> 12) & 63] + symbols[(pair >> 6) & 63] + symbols[pair & 63];
		}).join("");
	}).join(".");
	return "[flyleaf-sketch:v2:" + encoded + "]";
}

export function splitCommentSketch(body: string): { text: string; sketch: Sketch | null } {
	const plain = { text: body, sketch: null };
	const match = /(?:^|\r?\n\r?\n)\[flyleaf-sketch:v([12]):([A-Za-z0-9_.-]+)\]$/.exec(body);
	if (!match || match[2].length > MAX_SKETCH_POINTS * 3 + MAX_SKETCH_STROKES * 2 - 1) return plain;

	const hasStyle = match[1] === "2";
	const encoded = match[2].split(".");
	if (encoded.length > MAX_SKETCH_STROKES) return plain;

	const sketch: Sketch = [];
	let total = 0;
	for (const stroke of encoded) {
		const offset = hasStyle ? 1 : 0;
		const pen = hasStyle ? symbols.indexOf(stroke[0]) : DEFAULT_SKETCH_SIZE;
		const color = Math.floor(pen / sketchSizes.length);
		const size = pen % sketchSizes.length;
		const length = stroke.length - offset;
		if (!sketchColors[color] || !sketchSizes[size] || length <= 0 || length % 3) return plain;

		total += length / 3;
		if (total > MAX_SKETCH_POINTS) return plain;

		const points: SketchPoint[] = [];
		for (let position = offset; position < stroke.length; position += 3) {
			const pair = (symbols.indexOf(stroke[position]) << 12)
				| (symbols.indexOf(stroke[position + 1]) << 6)
				| symbols.indexOf(stroke[position + 2]);
			const x = pair >> 9;
			const y = pair & 511;
			if (x >= SKETCH_WIDTH || y >= SKETCH_HEIGHT) return plain;
			points.push([x, y]);
		}
		sketch.push({ points, color, size });
	}
	return { text: body.slice(0, match.index).trimEnd(), sketch };
}

export function sketchPath(stroke: SketchPoint[]) {
	const [start, ...points] = stroke;
	if (!start) return "";
	const path = ["M" + start.join(" ")];
	for (let index = 0; index < points.length - 1; index++) {
		const [x, y] = points[index];
		const [nextX, nextY] = points[index + 1];
		path.push(`Q${x} ${y} ${(x + nextX) / 2} ${(y + nextY) / 2}`);
	}
	path.push(points.length ? "L" + points.at(-1)!.join(" ") : "l0 .01");
	return path.join(" ");
}
