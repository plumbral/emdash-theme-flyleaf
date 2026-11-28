import { useEffect, useId, useState, type ReactNode, type SubmitEvent } from "react";
import { Banner, Button, Input, LayerCard, Loader, Radio, Select, Switch, useKumoToastManager } from "@cloudflare/kumo";
import {
	EditorHeader,
	MediaPickerModal,
	SaveButton,
	fetchMediaItem,
	fetchPluginSettings,
	updatePluginSettings,
	useLocale,
	type MediaItem,
} from "@emdash-cms/admin";
import messages from "../utils/messages.json";
import {
	APPEARANCE_PATH,
	DEFAULT_AUTO_EXCERPT_LENGTH,
	FLYLEAF_PLUGIN_ID,
	MAX_AUTO_EXCERPT_LENGTH,
	layoutWidth,
	readAppearance,
	readingPreset,
	type AppearanceSettings,
} from "./appearance";
import { colorPalettes, paletteIds, type PaletteId } from "./palettes";
import "./admin.css";

const interactionOptions = [
	{ key: "enableReactions", help: "reactionHelp" },
	{ key: "enableCommentSketch", help: "commentSketchHelp" },
	{ key: "enableCommentReplies", help: "commentRepliesHelp" },
] as const;

function AppearanceSection({ title, description, children }: {
	title: string;
	description?: string;
	children: ReactNode;
}) {
	const id = useId();

	return (
		<section aria-labelledby={id}>
			<h2 id={id} className="text-lg font-semibold leading-6">{title}</h2>
			{description && <p className="mt-1 text-sm leading-5 text-kumo-subtle">{description}</p>}
			<LayerCard className="mt-3 bg-kumo-base p-4">{children}</LayerCard>
		</section>
	);
}

function PalettePreview({ palette }: { palette: PaletteId }) {
	const { canvas, surface, ink, accent } = colorPalettes[palette].colors;

	return (
		<span className="flyleaf-palette-preview" aria-hidden="true" dir="ltr">
			{canvas.map((background, index) => (
				<span key={background} className="flyleaf-palette-preview__pane" style={{
					backgroundColor: background,
					color: ink[index],
				}}>
					<span className="flyleaf-palette-preview__sample" style={{ backgroundColor: surface[index] }}>
						Aa
						<span className="flyleaf-palette-preview__accent" style={{ backgroundColor: accent[index] }} />
					</span>
				</span>
			))}
		</span>
	);
}

function resolveAdminMessages(locale: string) {
	if (Object.hasOwn(messages, locale)) return messages[locale as keyof typeof messages];
	const normalized = locale.toLowerCase();
	if (normalized.startsWith("zh-tw") || normalized.startsWith("zh-hk") || normalized.startsWith("zh-mo") || normalized.startsWith("zh-hant")) {
		return messages["zh-TW"];
	}
	if (normalized.startsWith("zh")) return messages["zh-CN"];
	if (normalized.startsWith("ja")) return messages.ja;
	if (normalized.startsWith("ko")) return messages.ko;
	return messages.en;
}

