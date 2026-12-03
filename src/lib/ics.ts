/** The Nuit starts on the first Thursday of December, at 16:39. */
export function inauguration(year = 2046): Date {
	const d = new Date(year, 11, 1, 16, 39);
	d.setDate(1 + ((4 - d.getDay() + 7) % 7));
	return d;
}

export const frenchDate = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export function ics(titles: string[], d = inauguration()): string {
	const pad = (n: number) => String(n).padStart(2, '0');
	const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
	const esc = (s: string) => s.replace(/[\\,;]/g, (c) => `\\${c}`);
	const desc = titles.length ? `Souvenirs ramenés : ${titles.join(' / ')}` : 'Aucun souvenir ramené : les 20 Nuits restent à écrire.';
	return [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//Inventaire avant oubli//Nuit de l Info 2026//FR',
		'BEGIN:VEVENT',
		`UID:inauguration-${stamp}@inventaire-avant-oubli`,
		`DTSTAMP:${stamp}`,
		`DTSTART:${stamp}`,
		'DURATION:PT15H22M',
		`SUMMARY:${esc("Inauguration — 40e Nuit de l'Info")}`,
		`DESCRIPTION:${esc(`Pari pris le 3 décembre 2026. ${desc}`)}`,
		'END:VEVENT',
		'END:VCALENDAR'
	].join('\r\n');
}
