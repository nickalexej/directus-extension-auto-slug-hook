/**
 * Pure helpers without Directus dependencies, so they can be unit tested with node:test.
 */

export const CONFIG_ENV_KEY = 'AUTO_SLUG_COLLECTIONS';
export const DEFAULT_SLUG_FIELD = 'slug';

const IDENTIFIER = /^[A-Za-z0-9_-]+$/;

export function toStringValue(value) {
	return typeof value === 'string' ? value.trim() : '';
}

export function slugify(value) {
	return String(value)
		.toLowerCase()
		.replace(/ä/g, 'ae')
		.replace(/ö/g, 'oe')
		.replace(/ü/g, 'ue')
		.replace(/ß/g, 'ss')
		.replace(/&/g, ' und ')
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.replace(/-{2,}/g, '-');
}

/**
 * Splits a raw env value into entries. Directus may already have cast a
 * comma separated value into an array, so both shapes are accepted.
 */
function toEntries(raw) {
	if (Array.isArray(raw)) return raw.map((entry) => String(entry).trim()).filter(Boolean);
	if (typeof raw !== 'string') return [];
	return raw
		.split(',')
		.map((entry) => entry.trim())
		.filter(Boolean);
}

/**
 * Parses `collection:sourceField[:slugField]` entries, e.g.
 * "news:titel,marken:name,events:titel:url_slug".
 *
 * @returns {{ collections: Map<string, { sourceField: string, slugField: string }>, errors: string[] }}
 */
export function parseConfig(raw) {
	const collections = new Map();
	const errors = [];

	for (const entry of toEntries(raw)) {
		const parts = entry.split(':').map((part) => part.trim());
		const [collection, sourceField, slugField = DEFAULT_SLUG_FIELD] = parts;

		if (
			parts.length < 2 ||
			parts.length > 3 ||
			![collection, sourceField, slugField].every((p) => IDENTIFIER.test(p))
		) {
			errors.push(`Invalid entry "${entry}" (expected collection:sourceField[:slugField])`);
			continue;
		}

		if (collections.has(collection)) {
			errors.push(`Duplicate collection "${collection}" – first entry wins`);
			continue;
		}

		collections.set(collection, { sourceField, slugField });
	}

	return { collections, errors };
}