function Appearance() {
	const { locale } = useLocale();
	const copy = resolveAdminMessages(locale);
	const toast = useKumoToastManager();
	const formId = useId();
	const [settings, setSettings] = useState<AppearanceSettings>();
	const [saved, setSaved] = useState<AppearanceSettings>();
	const [excerptLengthInput, setExcerptLengthInput] = useState("");
	const [media, setMedia] = useState<MediaItem>();
	const [pickerOpen, setPickerOpen] = useState(false);
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState(false);
	const [loadError, setLoadError] = useState(false);

	useEffect(() => {
		const controller = new AbortController();
		async function load() {
			try {
				const { values } = await fetchPluginSettings(FLYLEAF_PLUGIN_ID);
				const appearance = readAppearance(values);
				const item = appearance.signatureMediaId
					? await fetchMediaItem(appearance.signatureMediaId).catch(() => undefined)
					: undefined;
				if (controller.signal.aborted) return;
				setMedia(item);
				setSettings(appearance);
				setSaved(appearance);
				setExcerptLengthInput(String(appearance.autoExcerptLength));
			} catch {
				if (!controller.signal.aborted) setLoadError(true);
			}
		}
		void load();
		return () => controller.abort();
	}, []);

	const trimmedExcerptLength = excerptLengthInput.trim();
	const parsedExcerptLength = /^\d+$/.test(trimmedExcerptLength) ? Number(trimmedExcerptLength) : Number.NaN;
	const excerptLengthValid =
		Number.isSafeInteger(parsedExcerptLength) &&
		parsedExcerptLength >= 0 &&
		parsedExcerptLength <= MAX_AUTO_EXCERPT_LENGTH;
	const changes = settings && saved
		? Object.fromEntries(Object.entries(settings).filter(([key, value]) => (
			value !== saved[key as keyof AppearanceSettings]
		)))
		: {};
	const dirty = Object.keys(changes).length > 0;
	const canSave = dirty && excerptLengthValid;
	const selectedMedia = media?.id === settings?.signatureMediaId ? media : undefined;

	function update(patch: Partial<AppearanceSettings>) {
		setSettings((current) => current && { ...current, ...patch });
		setSaveError(false);
	}

	async function save(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!settings || !canSave || saving) return;
		setSaving(true);
		setSaveError(false);
		try {
			const { values } = await updatePluginSettings(FLYLEAF_PLUGIN_ID, changes);
			const appearance = readAppearance(values);
			if (appearance.signatureMediaId !== settings.signatureMediaId) {
				const item = appearance.signatureMediaId
					? await fetchMediaItem(appearance.signatureMediaId).catch(() => undefined)
					: undefined;
				setMedia(item);
			}
			setSettings(appearance);
			setSaved(appearance);
			setExcerptLengthInput(String(appearance.autoExcerptLength));
			toast.add({ title: copy.appearanceSaved, variant: "success", timeout: 3000 });
		} catch {
			setSaveError(true);
		} finally {
			setSaving(false);
		}
	}

	return (
		<div className="mx-auto max-w-4xl pb-6">
			<EditorHeader actions={settings && (
				<SaveButton
					type="submit"
					form={formId}
					isDirty={canSave}
					isSaving={saving}
					saveLabel={copy.appearanceSave}
				/>
			)}>
				<h1 className="text-2xl font-semibold leading-tight">{copy.appearance}</h1>
				<p className="mt-1.5 text-sm leading-5 text-kumo-subtle">{copy.appearanceDescription}</p>
			</EditorHeader>
			<div className="mt-6">
				{loadError && <Banner variant="error" description={copy.appearanceLoadError} role="alert" />}
				{!loadError && !settings && (
					<LayerCard className="flex items-center gap-2 p-4 text-sm text-kumo-subtle" role="status">
						<Loader size="sm" aria-label={copy.appearanceLoading} />
						<span aria-hidden="true">{copy.appearanceLoading}</span>
					</LayerCard>
				)}
				{settings && (
					<form id={formId} onSubmit={save} className="grid gap-6">
						{saveError && <Banner variant="error" description={copy.appearanceSaveError} role="alert" />}
						<AppearanceSection title={copy.paletteTitle}>
							<Radio.Group<PaletteId>
								name="palette"
								value={settings.palette}
								onValueChange={(palette) => update({ palette })}
								disabled={saving}
							>
								<Radio.Legend className="sr-only">{copy.paletteTitle}</Radio.Legend>
								<div className="flyleaf-palette-grid">
									{paletteIds.map((id) => {
										const palette = colorPalettes[id];
										return (
											<Radio.Item<PaletteId>
												key={id}
												value={id}
												appearance="card"
												label={
													<span className="flyleaf-palette-label">
														{copy[palette.label]}
														<PalettePreview palette={id} />
													</span>
												}
											/>
										);
									})}
								</div>
							</Radio.Group>
						</AppearanceSection>
						<AppearanceSection title={copy.layoutSection}>
							<div className="grid gap-4 sm:grid-cols-2">
								<Select
									label={copy.layoutWidth}
									description={copy.layoutWidthHelp}
									className="w-full"
									value={settings.layoutWidth}
									onValueChange={(value) => update({ layoutWidth: layoutWidth(value) })}
									items={{ narrow: copy.layoutNarrow, wide: copy.layoutWide }}
									disabled={saving}
								/>
								<Select
									label={copy.readingLayout}
									description={copy.readingLayoutHelp}
									className="w-full"
									value={settings.readingPreset}
									onValueChange={(value) => update({ readingPreset: readingPreset(value) })}
									items={{ book: copy.readingBook, technical: copy.readingTechnical }}
									disabled={saving}
								/>
							</div>
							<div className="mt-5 border-t border-kumo-line pt-4">
								<Input
									type="number"
									inputMode="numeric"
									min={0}
									max={MAX_AUTO_EXCERPT_LENGTH}
									step={1}
									className="w-full sm:max-w-xs"
									label={copy.autoExcerptLength}
									description={copy.autoExcerptLengthHelp}
									placeholder={String(DEFAULT_AUTO_EXCERPT_LENGTH)}
									value={excerptLengthInput}
									error={excerptLengthValid ? undefined : copy.autoExcerptLengthError}
									variant={excerptLengthValid ? "default" : "error"}
									onChange={(event) => {
										const raw = event.currentTarget.value;
										setExcerptLengthInput(raw);
										setSaveError(false);
										const trimmed = raw.trim();
										if (!/^\d+$/.test(trimmed)) return;
										const next = Number(trimmed);
										if (Number.isSafeInteger(next) && next >= 0 && next <= MAX_AUTO_EXCERPT_LENGTH) {
											update({ autoExcerptLength: next });
										}
									}}
									onBlur={() => {
										if (excerptLengthValid) setExcerptLengthInput(String(parsedExcerptLength));
									}}
									disabled={saving}
								/>
							</div>
							<div className="mt-5 border-t border-kumo-line pt-4">
								<Switch
									type="button"
									label={copy.showHomeSeries}
									checked={settings.showHomeSeries}
									onCheckedChange={(showHomeSeries) => update({ showHomeSeries })}
									aria-describedby={formId + "-series-help"}
									disabled={saving}
								/>
								<p id={formId + "-series-help"} className="mt-2 text-sm text-kumo-subtle">
									{copy.showHomeSeriesHelp}
								</p>
							</div>
						</AppearanceSection>
						<AppearanceSection title={copy.readerInteraction}>
							<div className="divide-y divide-kumo-line">
								{interactionOptions.map(({ key, help }) => {
									const descriptionId = formId + "-" + key;
									return (
										<div key={key} className="py-3 first:pt-0 last:pb-0">
											<Switch
												type="button"
												label={copy[key]}
												checked={settings[key]}
												onCheckedChange={(checked) => update({ [key]: checked })}
												aria-describedby={descriptionId}
												disabled={saving}
											/>
											<p id={descriptionId} className="mt-2 text-sm text-kumo-subtle">{copy[help]}</p>
										</div>
									);
								})}
							</div>
						</AppearanceSection>
						<AppearanceSection title={copy.home}>
							<div className="grid gap-3">
								<Input
									label={copy.homeHeading}
									maxLength={96}
									placeholder={copy.homeTitle}
									value={settings.homeHeading}
									onChange={(event) => update({ homeHeading: event.currentTarget.value })}
									disabled={saving}
								/>
								<div className="border-t border-kumo-line pt-3">
									<h3 className="text-sm font-medium">{copy.homeSignature}</h3>
									<p className="mt-1 text-sm text-kumo-subtle">{copy.homeSignatureHelp}</p>
								</div>
								{selectedMedia && (
									<div className="flex h-20 w-40 items-center justify-center rounded-lg border border-kumo-line bg-kumo-elevated p-2">
										<img src={selectedMedia.url} width="120" height="64" className="max-h-full max-w-full object-contain" alt={settings.signatureAlt} />
									</div>
								)}
								{!selectedMedia && settings.signatureMediaId && (
									<p className="text-sm text-kumo-subtle">{copy.signatureUnavailable}</p>
								)}
								<div className="flex flex-wrap gap-2">
									<Button type="button" variant="secondary" disabled={saving} onClick={() => setPickerOpen(true)}>
										{copy.signatureChoose}
									</Button>
									{settings.signatureMediaId && (
										<Button type="button" variant="ghost" disabled={saving} onClick={() => {
											setMedia(undefined);
											update({ signatureMediaId: "", signatureAlt: "" });
										}}>
											{copy.signatureRemove}
										</Button>
									)}
								</div>
								{settings.signatureMediaId && (
									<Input
										label={copy.signatureAlt}
										value={settings.signatureAlt}
										onChange={(event) => update({ signatureAlt: event.currentTarget.value })}
										disabled={saving}
									/>
								)}
							</div>
						</AppearanceSection>
						<div className="flex justify-end">
							<SaveButton
								type="submit"
								isDirty={canSave}
								isSaving={saving}
								saveLabel={copy.appearanceSave}
								announce={false}
							/>
						</div>
					</form>
				)}
			</div>
			<MediaPickerModal
				open={pickerOpen}
				onOpenChange={setPickerOpen}
				onSelect={(item) => {
					setMedia(item);
					update({ signatureMediaId: item.id, signatureAlt: item.alt ?? "" });
				}}
				mimeTypeFilter="image/"
				mediaKind="image"
				hideUrlInput
				localOnly
			/>
		</div>
	);
}

export const pages = { [APPEARANCE_PATH]: Appearance };
