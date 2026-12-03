const IDS = ['m-2033', 'm-2035', 'm-2037', 'm-2039', 'm-2040', 'm-2041'];

function fakeReadCartel(id) {
	return new Promise((resolve) => setTimeout(() => resolve(`cartel:${id}`), 4));
}

export default async function loadSequential() {
	const out = [];
	for (const id of IDS) {
		out.push(await fakeReadCartel(id));
	}
	return out;
}
