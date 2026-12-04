import type { Symbole } from './rouleaux.ts';

/** The five slot symbols, drawn by hand in a square of `s` pixels whose top-left corner is the origin: no image file, no emoji font. */
export function dessiner(c: CanvasRenderingContext2D, symbole: Symbole, s: number) {
	const disc = (x: number, y: number, r: number, fill: string) => {
		c.beginPath();
		c.arc(x * s, y * s, r * s, 0, Math.PI * 2);
		c.fillStyle = fill;
		c.fill();
	};
	c.save();
	c.lineCap = 'round';
	c.lineJoin = 'round';
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	if (symbole === 'sept') {
		c.font = `900 ${0.78 * s}px Georgia, "Times New Roman", serif`;
		c.lineWidth = 0.07 * s;
		c.strokeStyle = '#f5f0e6';
		c.strokeText('7', 0.5 * s, 0.54 * s);
		c.fillStyle = '#d63a30';
		c.fillText('7', 0.5 * s, 0.54 * s);
	} else if (symbole === 'bar') {
		c.fillStyle = '#141413';
		c.fillRect(0.1 * s, 0.32 * s, 0.8 * s, 0.36 * s);
		c.strokeStyle = '#c9a85a';
		c.lineWidth = 0.035 * s;
		c.strokeRect(0.1 * s, 0.32 * s, 0.8 * s, 0.36 * s);
		c.font = `700 ${0.27 * s}px "IBM Plex Mono", ui-monospace, monospace`;
		c.fillStyle = '#f5f0e6';
		c.fillText('BAR', 0.5 * s, 0.51 * s);
	} else if (symbole === 'cloche') {
		c.fillStyle = '#e0b84a';
		c.beginPath();
		c.moveTo(0.2 * s, 0.7 * s);
		c.quadraticCurveTo(0.3 * s, 0.62 * s, 0.3 * s, 0.42 * s);
		c.quadraticCurveTo(0.3 * s, 0.18 * s, 0.5 * s, 0.18 * s);
		c.quadraticCurveTo(0.7 * s, 0.18 * s, 0.7 * s, 0.42 * s);
		c.quadraticCurveTo(0.7 * s, 0.62 * s, 0.8 * s, 0.7 * s);
		c.closePath();
		c.fill();
		disc(0.5, 0.78, 0.07, '#a6894a');
		disc(0.5, 0.15, 0.045, '#a6894a');
	} else if (symbole === 'citron') {
		c.translate(0.5 * s, 0.52 * s);
		c.rotate(-0.5);
		c.fillStyle = '#f2d024';
		c.beginPath();
		c.ellipse(0, 0, 0.36 * s, 0.25 * s, 0, 0, Math.PI * 2);
		c.fill();
		c.beginPath();
		c.ellipse(0.36 * s, 0, 0.06 * s, 0.05 * s, 0, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#4f8a4a';
		c.beginPath();
		c.ellipse(-0.3 * s, -0.2 * s, 0.13 * s, 0.06 * s, 0.6, 0, Math.PI * 2);
		c.fill();
	} else {
		c.strokeStyle = '#4f8a4a';
		c.lineWidth = 0.045 * s;
		c.beginPath();
		c.moveTo(0.33 * s, 0.62 * s);
		c.quadraticCurveTo(0.4 * s, 0.3 * s, 0.62 * s, 0.16 * s);
		c.quadraticCurveTo(0.66 * s, 0.4 * s, 0.68 * s, 0.6 * s);
		c.stroke();
		disc(0.32, 0.68, 0.17, '#d63a30');
		disc(0.68, 0.7, 0.17, '#d63a30');
		disc(0.27, 0.63, 0.045, '#f5b8b0');
		disc(0.63, 0.65, 0.045, '#f5b8b0');
	}
	c.restore();
}
