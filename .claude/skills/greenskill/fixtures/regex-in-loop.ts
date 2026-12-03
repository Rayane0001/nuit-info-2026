export function validInventoryIds(codes: string[]) {
	const out: string[] = [];
	for (const code of codes) {
		const pattern = new RegExp('^INV-\\d{4}$');
		if (pattern.test(code)) out.push(code);
	}
	return out;
}
