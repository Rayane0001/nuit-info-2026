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
	// Once the ball rolls the mat steps aside for the wheel: only what was staked stays written, with what it gave.
	const bets = page.getByRole('list', { name: 'Vos mises' }).getByRole('listitem');
	await expect(bets).toHaveText([/^10\s*Noir\s*gagné \+10$/]);
	await expect(page.getByRole('button', { name: /^Noir, paie 2 fois/ })).toHaveCount(0);
	await expect(page.getByRole('button', { name: /Relancer ces mises/ })).toBeEnabled();
	// M brings the mat back: the number that came out is marked, and the bet lies where it was laid.
	await page.keyboard.press('m');
	await expect(page.getByRole('button', { name: /^26 noir, paie 36 fois, numéro sorti/ })).toBeVisible();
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
	// Below 500 jetons the Gardien is at its desk all the same, and says what is missing; the duel stays shut.
	await sit(page, 'Le Gardien', 'Le Gardien');
	await expect(etat(page)).toHaveText('Le Gardien : « Ce souvenir vaut 500 jetons. Il vous en manque 390 : gagnez-les aux tables, puis revenez me défier. »');
	await expect(page.getByRole('button', { name: /Défier le Gardien/ })).toBeDisabled();
	await page.keyboard.press('r');
	await expect(rules(page).getByRole('row', { name: /^2 2000 3 800$/ })).toBeVisible();
	noErrors();
});

test('3D room: a stake is typed freely, from 1 jeton to the whole pile, and anything else is refused with the reason', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await open(page);
	await page.getByRole('button', { name: 'Jouer sans marcher' }).click();
	await page.keyboard.press('Enter');
	const stake = page.getByLabel('Mise', { exact: true });
	const refused = page.locator('.mise .erreur');
	const onMat = page.locator('.engage strong');
	// Nothing, less than nothing, half a jeton, more than the pile: refused, and the stake in hand does not move.
	for (const wrong of ['0', '-5', '2.5', '101']) {
		await stake.fill(wrong);
		await expect(refused).toHaveText('Une mise est un nombre entier, de 1 à 100.');
		await expect(stake).toHaveAttribute('aria-invalid', 'true');
		await page.getByRole('button', { name: /^Rouge, paie 2 fois/ }).click();
		await expect(onMat).toHaveText('10');
		await page.keyboard.press('Backspace');
	}
	await stake.fill('37');
	await expect(refused).toHaveCount(0);
	// The field holds what was typed: an arrow or the wheel over it never adds a jeton behind the visitor's back.
	await stake.press('ArrowUp');
	await stake.hover();
	await page.mouse.wheel(0, -120);
	await expect(stake).toHaveValue('37');
	await page.getByRole('button', { name: /^Noir, paie 2 fois/ }).click();
	await expect(etat(page)).toHaveText('37 sur Noir. Espace lance la bille.');
	// Tapis stakes all that is left: 63 of the 100, the 37 already lying on the mat.
	await page.getByRole('button', { name: 'Tapis : miser tout, 63 jetons' }).click();
	await expect(stake).toHaveValue('63');
	await page.getByRole('button', { name: /^Rouge, paie 2 fois/ }).click();
	await expect(onMat).toHaveText('100');
	await page.keyboard.press('Space');
	// Deal n° 3 opens on the 26, black: each bet says what it gave.
	await expect(etat(page)).toHaveText('26 noir. Vous récupérez 74 sur 100.');
	// What the coup cost is written across the room and beside the pile.
	await expect(page.locator('.fete.perte')).toHaveText(/Mise perdue\s*−26/);
	await expect(page.locator('.compteur .moins')).toHaveText('−26');
	await expect(page.getByRole('list', { name: 'Vos mises' }).getByRole('listitem')).toHaveText([/^37\s*Noir\s*gagné \+37$/, /^63\s*Rouge\s*perdu$/]);
	await expect(counter(page)).toHaveText('74');
	noErrors();
});

