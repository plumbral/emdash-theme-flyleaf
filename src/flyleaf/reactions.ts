export const articleReactions = [
	{ id: "like", emoji: "👍", label: "reactionLike" },
	{ id: "love", emoji: "❤️", label: "reactionLove" },
	{ id: "joy", emoji: "😄", label: "reactionJoy" },
	{ id: "laugh", emoji: "😂", label: "reactionLaugh" },
	{ id: "wow", emoji: "😮", label: "reactionWow" },
	{ id: "think", emoji: "🤔", label: "reactionThink" },
	{ id: "sad", emoji: "😢", label: "reactionSad" },
	{ id: "angry", emoji: "😠", label: "reactionAngry" },
	{ id: "hug", emoji: "🫂", label: "reactionHug" },
	{ id: "celebrate", emoji: "🎉", label: "reactionCelebrate" },
	{ id: "sparkle", emoji: "✨", label: "reactionSparkle" },
	{ id: "watch", emoji: "👀", label: "reactionWatch" },
] as const;

export type ReactionId = (typeof articleReactions)[number]["id"];

export function isReactionId(value: unknown): value is ReactionId {
	return articleReactions.some(({ id }) => id === value);
}

export function isReactionReader(value: unknown): value is string {
	return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
}
