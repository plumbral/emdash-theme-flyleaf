const entities: Record<string, string> = {
	"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
};

export function escapeXml(value: string) {
	return value.replace(/[&<>"']/g, (character) => entities[character]);
}

export function xmlResponse(xml: string, contentType = "application/xml") {
	return new Response(xml, {
		headers: {
			"Content-Type": contentType + "; charset=utf-8",
			"Cache-Control": "public, max-age=300",
			"X-Content-Type-Options": "nosniff",
		},
	});
}
