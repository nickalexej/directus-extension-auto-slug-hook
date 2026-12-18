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
 * Parses `collection:sourceField[:slugField[:dateField]]` entries, e.g.
 * "news:titel,marken:name,events:titel:url_slug,grillseminare:titel::datum_start".
 * An empty slugField falls back to `slug`. With a dateField, slug collisions get
 * a `-YYYY-MM` suffix from that field before falling back to `-2`, `-3`, …
 *
 * @returns {{ collections: Map<string, { sourceField: string, slugField: string, dateField: string | null }>, errors: string[] }}
 */
export function parseConfig(raw) {
	const collections = new Map();
	const errors = [];

	for (const entry of toEntries(raw)) {
		const parts = entry.split(':').map((part) => part.trim());
		const [collection, sourceField, rawSlugField, rawDateField] = parts;
		const slugField = rawSlugField || DEFAULT_SLUG_FIELD;
		const dateField = rawDateField || null;

		if (
			parts.length < 2 ||
			parts.length > 4 ||
			![collection, sourceField, slugField].every((p) => IDENTIFIER.test(p)) ||
			(dateField !== null && !IDENTIFIER.test(dateField)) ||
			(parts.length === 4 && dateField === null)
		) {
			errors.push(`Invalid entry "${entry}" (expected collection:sourceField[:slugField[:dateField]])`);
			continue;
		}

		if (collections.has(collection)) {
			errors.push(`Duplicate collection "${collection}" – first entry wins`);
			continue;
		}

		collections.set(collection, { sourceField, slugField, dateField });
	}

	return { collections, errors };
}

/**
 * Returns `YYYY-MM` for a Directus date, datetime or timestamp value, or '' when
 * the value is missing or unparsable. Strings are read literally (no time zone
 * shift), so "2027-08-31T23:30:00" stays in August.
 */
export function dateSuffix(value) {
	if (value instanceof Date) {
		if (Number.isNaN(value.getTime())) return '';
		return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}`;
	}

	const match = /^(\d{4})-(\d{2})/.exec(toStringValue(value));
	if (!match) return '';

	const month = Number(match[2]);
	return month >= 1 && month <= 12 ? `${match[1]}-${match[2]}` : '';
}

/**
 * Slug candidates in the order they are tried:
 * without date: base, base-2, base-3, …
 * with date:    base, base-YYYY-MM, base-YYYY-MM-2, base-YYYY-MM-3, …
 *
 * @param {string} baseSlug
 * @param {string} suffix  result of dateSuffix(), may be ''
 * @param {number} attempt 0-based
 */
export function slugCandidate(baseSlug, suffix, attempt) {
	if (attempt === 0) return baseSlug;
	if (!suffix) return `${baseSlug}-${attempt + 1}`;

	const dated = baseSlug.endsWith(`-${suffix}`) ? baseSlug : `${baseSlug}-${suffix}`;
	if (attempt === 1 && dated !== baseSlug) return dated;

	// When the base already ends with the date, attempt 1 continues with -2.
	const counter = dated === baseSlug ? attempt + 1 : attempt;
	return `${dated}-${counter}`;
}
