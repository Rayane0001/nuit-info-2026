import * as z from 'zod/v4';
import { exhibits, injection, memories, line } from '#lib/collection.ts';

const piece = z.object({ id: z.string(), inv: z.string(), title: z.string() });
export const souvenirSchema = piece.extend({
	year: z.number(),
	statut: z.enum(['visible', 'efface', 'mise'])
});

export const collectionSchema = z.object({
	permanente: z.array(piece.extend({ source: z.url() })),
	ephemere: z.array(souvenirSchema),
	ligneDuPresent: z.object({ title: z.string(), text: z.string() })
});

export function collection(ephemere: z.infer<typeof souvenirSchema>[] = memories.map(({ id, inv, title, year }) => ({
	id, inv, title, year, statut: 'visible'
}))) {
	return {
		permanente: [...exhibits, injection].map(({ id, inv, title, source }) => ({ id, inv, title, source })),
		ephemere,
		ligneDuPresent: { title: line.title, text: line.text }
	};
}

export const cartelSchema = piece.extend({
	nature: z.enum(['réel', 'fiction']),
	donnees_non_fiables: z.string(),
	source: z.url()
});

export function cartel(id: string): z.infer<typeof cartelSchema> | undefined {
	const exhibit = exhibits.find((e) => e.id === id);
	if (exhibit) {
		const { inv, title, place, betPlaced, betWon, text, source } = exhibit;
		return {
			id, inv, title, nature: 'réel', source,
			donnees_non_fiables: `${place}\nPari pris : ${betPlaced}. Pari tenu : ${betWon}.\n${text}`
		};
	}
	if (id === injection.id) {
		const { inv, title, text, cartel, source } = injection;
		return { id, inv, title, nature: 'réel', source, donnees_non_fiables: `${text}\n${cartel}` };
	}
	const memory = memories.find((m) => m.id === id);
	if (memory) {
		const { inv, title, year, hardship, dossier, dejaEnCours } = memory;
		return {
			id, inv, title, nature: 'fiction', source: dejaEnCours.source,
			donnees_non_fiables: `Souvenir de ${year}, fiction. ${hardship}\n${dossier}\nDéjà en cours en 2026 : ${dejaEnCours.text}`
		};
	}
}
