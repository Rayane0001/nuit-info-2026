export async function loadCartels(ids: string[], readCartel: (id: string) => Promise<string>) {
	const cartels: string[] = [];
	for (const id of ids) {
		cartels.push(await readCartel(id));
	}
	return cartels;
}
