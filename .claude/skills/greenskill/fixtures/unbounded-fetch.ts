export async function fetchCollectionStatic() {
	const response = await fetch('/data/collection.json');
	return response.json();
}
