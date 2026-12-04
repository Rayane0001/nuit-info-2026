/** Canvas drawings for the world's own pieces: the memory cartels of 2046 and the printed signs. The timeline frames reuse `gallery-textures.ts`. */
import { wrapClamp } from '#lib/gallery-textures.ts';

const INK = '#141413', SOFT = '#4a4843', PAPER = '#f5f0e6', VERMILION = '#c9332b', BRASS = '#a6894a';
const SERIF = '"EB Garamond Variable", Garamond, serif', MONO = '"IBM Plex Mono", monospace';
export const MEMORY_PX = [600, 800] as const;

export type MemoryCard = { inv: string; title: string; year: number; wall: 'premiere' | 'derniere'; hardship: string; alive: boolean; jetons: number };

export function drawMemory(cv: HTMLCanvasElement, m: MemoryCard) {
	const g = cv.getContext('2d')!, [w, h] = MEMORY_PX, ix = 44, maxW = w - ix * 2;
	g.fillStyle = m.alive ? PAPER : '#2a2723';
	g.fillRect(0, 0, w, h);
	g.strokeStyle = m.jetons ? VERMILION : m.alive ? INK : '#57524a';
	g.lineWidth = m.jetons ? 14 : 6;
	g.strokeRect(18, 18, w - 36, h - 36);
	g.textBaseline = 'alphabetic';
	if (!m.alive) {
		g.fillStyle = '#8f887c';
		g.font = `500 34px ${MONO}`;
		g.textAlign = 'center';
		g.fillText(m.inv, w / 2, h / 2 - 20);
		g.font = `italic 500 52px ${SERIF}`;
		g.fillText('Souvenir effacé', w / 2, h / 2 + 50);
		g.textAlign = 'left';
		return;
	}
	g.fillStyle = SOFT;
	g.font = `600 28px ${MONO}`;
	g.fillText(`${m.inv} · SOUVENIR`, ix, 84);
	g.fillStyle = BRASS;
	g.fillRect(ix, 104, maxW, 3);
	g.fillStyle = VERMILION;
	g.font = `700 130px ${MONO}`;
	g.fillText(String(m.year), ix - 6, 236);
	g.fillStyle = SOFT;
	g.font = `600 28px ${MONO}`;
	g.fillText(m.wall === 'premiere' ? 'PREMIÈRE FOIS' : 'DERNIÈRE FOIS', ix, 284);
	g.fillStyle = INK;
	g.font = `600 58px ${SERIF}`;
	wrapClamp(g, m.title, maxW, 4).forEach((ln, i) => g.fillText(ln, ix, 360 + i * 62));
	g.fillStyle = SOFT;
	g.font = `italic 400 36px ${SERIF}`;
	wrapClamp(g, m.hardship, maxW, 2).forEach((ln, i) => g.fillText(ln, ix, 660 + i * 42));
	if (m.jetons) {
		g.fillStyle = VERMILION;
		g.font = `700 30px ${MONO}`;
		g.fillText(`PROTÉGÉ${m.jetons > 1 ? ` × ${m.jetons}` : ''}`, ix, 752);
	}
}

/** A double door in dark wood: two leaves, moulded panels, brass handles, and the light of the room behind showing at the seam. */
export function drawDoor(cv: HTMLCanvasElement) {
	const g = cv.getContext('2d')!, { width: w, height: h } = cv;
	g.fillStyle = '#3a2c22';
	g.fillRect(0, 0, w, h);
	g.strokeStyle = '#231a14';
	g.lineWidth = 5;
	for (const x of [0, w / 2]) for (const [y, ph] of [[0.05, 0.4], [0.5, 0.45]]) g.strokeRect(x + w * 0.07, h * y, w * 0.36, h * ph);
	g.fillStyle = '#ffe9c8';
	g.fillRect(w / 2 - 2, 0, 4, h);
	g.fillStyle = BRASS;
	for (const x of [w / 2 - 26, w / 2 + 12]) g.fillRect(x, h * 0.46, 14, h * 0.09);
}

/** A printed museum sign: mono kicker over a serif line, ink on paper. */
export function drawSign(cv: HTMLCanvasElement, kicker: string, title: string, accent = false) {
	const g = cv.getContext('2d')!, { width: w, height: h } = cv;
	g.fillStyle = accent ? VERMILION : INK;
	g.fillRect(0, 0, w, h);
	// A gilt fillet inside the edge, and the name in gold leaf on the ink boards.
	g.strokeStyle = '#c9a24b';
	g.lineWidth = h * 0.025;
	g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
	g.fillStyle = PAPER;
	g.textAlign = 'center';
	g.font = `500 ${Math.round(h * 0.17)}px ${MONO}`;
	g.fillText(kicker.toUpperCase(), w / 2, h * 0.34, w * 0.9);
	let size = Math.round(h * 0.4);
	do g.font = `500 ${size}px ${SERIF}`;
	while (g.measureText(title).width > w * 0.9 && (size -= 2) > 10);
	if (!accent) g.fillStyle = '#ecd08a';
	g.fillText(title, w / 2, h * 0.8);
}
