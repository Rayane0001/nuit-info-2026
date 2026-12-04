import { expect, test, type Page } from '@playwright/test';
import { failOnConsoleErrors } from './console.ts';

const counter = (page: Page) => page.locator('.compteur strong');
const etat = (page: Page) => page.locator('.etat');
const rules = (page: Page) => page.getByRole('dialog');
const chip = (page: Page, value: number) => page.getByRole('button', { name: `Jeton de ${value}` });
/** Deal n° 3, without animation, sent straight to a table; its rules come up by themselves the first time. */
async function sit(page: Page, table: string, title: string) {
	await page.getByRole('navigation', { name: 'Aller à une table' }).getByRole('button', { name: table }).click();
	await expect(rules(page).getByRole('heading', { name: title })).toBeVisible();
	await expect(rules(page).getByText('Exemple')).toBeVisible();
	await rules(page).getByRole('button', { name: /J'ai compris/ }).click();
	await expect(rules(page)).toBeHidden();
}
async function open(page: Page) {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/casino?donne=3', { waitUntil: 'networkidle' });
}

test('3D room: a real roulette, 0 to 36, explained by one example and played with one key', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/hasards');
	await page.getByRole('link', { name: /Entrer dans la salle/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rachetez un souvenir');
	await expect(counter(page)).toHaveText('100');

	await page.goto('/casino?donne=3', { waitUntil: 'networkidle' });
	// Deal n° 3 plays for the fourth memory of the museum, named on the door.
	await expect(page.getByText('Dernière nuit passée dehors faute de toit')).toBeVisible();
	await page.getByRole('button', { name: 'Jouer sans marcher' }).click();
	await expect(rules(page).getByRole('heading', { name: 'La roulette' })).toBeVisible();
	await expect(rules(page).getByText(/Vous posez 10 jetons sur Rouge/)).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(rules(page)).toBeHidden();

	// Deal n° 3 opens on the 26, a black pocket: 10 jetons on Noir come back doubled.
	const spin = page.getByRole('button', { name: /Lancer la bille/ });
	const onMat = page.locator('.engage strong');
	await expect(spin).toBeDisabled();
	await expect(chip(page, 10)).toHaveAttribute('aria-pressed', 'true');
	// The mat is the one of a real table: a case is clicked, the jeton lies on it, and nothing else moves.
	await page.getByRole('button', { name: /^Noir, paie 2 fois/ }).click();
	await expect(etat(page)).toHaveText('10 sur Noir. Espace lance la bille.');
	await expect(onMat).toHaveText('10');
	// The case was clicked with the mouse: Space plays the table, not that case again.
	await page.keyboard.press('Space');
	await expect(etat(page)).toHaveText('26 noir. Gagné : +10 jetons.');
	await expect(counter(page)).toHaveText('110');
	await expect(page.getByRole('button', { name: /^26 noir, paie 36 fois, numéro sorti/ })).toBeVisible();
	// The bet stays where it was laid: the same button plays the next coup, under the same name.
	await expect(page.getByRole('button', { name: /^Noir, paie 2 fois, touche 2, 10 misés/ })).toBeVisible();
	await expect(spin).toBeEnabled();
	// Keys 1 to 6 lay on the six even chances, Retour arrière clears the mat.
	await page.keyboard.press('3');
	await expect(page.getByRole('button', { name: /^Pair, paie 2 fois, touche 3, 10 misés/ })).toBeVisible();
	await expect(onMat).toHaveText('20');
	await page.keyboard.press('Backspace');
	await expect(onMat).toHaveText('0');
	await expect(spin).toBeDisabled();
	await expect(counter(page)).toHaveText('110');
	// One coup played: the museum passport is stamped for this room.
	await expect(page.getByText(/^Tampon obtenu · 1 \/ 4/)).toBeVisible();

	// R brings the rules back, R or Échap sends them away, and the table is still there.
	await page.keyboard.press('r');
	await expect(rules(page).getByRole('heading', { name: 'La roulette' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(rules(page)).toBeHidden();
	await expect(page.getByRole('button', { name: /Quitter/ })).toBeVisible();
	await page.getByRole('button', { name: /Quitter/ }).click();
	// The Gardien's desk stays shut below 500 jetons.
	await expect(page.getByRole('button', { name: /^Le Gardien/ })).toBeDisabled();
	noErrors();
});

test('3D room: the slot machine pays three of a kind on the middle line, the race pays its odds', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await open(page);
	await page.getByRole('button', { name: 'Jouer sans marcher' }).click();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: /Quitter/ }).click();

	await sit(page, 'Machine à sous', 'La machine à sous');
	// The paytable is drawn with the symbols of the reels.
	await page.keyboard.press('r');
	await expect(rules(page).getByRole('rowheader', { name: 'Trois sept' })).toBeVisible();
	await expect(rules(page).getByRole('row', { name: /Trois sept/ })).toContainText('×100');
	await page.keyboard.press('r');
	await expect(rules(page)).toBeHidden();
	await page.keyboard.press('Space');
	await expect(etat(page)).toHaveText(/^(Sept|BAR|Cloche|Citron|Cerise) · (Sept|BAR|Cloche|Citron|Cerise) · (Sept|BAR|Cloche|Citron|Cerise)\. /);
	const line = (await etat(page).textContent())!;
	const won = Number(line.match(/\+(\d+) jetons/)?.[1] ?? -10);
	await expect(counter(page)).toHaveText(String(100 + won));
	await page.getByRole('button', { name: /Quitter/ }).click();

	await sit(page, 'Course', 'La course');
	const start = page.getByRole('button', { name: /Départ/ });
	await expect(start).toBeDisabled();
	await page.keyboard.press('4');
	await expect(etat(page)).toHaveText("Votre pari : n° 4, Tortue. S'il gagne : ×8.");
	const slips = page.getByRole('group', { name: 'Votre animal' }).getByRole('button');
	await expect(slips).toHaveCount(4);
	// One slip per animal, numbered as on its back; the one bet on says so beyond its colour.
	await expect(slips.nth(3)).toHaveText(/4\s*Tortue\s*Outsider\s*×8/);
	await expect(slips.nth(3)).toHaveAttribute('aria-pressed', 'true');
	await expect(slips.nth(0)).toHaveAttribute('aria-pressed', 'false');
	await expect(start).toBeEnabled();
	const before = Number(await counter(page).textContent());
	await page.keyboard.press('Space');
	await expect(etat(page)).toHaveText(/^(Cheval|Lévrier|Lièvre|Tortue) gagne, devant /);
	const first = (await etat(page).textContent())!.startsWith('Tortue');
	await expect(counter(page)).toHaveText(String(before + (first ? 70 : -10)));
	noErrors();
});

test('3D room: at blackjack the AI advises the play and says why, and counts when it was followed', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await open(page);
	await page.getByRole('button', { name: 'Jouer sans marcher' }).click();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: /Quitter/ }).click();
	await sit(page, 'Blackjack', 'Le blackjack');

	await page.getByRole('button', { name: /Distribuer/ }).click();
	await expect(etat(page)).toHaveText(/^Vous : .+ \(\d+\)\. La banque : \S+ et une carte cachée\.$/);
	await expect(counter(page)).toHaveText('90');
	// A hand in progress keeps the visitor at the table.
	await expect(page.getByRole('button', { name: /Quitter/ })).toBeDisabled();
	await page.keyboard.press('c');
	const avis = page.locator('.avis');
	await expect(avis).toHaveText(/^L'IA conseille : (Tirer|Rester|Doubler)\. .+/);
	const advised = (await avis.textContent())!.match(/conseille : (\w+)/)![1];
	await page.keyboard.press('s');
	await expect(etat(page)).toHaveText(/(Vous gagnez la main|Égalité|La banque gagne la main|La banque saute)\./);
	await expect(page.getByText(`Conseils de l'IA suivis : ${advised === 'Rester' ? 1 : 0} sur 1`)).toBeVisible();
	await expect(page.getByRole('button', { name: /Distribuer/ })).toBeEnabled();
	noErrors();
});

test('3D room: 500 jetons open the desk of the Gardien, and beating it buys the memory back', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await open(page);
	await page.getByRole('button', { name: 'Jouer sans marcher' }).click();
	await page.keyboard.press('Enter');
	await expect(rules(page)).toBeHidden();
	// 50 jetons on the number that deal n° 3 draws first: thirty-six times the stake, a jackpot.
	// The stake is a jeton picked up: by click, or with the arrows.
	await chip(page, 50).click();
	await expect(chip(page, 50)).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('ArrowLeft');
	await expect(chip(page, 25)).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('ArrowRight');
	await expect(chip(page, 50)).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: /^26 noir, paie 36 fois/ }).click();
	await expect(page.getByRole('button', { name: /^26 noir, paie 36 fois, 50 misés/ })).toBeVisible();
	await page.getByRole('button', { name: /Lancer la bille/ }).click();
	await expect(counter(page)).toHaveText('1850');
	await expect(page.locator('.fete')).toHaveText(/Jackpot\s*\+1750/);
	await page.getByRole('button', { name: /Quitter/ }).click();

	await sit(page, 'Le Gardien', 'Le Gardien');
	const won = page.getByRole('heading', { name: 'Souvenir racheté.' });
	const deal = page.getByRole('button', { name: /Défier le Gardien|Manche suivante/ });
	// The Gardien sees the visitor's cards: standing low never wins, so the visitor draws to 17, duel after duel.
	const stand = page.getByRole('button', { name: /Rester/ });
	const ready = deal.and(page.locator(':enabled'));
	for (let hand = 0; hand < 40 && !(await won.isVisible()); hand++) {
		await deal.click();
		// Dealt: either it is the visitor's turn, or a blackjack has already ended the hand.
		await expect(stand.and(page.locator(':enabled')).or(ready).or(won).first()).toBeVisible();
		while (await page.evaluate(() => Array.from(document.querySelectorAll<HTMLButtonElement>('.barre button')).some((b) => b.textContent!.includes('Rester') && !b.disabled))) {
			const line = (await etat(page).textContent())!;
			await page.keyboard.press(Number(line.match(/^Vous : [^(]+\((\d+)\)/)![1]) < 17 ? 't' : 's');
			await expect(etat(page)).not.toHaveText(line);
		}
		await expect(ready.or(won).first()).toBeVisible();
	}
	await expect(won).toBeVisible();
	await expect(page.getByText(/« Dernière nuit passée dehors faute de toit » est à vous/)).toBeVisible();
	expect(await page.evaluate(() => [localStorage.getItem('souvenir-rachete'), localStorage.getItem('pastille-hasards')])).toEqual(['toit', '1']);
	await expect(page.getByRole('link', { name: 'Retour au couloir' })).toHaveAttribute('href', '/');
	await page.getByRole('button', { name: 'Nouvelle donne' }).click();
	await expect(counter(page)).toHaveText('100');
	noErrors();
});

