const edges = ["left", "right", "top", "bottom"] as const;
type Edge = (typeof edges)[number];
type DockPosition = { edge: Edge; offset: number };

const storageKey = "flyleaf:reading-dock";
const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

function readPosition(): DockPosition {
	try {
		const stored = JSON.parse(localStorage.getItem(storageKey) ?? "null");
		if (stored && edges.includes(stored.edge) && Number.isFinite(stored.offset)) {
			return { edge: stored.edge, offset: clamp(stored.offset, 1) };
		}
	} catch {}
	return { edge: "right", offset: 0.56 };
}

function visibleFocusables(container: HTMLElement) {
	return [...container.querySelectorAll<HTMLElement>(focusableSelector)].filter(
		(element) => !element.closest("[hidden]") && element.getClientRects().length > 0,
	);
}

export function initReadingDock(panel: HTMLElement) {
	const slot = panel.parentElement;
	const area = slot?.querySelector<HTMLElement>("[data-nav-dock-area]");
	const dock = area?.querySelector<HTMLButtonElement>("[data-nav-dock]");
	const dismiss = panel.querySelector<HTMLButtonElement>("[data-nav-dismiss]");
	if (!slot || !area || !dock || !dismiss) return;

	const mobile = matchMedia("(width < 48rem)");
	const backToTop = document.querySelector<HTMLElement>("[data-back-to-top-position]");
	let position = readPosition();
	let pointer: { id: number; x: number; y: number; left: number; top: number } | undefined;
	let dragged = false;
	let suppressClick = false;
	const bounds = () => {
		const { left, top, width, height } = area.getBoundingClientRect();
		const maxX = Math.max(0, width - dock.offsetWidth);
		const maxY = Math.max(0, height - dock.offsetHeight);
		const corner = backToTop?.getBoundingClientRect();
		const hasCorner = corner && corner.width > 0 && corner.height > 0;
		return {
			left, top, maxX, maxY,
			clearX: hasCorner ? clamp(corner.left - left - dock.offsetWidth - 8, maxX) : maxX,
			clearY: hasCorner ? clamp(corner.top - top - dock.offsetHeight - 8, maxY) : maxY,
		};
	};
	const move = (x: number, y: number, { clearX, clearY }: ReturnType<typeof bounds>, edge?: Edge) => {
		if (x > clearX && y > clearY) {
			if (edge === "right" || (edge !== "bottom" && y - clearY <= x - clearX)) y = clearY;
			else x = clearX;
		}
		dock.style.setProperty("--dock-x", `${x}px`);
		dock.style.setProperty("--dock-y", `${y}px`);
	};
	const render = () => {
		if (!mobile.matches) return;
		const limits = bounds();
		const { maxX, maxY } = limits;
		const vertical = position.edge === "left" || position.edge === "right";
		move(
			vertical ? (position.edge === "left" ? 0 : maxX) : maxX * position.offset,
			vertical ? maxY * position.offset : (position.edge === "top" ? 0 : maxY),
			limits,
			position.edge,
		);
	};
	const savePosition = () => {
		try {
			localStorage.setItem(storageKey, JSON.stringify(position));
		} catch {}
		render();
	};
	const close = (restoreFocus = false) => {
		if (!slot.hasAttribute("data-dock-open")) return;
		slot.removeAttribute("data-dock-open");
		dock.setAttribute("aria-expanded", "false");
		panel.removeAttribute("role");
		panel.removeAttribute("aria-modal");
		panel.removeAttribute("aria-labelledby");
		if (restoreFocus && mobile.matches) dock.focus({ preventScroll: true });
	};
	slot.setAttribute("data-dock-ready", "");
	render();
	window.addEventListener("resize", render, { passive: true });
	mobile.addEventListener("change", () => {
		close();
		render();
	});
	dismiss.addEventListener("click", () => close(true));
	slot.querySelector("[data-nav-shade]")?.addEventListener("click", () => close(true));
	document.addEventListener("keydown", (event) => {
		if (!slot.hasAttribute("data-dock-open")) return;
		if (event.key === "Escape") {
			event.preventDefault();
			close(true);
			return;
		}
		if (event.key === "Tab") {
			const items = visibleFocusables(panel);
			if (!items.length) return;
			const first = items[0];
			const last = items[items.length - 1];
			const active = document.activeElement;
			if (event.shiftKey) {
				if (active === first || !panel.contains(active)) {
					event.preventDefault();
					last.focus();
				}
			} else if (active === last || !panel.contains(active)) {
				event.preventDefault();
				first.focus();
			}
		}
	});
	const toggle = () => {
		if (slot.hasAttribute("data-dock-open")) {
			close(true);
			return;
		}
		slot.setAttribute("data-dock-open", "");
		dock.setAttribute("aria-expanded", "true");
		panel.setAttribute("role", "dialog");
		panel.setAttribute("aria-modal", "true");
		panel.setAttribute("aria-labelledby", "article-nav-heading");
		requestAnimationFrame(() => {
			if (slot.hasAttribute("data-dock-open")) dismiss.focus({ preventScroll: true });
		});
	};
	dock.addEventListener("click", () => {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		toggle();
	});
	dock.addEventListener("pointerdown", (event) => {
		if (event.button !== 0 || pointer) return;
		const { left, top } = dock.getBoundingClientRect();
		const areaRect = area.getBoundingClientRect();
		pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, left: left - areaRect.left, top: top - areaRect.top };
		dragged = false;
		dock.setPointerCapture(event.pointerId);
	});
	dock.addEventListener("pointermove", (event) => {
		if (!pointer || event.pointerId !== pointer.id) return;
		const dx = event.clientX - pointer.x;
		const dy = event.clientY - pointer.y;
		if (!dragged && Math.hypot(dx, dy) < 7) return;
		dragged = true;
		dock.setAttribute("data-dragging", "");
		const limits = bounds();
		move(clamp(pointer.left + dx, limits.maxX), clamp(pointer.top + dy, limits.maxY), limits);
	});
	const stopDrag = (event: PointerEvent) => {
		if (!pointer || event.pointerId !== pointer.id) return;
		pointer = undefined;
		dock.removeAttribute("data-dragging");
		if (event.type !== "pointerup" || !dragged) {
			if (dragged) render();
			return;
		}
		suppressClick = true;
		window.setTimeout(() => {
			suppressClick = false;
		}, 0);
		const areaRect = bounds();
		const { maxX, maxY } = areaRect;
		const { left, top } = dock.getBoundingClientRect();
		const leftGap = clamp(left - areaRect.left, maxX);
		const topGap = clamp(top - areaRect.top, maxY);
		const gaps = [leftGap, maxX - leftGap, topGap, maxY - topGap];
		const edge = edges[gaps.indexOf(Math.min(...gaps))];
		position = { edge, offset: edge === "left" || edge === "right" ? topGap / (maxY || 1) : leftGap / (maxX || 1) };
		savePosition();
	};
	dock.addEventListener("pointerup", stopDrag);
	dock.addEventListener("pointercancel", stopDrag);
	dock.addEventListener("lostpointercapture", stopDrag);
	return close;
}
