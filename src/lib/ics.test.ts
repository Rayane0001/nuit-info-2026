import { expect, it } from 'vitest';
import { ics, inauguration } from './ics';

it('opens the 40th Nuit on Thursday 6 December 2046 at 16:39', () => {
	const d = inauguration();
	expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getDay(), d.getHours(), d.getMinutes()]).toEqual([2046, 11, 6, 4, 16, 39]);
	expect(inauguration(2026).getDate()).toBe(3);
	expect(ics(['A; B'])).toContain('DTSTART:20461206T163900');
	expect(ics(['A; B'])).toContain('A\\; B');
});
