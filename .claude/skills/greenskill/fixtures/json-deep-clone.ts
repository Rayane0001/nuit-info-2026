export function cloneLedgerSnapshot<T>(state: T): T {
	return JSON.parse(JSON.stringify(state));
}
