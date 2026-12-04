/** Canvas drawings for « La rotonde »: light pools, cartels, the held card and the slot ghost. Designed in fixed units, drawn at any scale. */
type Item = { year: number; title: string; kind: 'reussite' | 'nuit'; verdict?: boolean };
type Card = { title: string; kind: 'reussite' | 'nuit' };

const INK = '#141413', SOFT = '#4a4843', PAPER = '#f5f0e6', VERMILION = '#c9332b', BRASS = '#a6894a';
const SERIF = '"EB Garamond Variable", Garamond, serif', MONO = '"IBM Plex Mono", monospace';
/** Design units of each canvas; the texture is this times a scale factor. */
export const FRAME_UNITS = [768, 1024] as const, HAND_UNITS = [768, 432] as const, GHOST_UNITS = [512, 1012] as const;

export function wrapClamp(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
	const lines: string[] = [];
	let cur = '';
	for (const w of text.split(/\s+/)) {
		const next = cur ? `${cur} ${w}` : w;
		if (ctx.measureText(next).width > maxW && cur) (lines.push(cur), (cur = w));
		else cur = next;
	}
	if (cur) lines.push(cur);
	if (lines.length <= maxLines) return lines;
	const kept = lines.slice(0, maxLines);
	let last = kept[maxLines - 1].replace(/[.,;:!?»"\s]+$/, '');
	while (last.length > 1 && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, -1).trimEnd();
	return ((kept[maxLines - 1] = `${last}…`), kept);
}

/** Largest serif size from `sizes` whose wrap fits `maxLines` and `maxH` (the smallest one is ellipsised). */
function fitTitle(g: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number, sizes: number[], maxH = Infinity) {
	for (const size of sizes) {
		g.font = `600 ${size}px ${SERIF}`;
		const lines = wrapClamp(g, text, maxW, 99);
		if (lines.length <= maxLines && lines.length * size * 1.06 <= maxH) return { size, lines };
	}
	return { size: sizes.at(-1)!, lines: wrapClamp(g, text, maxW, maxLines) };
}

/** Single mono line shrunk until it fits `maxW`. */
function monoFit(g: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight = 600) {
	do g.font = `${weight} ${size}px ${MONO}`;
	while (g.measureText(text).width > maxW && (size -= 2) > 12);
}

const prep = (cv: HTMLCanvasElement, units: readonly [number, number]) => {
	const g = cv.getContext('2d')!;
	g.setTransform(cv.width / units[0], 0, 0, cv.height / units[1], 0, 0);
	return g;
};

export function drawRadial(cv: HTMLCanvasElement) {
	const g = cv.getContext('2d')!, r = cv.width / 2, gr = g.createRadialGradient(r, r, 2, r, r, r);
	for (const [s, a] of [[0, 1], [0.35, 0.65], [0.7, 0.2], [1, 0]] as const) gr.addColorStop(s, `rgba(255,255,255,${a})`);
	g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
}

/** A framing spotlight seen on the wall: a faint beam from above ending in a tall soft ellipse. */
export function drawSpot(cv: HTMLCanvasElement) {
	const sg = cv.getContext('2d')!;
	for (let y = 0; y < 290; y++) {
		const v = y / 290, hw = 24 + v * 92, lg = sg.createLinearGradient(128 - hw, y, 128 + hw, y);
		lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, `rgba(255,255,255,${(Math.sin(v * Math.PI) * 0.22).toFixed(3)})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
		sg.fillStyle = lg; sg.fillRect(128 - hw, y, hw * 2, 1);
	}
	sg.save(); sg.translate(128, 286); sg.scale(1, 1.68);
	const eg = sg.createRadialGradient(0, 0, 8, 0, 0, 118);
	for (const [s, a] of [[0, 1], [0.38, 0.88], [0.68, 0.36], [0.9, 0.07], [1, 0]] as const) eg.addColorStop(s, `rgba(255,255,255,${a})`);
	sg.fillStyle = eg; sg.beginPath(); sg.arc(0, 0, 118, 0, Math.PI * 2); sg.fill(); sg.restore();
}

function stamp(g: CanvasRenderingContext2D, label: string, ok: boolean, cx: number, cy: number, maxW: number, size: number) {
	g.save(); g.translate(cx, cy); g.rotate(ok ? -0.07 : 0.08);
	monoFit(g, label, maxW - 56, size, 700);
	const tw = g.measureText(label).width + 56, th = size * 1.55;
	g.strokeStyle = g.fillStyle = ok ? INK : VERMILION;
	g.lineWidth = 7; g.strokeRect(-tw / 2, -th / 2, tw, th); g.lineWidth = 3; g.strokeRect(-tw / 2 + 11, -th / 2 + 11, tw - 22, th - 22);
	g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, 2); g.restore();
}

/** A cartel on the wall, sized to be read from the wide shot: big year, big serif title, a rubber stamp once placed. */
export function drawFrame(cv: HTMLCanvasElement, item: Item) {
	const g = prep(cv, FRAME_UNITS), [w, h] = FRAME_UNITS, pad = 26, ix = 58, maxW = w - ix * 2;
	const tonight = item.year === 2026 && item.verdict === undefined;
	g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
	g.strokeStyle = item.verdict === false ? VERMILION : INK; g.lineWidth = 6; g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
	g.fillStyle = tonight ? VERMILION : INK; g.fillRect(pad, pad, w - pad * 2, 18);
	g.fillStyle = SOFT; monoFit(g, item.kind === 'reussite' ? "RÉUSSITE DE L'HUMANITÉ" : "NUIT DE L'INFO", maxW, 50);
	g.fillText(item.kind === 'reussite' ? "RÉUSSITE DE L'HUMANITÉ" : "NUIT DE L'INFO", ix, 108);
	g.fillStyle = BRASS; g.fillRect(ix, 132, maxW, 4);
	g.fillStyle = tonight ? VERMILION : INK; g.font = `700 184px ${MONO}`;
	g.fillText(String(item.year), ix - 8, 304);
	g.fillStyle = INK;
	const { size, lines } = fitTitle(g, item.title, maxW, 4, [116, 108, 100]);
	lines.forEach((ln, i) => g.fillText(ln, ix, 304 + 40 + size + i * size * 1.04));
	if (item.verdict !== undefined) stamp(g, item.verdict ? 'BIEN INVENTORIÉ' : 'MAL INVENTORIÉ', item.verdict, w / 2, 928, w - pad * 2 - 20, 66);
	else {
		g.fillStyle = BRASS; g.fillRect(ix, 868, maxW, 4);
		g.fillStyle = tonight ? VERMILION : SOFT; monoFit(g, tonight ? 'CE SOIR · 2026' : 'PREMIÈRE NUIT', maxW, 64, 700);
		g.fillText(tonight ? 'CE SOIR · 2026' : 'PREMIÈRE NUIT', ix, 950);
	}
}

/** The card held in hand: its title fills the card (never its year); the ink band is a mesh along the bottom. */
export function drawHand(cv: HTMLCanvasElement, card: Card) {
	const g = prep(cv, HAND_UNITS), [w, h] = HAND_UNITS, pad = 18, ix = 42, maxW = w - ix * 2;
	g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
	g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
	g.fillStyle = INK; g.fillRect(pad, pad, w - pad * 2, 12);
	g.fillStyle = SOFT; g.font = `600 30px ${MONO}`;
	g.fillText(card.kind === 'reussite' ? "RÉUSSITE DE L'HUMANITÉ" : "NUIT DE L'INFO", ix, 72);
	g.textAlign = 'right'; g.fillStyle = VERMILION; g.fillText('À DATER', w - ix, 72); g.textAlign = 'left';
	g.fillStyle = BRASS; g.fillRect(ix, 92, maxW, 3);
	g.fillStyle = INK;
	const top = 104, bottom = 372, fit = fitTitle(g, card.title, maxW, 3, Array.from({ length: 13 }, (_, i) => 92 - i * 4), bottom - top);
	const lh = fit.size * 1.06, y0 = top + (bottom - top - fit.lines.length * lh) / 2 + fit.size * 0.82;
	fit.lines.forEach((ln, i) => g.fillText(ln, ix, y0 + i * lh));
}

/** What an empty slot shows on hover: a pale ghost of the held card and « Placer ici ». */
export function drawGhost(cv: HTMLCanvasElement, card: Card) {
	const g = prep(cv, GHOST_UNITS);
	g.clearRect(0, 0, ...GHOST_UNITS);
	g.save(); g.globalAlpha = 0.35;
	g.fillStyle = PAPER; g.fillRect(10, 10, 492, 992);
	g.fillStyle = INK;
	fitTitle(g, card.title, 420, 5, [64, 56]).lines.forEach((ln, i) => g.fillText(ln, 46, 210 + i * 66));
	g.restore();
	g.fillStyle = VERMILION; g.fillRect(42, 660, 428, 116);
	g.strokeStyle = PAPER; g.lineWidth = 3; g.strokeRect(50, 668, 412, 100);
	g.fillStyle = PAPER; monoFit(g, 'PLACER ICI', 380, 56, 700); g.textAlign = 'center';
	g.fillText('PLACER ICI', 256, 738); g.textAlign = 'left';
}
