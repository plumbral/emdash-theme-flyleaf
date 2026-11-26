export function imageSlot(image: { width?: number; height?: number }, width: number) {
	if (!image.width || !image.height || image.width <= width) return {};
	return { width, height: Math.max(1, Math.round(image.height * width / image.width)) };
}
