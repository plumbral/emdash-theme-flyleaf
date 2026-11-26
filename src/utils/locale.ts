import { getI18nConfig } from "emdash";
import messages from "./messages.json";

type Locale = keyof typeof messages;
type Message = keyof (typeof messages)["zh-CN"];

export function getSiteLocale(): Locale {
	const locale = getI18nConfig()?.defaultLocale ?? "zh-CN";
	return Object.hasOwn(messages, locale) ? (locale as Locale) : "zh-CN";
}

export function t(key: Message, values: Record<string, string | number> = {}): string {
	return messages[getSiteLocale()][key].replace(/\{(\w+)\}/g, (_, name: string) =>
		String(values[name] ?? ""),
	);
}

export function siteTimeZone(value?: string | null) {
	try {
		return new Intl.DateTimeFormat("en", { timeZone: value || "UTC" }).resolvedOptions().timeZone;
	} catch {
		return "UTC";
	}
}

export function yearInTimeZone(date: Date, timeZone: string) {
	return new Intl.DateTimeFormat("en", { year: "numeric", timeZone }).format(date);
}

export function formatDate(date: Date, style: "long" | "short" | "monthDay" = "short", timeZone = "UTC"): string {
	const locale = getSiteLocale();
	const month = style === "long" ? "long" : locale === "en" ? "short" : "numeric";
	return new Intl.DateTimeFormat(locale, {
		year: style === "monthDay" ? undefined : "numeric",
		month,
		day: "numeric",
		timeZone,
	}).format(date);
}
