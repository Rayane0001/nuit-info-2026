export function startLedgerPolling(refresh: () => void) {
	setInterval(() => {
		refresh();
	}, 5000);
}