test('3D room: the slot machine pays three of a kind on the middle line, the race pays its odds', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await open(page);
	await page.getByRole('button', { name: 'Jouer sans marcher' }).click();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: /Quitter/ }).click();

	await sit(page, 'Machine à sous', 'La machine à sous');
	// The AI is at every table: it says how much to stake, with the chances it worked out from the paytable.
	await page.keyboard.press('c');
	await expect(page.locator('.avis')).toHaveText(/^L'IA conseille : \d+ jetons? sur la ligne du milieu\. Il vous manque 400 jetons : à cette mise, .+ d'y arriver avant zéro.+ la maison garde 4,1 jetons sur 100 misés ; au blackjack bien joué, 1,2\.$/);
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
	// The advice was for the coup that has now been played: it does not linger.
	await expect(page.locator('.avis')).toBeHidden();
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

	const avis = page.locator('.avis');
	// Before the cards, the advice is about the stake: how much, and what it changes to the chances of reaching the Gardien's price.
	await page.getByRole('button', { name: /Conseil de l'IA/ }).click();
	await expect(avis).toHaveText(/^L'IA conseille : 25 jetons sur la main, jouée avec le conseil\. Il vous manque 400 jetons : .+ contre \d+ chances sur 100 à 10 la mise\. Jamais plus du quart de la pile sur un coup.+ la maison garde 1,2 jetons sur 100 misés\.$/);
	await page.getByRole('button', { name: /Distribuer/ }).click();
	await expect(etat(page)).toHaveText(/^Vous : .+ \(\d+\)\. La banque : \S+ et une carte cachée\.$/);
	await expect(counter(page)).toHaveText('90');
	// A hand in progress keeps the visitor at the table.
	await expect(page.getByRole('button', { name: /Quitter/ })).toBeDisabled();
	await page.keyboard.press('c');
	await expect(avis).toHaveText(/^L'IA conseille : (Tirer|Rester|Doubler)\. .+/);
	const advised = (await avis.textContent())!.match(/conseille : (\w+)/)![1];
	await page.keyboard.press('s');
	await expect(etat(page)).toHaveText(/(Vous gagnez la main|Égalité|La banque gagne la main|La banque saute)\./);
	await expect(page.getByText(`Conseils de l'IA suivis : ${advised === 'Rester' ? 1 : 0} sur 1`)).toBeVisible();
	await expect(page.getByRole('button', { name: /Distribuer/ })).toBeEnabled();
	noErrors();
});

test('3D room: 500 jetons open the duel with the Gardien, beating it buys the memory back, and the next one costs 2000', async ({ page }) => {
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
			// The winning card closes the duel: the table gives way to the card of the memory bought back.
			await expect(etat(page).or(won).first()).not.toHaveText(line);
		}
		await expect(ready.or(won).first()).toBeVisible();
	}
	await expect(won).toBeVisible();
	await expect(page.getByText(/« Dernière nuit passée dehors faute de toit » est à vous/)).toBeVisible();
	expect(await page.evaluate(() => [localStorage.getItem('souvenir-rachete'), localStorage.getItem('pastille-hasards')])).toEqual(['toit', '1']);
	await expect(page.getByRole('link', { name: 'Retour au couloir' })).toHaveAttribute('href', '/');
	// One memory out of three: the next one is named with its price, and the Gardien asks for it at its desk.
	await expect(page.getByText(/Le Gardien en garde encore 2\. Le suivant, « .+ », se joue à 2000 jetons, en 3 manches gagnantes\./)).toBeVisible();
	await page.getByRole('button', { name: 'Viser 2000 jetons' }).click();
	await expect(won).toBeHidden();
	await expect(page.getByText('Souvenirs rachetés : 1 sur 3')).toBeVisible();
	await expect(counter(page)).toHaveText(/^1\d{3}$/);
	await expect(etat(page)).toHaveText(/^Le Gardien : « Ce souvenir vaut 2000 jetons\. Il vous en manque \d+ :/);
	await expect(page.getByText('/ 2000')).toBeVisible();
	noErrors();
});

test('3D room: the visitor walks with the keyboard, sits at the table in reach, leaves it and changes view', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.goto('/casino?donne=3', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Entrer dans la salle' }).click();
	const view = page.getByRole('button', { name: /^Changer de vue/ });
	await expect(view).toHaveText(/1re personne$/);
	// With a mouse, entering the room takes it: looking around needs no click. A touch screen has none to take.
	const mouse = await page.evaluate(() => matchMedia('(pointer: fine)').matches);
	const taken = () => page.evaluate(() => document.pointerLockElement?.tagName ?? null);
	await expect.poll(taken).toBe(mouse ? 'CANVAS' : null);

	// The pawn starts facing the roulette: walking forward brings it within reach.
	const prompt = page.getByRole('button', { name: /Jouer : Roulette/ });
	await expect(prompt).toHaveCount(0);
	await page.keyboard.down('KeyW');
	// The walk is paced by the frames drawn: without a graphics card, under the load of the other tests, it takes its time.
	await expect(prompt).toBeVisible({ timeout: 20_000 });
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
	// Leaving by the button gives the mouse back to the room just as Échap does: no extra click to look around again.
	await page.keyboard.press('KeyE');
	await expect.poll(taken).toBe(null);
	await leave.click();
	await expect(prompt).toBeVisible();
	await expect.poll(taken).toBe(mouse ? 'CANVAS' : null);

	// A browser may refuse the mouse (Échap is no gesture for it). The page then stands in: no cursor, and Échap alone brings it back.
	await page.evaluate(() => {
		HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(new DOMException('refusé', 'NotAllowedError'));
		document.exitPointerLock();
	});
	await expect.poll(taken).toBe(null);
	const hidden = () => page.evaluate(() => document.documentElement.classList.contains('souris-prise'));
	await page.keyboard.press('KeyE');
	await expect(leave).toBeVisible();
	expect(await hidden()).toBe(false);
	await page.keyboard.press('Escape');
	await expect(prompt).toBeVisible();
	await expect.poll(hidden).toBe(mouse);
	await page.keyboard.press('Escape');
	await expect.poll(hidden).toBe(false);

	await page.keyboard.press('KeyV');
	await expect(view).toHaveText(/3e personne$/);
	await page.keyboard.press('KeyV');
	await expect(view).toHaveText(/Vue d'ensemble$/);
	await expect.poll(taken).toBe(null);
	noErrors();
});
