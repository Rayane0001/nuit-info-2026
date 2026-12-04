/**
 * Which shortcut a key press is: a lower-case key name, `go` for Space or Enter, or nothing at all
 * when the key belongs to the control that has the focus (a button keeps its own Space and Enter, a field its digits).
 */
export function touche(e: KeyboardEvent, pause: boolean): string {
	if (pause || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return '';
	const on = e.target as HTMLElement;
	if (on.matches?.('input, select, textarea')) return '';
	if (e.key === ' ' || e.key === 'Enter') return on.matches?.('button, a') ? '' : 'go';
	return e.key.toLowerCase();
}

/** A button clicked with the mouse gives the focus back: Space then plays the table, not that button a second time. */
export function relache(e: MouseEvent) {
	if (e.detail && (e.target as Element).closest?.('.jeu button, .outils button')) (document.activeElement as HTMLElement | null)?.blur();
}
