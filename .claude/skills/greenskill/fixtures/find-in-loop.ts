export function resolveMiseTitles(
	mises: { memoryId: string }[],
	memories: { id: string; title: string }[]
) {
	const titles: string[] = [];
	for (const mise of mises) {
		const match = memories.find((m) => m.id === mise.memoryId);
		if (match) titles.push(match.title);
	}
	return titles;
}