test('3D room: the visitor walks with the keyboard, sits at the table in reach, leaves it and changes view', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.goto('/casino?donne=3', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Entrer dans la salle' }).click();
	const view = page.getByRole('button', { name: /^Changer de vue/ });
	await expect(view).toHaveText('1re personne');
	// With a mouse, entering the room takes it: looking around needs no click. A touch screen has none to take.
	const mouse = await page.evaluate(() => matchMedia('(pointer: fine)').matches);
	const taken = () => page.evaluate(() => document.pointerLockElement?.tagName ?? null);
	await expect.poll(taken).toBe(mouse ? 'CANVAS' : null);

	// The pawn starts facing the roulette: walking forward brings it within reach.
	const prompt = page.getByRole('button', { name: /Jouer : Roulette/ });
	await expect(prompt).toHaveCount(0);
	await page.keyboard.down('KeyW');
	await expect(prompt).toBeVisible();
	await page.keyboard.up('KeyW');

	await page.keyboard.press('KeyE');
	// First time at this table: its rules come up, and Entrée sends them away.
	await expect(rules(page).getByRole('heading', { name: 'La roulette' })).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(rules(page)).toBeHidden();
	const leave = page.getByRole('button', { name: /Quitter/ });
	await expect(leave).toBeVisible();
	// At a table the cursor comes back, for the wheel and the page.
	await expect.poll(taken).toBe(null);
	await expect(page.getByRole('button', { name: /Lancer la bille/ })).toBeVisible();
	// At a table the walking keys do nothing: only Échap or the button leaves it.
	await page.keyboard.press('KeyS');
	await expect(leave).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(prompt).toBeVisible();
	await expect.poll(taken).toBe(mouse ? 'CANVAS' : null);

	await page.keyboard.press('KeyV');
	await expect(view).toHaveText('3e personne');
	await page.keyboard.press('KeyV');
	await expect(view).toHaveText("Vue d'ensemble");
	await expect.poll(taken).toBe(null);
	noErrors();
});
