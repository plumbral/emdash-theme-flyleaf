import { definePlugin } from "emdash";
import { splitCommentSketch } from "../utils/comment-sketch";
import messages from "../utils/messages.json";
import {
	APPEARANCE_PATH,
	DEFAULT_AUTO_EXCERPT_LENGTH,
	FLYLEAF_PLUGIN_ID,
	MAX_AUTO_EXCERPT_LENGTH,
} from "./appearance";
import { handleReactions } from "./reaction-route";
import { colorPalettes, DEFAULT_PALETTE, paletteIds } from "./palettes";

export function createPlugin({ locale, version }: { locale: keyof typeof messages; version: string }) {
	const copy = messages[locale];
	return definePlugin({
		id: FLYLEAF_PLUGIN_ID,
		displayName: "Flyleaf",
		version,
		capabilities: ["content:read", "users:read"],
		hooks: {
			"comment:beforeCreate": {
				errorPolicy: "abort",
				handler: async ({ comment }, { settings }) => {
					if (comment.collection !== "posts") return;
					if (comment.parentId && (await settings.get("enableCommentReplies")) === false) return false;
					if (splitCommentSketch(comment.body).sketch && (await settings.get("enableCommentSketch")) === false) return false;
				},
			},
		},
		storage: {
			reactions: { indexes: [["article", "emoji"]] },
		},
		routes: {
			reactions: {
				public: true,
				methods: ["POST"],
				request: { body: "json", maxBytes: 512, headers: ["origin"] },
				handler: handleReactions,
			},
			"published-posts": {
				methods: ["POST"],
				request: { body: "json" },
				permission: "content:read",
				handler: async ({ content }) => {
					if (!content) throw new Error("The Flyleaf article picker requires content:read");
					const items: Array<{ id: string; name: string }> = [];
					let cursor: string | undefined;
					do {
						const page = await content.list("posts", {
							where: { status: "published", locale },
							orderBy: { publishedAt: "desc" },
							limit: 100,
							cursor,
						});
						for (const post of page.items) {
							if (!post.slug) continue;
							const title = typeof post.data.title === "string" ? post.data.title.trim() : "";
							items.push({ id: post.id, name: title || post.slug });
						}
						cursor = page.cursor;
					} while (cursor);
					return { items };
				},
			},
		},
		admin: {
			pages: [{ path: APPEARANCE_PATH, label: copy.appearance, icon: "palette" }],
			portableTextBlocks: [
				{
					type: "flyleafDisclosure",
					label: copy.foldBlock,
					description: copy.foldHelp,
					icon: "code",
					category: "Flyleaf",
					fields: [
						{ type: "text_input", action_id: "title", label: copy.foldTitle },
						{
							type: "text_input",
							action_id: "markdown",
							label: copy.foldBody,
							placeholder: copy.foldHelp,
							multiline: true,
						},
					],
				},
				{
					type: "flyleafArticleReference",
					label: copy.articleReference,
					icon: "link",
					category: "Flyleaf",
					fields: [{
						type: "select",
						action_id: "id",
						label: copy.referenceTarget,
						options: [],
						optionsRoute: "published-posts",
					}],
				},
			],
			settingsSchema: {
				enableReactions: { type: "boolean", label: copy.enableReactions, default: false },
				enableCommentSketch: { type: "boolean", label: copy.enableCommentSketch, default: true },
				enableCommentReplies: { type: "boolean", label: copy.enableCommentReplies, default: true },
				showHomeSeries: { type: "boolean", label: copy.showHomeSeries, default: true },
				homeHeading: { type: "string", label: copy.homeHeading, default: "" },
				palette: {
					type: "select",
					label: copy.paletteTitle,
					default: DEFAULT_PALETTE,
					options: paletteIds.map((value) => ({ value, label: copy[colorPalettes[value].label] })),
				},
				signatureMediaId: { type: "string", label: copy.homeSignature, default: "" },
				signatureAlt: { type: "string", label: copy.signatureAlt, default: "" },
				layoutWidth: {
					type: "select",
					label: copy.layoutWidth,
					default: "narrow",
					options: [
						{ value: "narrow", label: copy.layoutNarrow },
						{ value: "wide", label: copy.layoutWide },
					],
				},
				readingPreset: {
					type: "select",
					label: copy.readingLayout,
					default: "book",
					options: [
						{ value: "book", label: copy.readingBook },
						{ value: "technical", label: copy.readingTechnical },
					],
				},
				autoExcerptLength: {
					type: "number",
					label: copy.autoExcerptLength,
					description: copy.autoExcerptLengthHelp,
					default: DEFAULT_AUTO_EXCERPT_LENGTH,
					min: 0,
					max: MAX_AUTO_EXCERPT_LENGTH,
				},
			},
		},
	});
}
