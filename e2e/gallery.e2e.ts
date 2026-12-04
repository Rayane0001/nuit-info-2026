import { inflateSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { failOnConsoleErrors } from './console.ts';

function pngColors(buf: Buffer): Set<string> {
	let off = 8;
	let width = 0, height = 0, channels = 4;
	const idat: Buffer[] = [];
	while (off < buf.length) {
		const len = buf.readUInt32BE(off);
		const type = buf.subarray(off + 4, off + 8).toString('ascii');
		const data = buf.subarray(off + 8, off + 8 + len);
		if (type === 'IHDR') {
			width = data.readUInt32BE(0);
			height = data.readUInt32BE(4);
			const colorType = data[9];
			channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 1;
		} else if (type === 'IDAT') idat.push(data);
		off += 12 + len;
	}
	const raw = inflateSync(Buffer.concat(idat));
	const stride = width * channels;
	const prev = new Uint8Array(stride);
	const cur = new Uint8Array(stride);
	const colors = new Set<string>();
	const paeth = (a: number, b: number, c: number) => {
		const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
		return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
	};
	for (let y = 0; y < height; y++) {
		const rowStart = y * (stride + 1);
		const filter = raw[rowStart];
		for (let i = 0; i < stride; i++) {
			const x = raw[rowStart + 1 + i];
			const a = i >= channels ? cur[i - channels] : 0;
			const b = prev[i];
			const c = i >= channels ? prev[i - channels] : 0;
			cur[i] = (x + (filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : filter === 4 ? paeth(a, b, c) : 0)) & 0xff;
		}
		if (y % 4 === 0) {
			for (let px = 0; px < width; px += 4) {
				const k = px * channels;
				colors.add(`${cur[k] >> 3},${cur[k + 1] >> 3},${cur[k + 2] >> 3}`);
			}
		}
		prev.set(cur);
	}
	return colors;
}

test('the 3D museum renders non-blank, and the written registre places objects alongside it', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.addInitScript(() => sessionStorage.setItem('bande-annonce', '1'));
	await page.goto('/', { waitUntil: 'networkidle' });
	const canvas = page.locator('canvas#commencer');
	await expect(canvas).toBeVisible();
	await page.waitForTimeout(800);

	const box = (await canvas.boundingBox())!;
	const shot = await page.screenshot({ clip: { x: Math.round(box.width * 0.2), y: Math.round(box.height * 0.45), width: Math.round(box.width * 0.6), height: Math.round(box.height * 0.4) } });
	expect(pngColors(shot).size).toBeGreaterThan(4);

	const toggle = page.getByRole('button', { name: 'Version texte', exact: true });
	await expect(page.locator('#tiroir')).toBeHidden();
	await toggle.click();
	await expect(page.locator('#tiroir')).toBeVisible();
	await page.getByRole('button', { name: /^Placer entre/ }).first().click();
	await expect(page.getByText(/^(Bien inventorié|Mal inventorié — c'était en \d{4})$/).first()).toBeVisible();
	noErrors();
});
