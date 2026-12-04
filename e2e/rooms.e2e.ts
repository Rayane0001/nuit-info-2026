import { expect, test } from '@playwright/test';
import { failOnConsoleErrors } from './console.ts';

test('Salle des hasards: one call flips the card with its truth', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.goto('/hasards', { waitUntil: 'networkidle' });
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hasard ou bluff ?');
	await page.getByRole('button', { name: 'Je te crois' }).click();
	await expect(page.getByText(/^(Accident véritable|Bluff)/).first()).toBeVisible();
	await expect(page.getByRole('button', { name: 'Carte suivante' })).toBeVisible();
	noErrors();
});

test('Récolement: a room to walk, three tables for three anomalies, the AI proposes, the visitor stamps, the wall keeps both', async ({ page, request }) => {
	const noErrors = failOnConsoleErrors(page);
	// A hand is eight cards: the ledger needs at least seven rows, even on a database that starts empty.
	for (let t = 0; t < 3; t++) {
		const ticket = await (await request.post('/api/billets', { data: {} })).json();
		for (const jeton of [1, 2, 3]) expect((await request.post('/api/mises', { data: { ticket: ticket.id, jeton, memory: 'toit' } })).ok()).toBe(true);
	}

	await page.goto('/recolement', { waitUntil: 'networkidle' });
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Peut-on faire confiance à ce chiffre ?');
	// The one thing to read at a glance: the figure, and whether it can be trusted.
	const chiffre = page.locator('.chiffre');
	await expect(chiffre).toContainText(/\d %/);
	await expect(chiffre).toContainText('FIABLE');
	await expect(page.getByRole('link', { name: '← Musée' })).toBeInViewport();
	const compare = page.getByRole('region', { name: /Comparaison avant et après/ });
	const noted = page.getByRole('status').filter({ hasText: 'Tamponné' });
	/** The two pieces that say the same thing where they should not: found by what their names share. */
	const pair = async (pieces: ReturnType<typeof page.getByRole>, same: (name: string) => string) => {
		const seen = new Map<string, number>();
		for (let i = 0; i < (await pieces.count()); i++) {
			const key = same((await pieces.nth(i).getAttribute('aria-label')) ?? '');
			if (seen.has(key)) return i;
			seen.set(key, i);
		}
		throw new Error('No two pieces alike on the table');
	};

	// Table 1, a datum in double: the pieces are laid at once, two cards are the same, and the figure announced is doubtful.
	await page.getByRole('button', { name: 'Commencer à la table 1' }).click();
	await expect(page.getByRole('heading', { level: 2 })).toHaveText('Table 1 sur 3 · Donnée en double');
	await expect(chiffre).toContainText('DOUTEUX');
	const cartes = page.getByRole('button', { name: /^Carte \d+ :/ });
	await expect(cartes).toHaveCount(8);
	await cartes.nth(await pair(cartes, (name) => name.slice(name.indexOf(':')))).click();
	// The find is named, scored, and the two cards alone stay on the table.
	await expect(page.getByText('Compté deux fois', { exact: true })).toBeVisible();
	await expect(page.getByText(/^trouvé en \d+ s$/)).toBeVisible();
	await expect(page.getByRole('img', { name: '3 étoiles sur 3' })).toBeVisible();
	await expect(cartes).toHaveCount(2);
	// The room's AI gives its evidence and proposes; it does not decide.
	await expect(page.getByText(/^Le billet \S+ n° \d+ a posé son jeton \d deux fois sur le même souvenir : il est compté deux fois\.$/)).toBeVisible();
	await expect(page.getByText(/retirer la copie, le chiffre redevient exact\./)).toBeVisible();
	await expect(page.getByRole('button', { name: "Retirer la copie · proposé par l'IA" })).toBeVisible();
	for (const name of ['Avant', "Avec l'anomalie", 'Après correction']) await expect(compare.getByRole('columnheader', { name })).toBeVisible();
	await page.getByLabel('Le visiteur a cliqué deux fois').check();
	await page.getByRole('button', { name: 'Laisser à vérifier' }).click();
	await expect(noted).toContainText('À revérifier');
	// The visitor went against the AI: the journal keeps both, under the same seal.
	await expect(noted).toContainText('L’IA proposait l’inverse');
	await expect(chiffre).toContainText('À VÉRIFIER');

	// Table 2, an incoherent datum: the same jeton on two memories. The AI cannot know which is right and says so; the correction is an estimate, shown both ways.
	await page.getByRole('button', { name: 'Table suivante : Donnée incohérente →' }).click();
	await expect(page.getByRole('heading', { level: 2 })).toHaveText('Table 2 sur 3 · Donnée incohérente');
	const jetons = page.getByRole('button', { name: /^Jeton .+ posé sur / });
	await expect(jetons).toHaveCount(8);
	await jetons.nth(await pair(jetons, (name) => name.slice(0, name.indexOf(', posé sur')))).click();
	await expect(jetons).toHaveCount(2);
	await expect(page.getByText('Posé sur deux souvenirs', { exact: true })).toBeVisible();
	await expect(page.getByText(/laisser à vérifier\. Garder le premier ne serait qu'une estimation\./)).toBeVisible();
	await expect(compare.getByRole('columnheader', { name: 'Si la seconde ligne était la bonne' })).toBeVisible();
	await page.getByRole('button', { name: 'Garder le premier' }).click();
	await expect(noted).toContainText('Correction appliquée');
	await expect(chiffre).toContainText('ESTIMÉ');

	// Table 3, a missing datum: the counter and the rows disagree on one memory. The figure is put back from the counter, and called an estimate.
	await page.getByRole('button', { name: 'Table suivante : Donnée manquante →' }).click();
	await expect(page.getByRole('heading', { level: 2 })).toHaveText('Table 3 sur 3 · Donnée manquante');
	const dominos = page.getByRole('button', { name: /^Domino \d+ :/ });
	await expect(dominos).toHaveCount(7);
	await page.getByRole('button', { name: 'Montre-moi (IA)' }).click();
	await expect(page.getByText("montré par l'IA")).toBeVisible();
	await expect(page.getByRole('img', { name: '1 étoile sur 3' })).toBeVisible();
	await expect(dominos).toHaveCount(1);
	const [, compteur, lignes] = ((await dominos.getAttribute('aria-label')) ?? '').match(/compteur (\d+), registre (\d+) ligne/) ?? [];
	expect(Number(compteur) - Number(lignes)).toBe(1);
	await expect(page.getByText(new RegExp(`Le compteur a vu passer ${compteur} jetons`))).toBeVisible();
	await page.getByRole('button', { name: "Rétablir d’après le compteur · proposé par l'IA" }).click();
	await expect(noted).toContainText(/Enquête bouclée : \d ★ sur 9\./);
	await expect(chiffre).toContainText('ESTIMÉ');

	// The choice and its reason stay on the wall, with what the AI proposed.
	await page.getByRole('button', { name: 'Voir le mur du journal' }).click();
	// Both browsers of the suite write to the same journal: the rows are looked for, not counted from the top.
	const rows = page.locator('.journal-list li');
	await expect(rows.filter({ hasText: "Donnée manquante · l'IA proposait « Correction appliquée » : suivie" }).filter({ hasText: 'Cause : Une ligne perdue à la sauvegarde' }).first()).toBeVisible();
	await expect(rows.filter({ hasText: "Donnée en double · l'IA proposait « Correction appliquée » : le visiteur en a décidé autrement" }).filter({ hasText: 'Cause : Le visiteur a cliqué deux fois' }).first()).toBeVisible();
	await expect(page.getByText(/^Journal intact : \d+ décisions?, aucune modifiée après coup/)).toBeVisible();
	await expect(page.getByText(/^Le Récoleur \(IA\) a été suivi \d+ fois sur \d+\.$/)).toBeVisible();

	// The source data and the rule are one button away, on the lectern.
	const places = page.getByRole('navigation', { name: 'Aller à' }).getByRole('button');
	await places.filter({ hasText: 'Registre' }).click();
	await expect(page.getByText(/^\d+ ÷ \d+ = [\d,]+ %$/)).toBeVisible();
	await expect(page.getByText('Compteur et lignes d’accord')).toBeVisible();
	await expect(page.getByRole('region', { name: /Données sources/ }).getByRole('row')).not.toHaveCount(0);
	// Stepping back gives the room to walk again: its five places one button away, the three tables ticked.
	await page.getByRole('button', { name: /Reculer/ }).click();
	await expect(places).toHaveCount(5);
	await expect(page.getByRole('button', { name: /\(décidé\)$/ })).toHaveCount(3);
	noErrors();
});

test('an unknown room shows the themed 404', async ({ page }) => {
	const res = await page.goto('/salle-inconnue');
	expect(res?.status()).toBe(404);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rien ne va plus.');
});
