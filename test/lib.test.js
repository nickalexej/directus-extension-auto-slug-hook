import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateSuffix, parseConfig, slugCandidate, slugify } from '../src/lib.js';

test('slugify transliterates German umlauts and ampersand', () => {
	assert.equal(slugify('Grillen & Räuchern für Großväter'), 'grillen-und-raeuchern-fuer-grossvaeter');
	assert.equal(slugify('  Öfen  ---  Übersicht  '), 'oefen-uebersicht');
	assert.equal(slugify('Crème brûlée'), 'creme-brulee');
	assert.equal(slugify('!!!'), '');
});

test('parseConfig reads comma separated string', () => {
	const { collections, errors } = parseConfig('news:titel, marken:name ,events:titel:url_slug');
	assert.deepEqual(errors, []);
	assert.deepEqual(collections.get('news'), { sourceField: 'titel', slugField: 'slug', dateField: null });
	assert.deepEqual(collections.get('marken'), { sourceField: 'name', slugField: 'slug', dateField: null });
	assert.deepEqual(collections.get('events'), { sourceField: 'titel', slugField: 'url_slug', dateField: null });
});

test('parseConfig accepts arrays (Directus may cast comma values)', () => {
	const { collections } = parseConfig(['news:titel', 'produkte:name']);
	assert.deepEqual([...collections.keys()], ['news', 'produkte']);
});

test('parseConfig handles empty and missing values', () => {
	for (const raw of [undefined, null, '', '  ', [], 42]) {
		const { collections, errors } = parseConfig(raw);
		assert.equal(collections.size, 0);
		assert.deepEqual(errors, []);
	}
});

test('parseConfig reports invalid and duplicate entries', () => {
	const { collections, errors } = parseConfig('news,news:titel,news:name,a:b:c:d:e,bad name:x,c:d:e:,f:g:h:bad field');
	assert.deepEqual([...collections.keys()], ['news']);
	assert.equal(collections.get('news').sourceField, 'titel');
	assert.equal(errors.length, 6);
});

test('parseConfig reads optional date field, empty slug field falls back to slug', () => {
	const { collections, errors } = parseConfig('grillseminare:titel::datum_start,events:titel:url_slug:datum_start');
	assert.deepEqual(errors, []);
	assert.deepEqual(collections.get('grillseminare'), { sourceField: 'titel', slugField: 'slug', dateField: 'datum_start' });
	assert.deepEqual(collections.get('events'), { sourceField: 'titel', slugField: 'url_slug', dateField: 'datum_start' });
});

test('dateSuffix reads year and month without time zone shift', () => {
	assert.equal(dateSuffix('2027-08-31T23:30:00'), '2027-08');
	assert.equal(dateSuffix('2027-08-31T23:30:00.000Z'), '2027-08');
	assert.equal(dateSuffix('2027-01-05'), '2027-01');
	assert.equal(dateSuffix(new Date(Date.UTC(2027, 11, 1))), '2027-12');
	for (const value of [undefined, null, '', 'morgen', '2027-13-01', 42, new Date('x')]) {
		assert.equal(dateSuffix(value), '');
	}
});

test('slugCandidate without date counts up from -2', () => {
	assert.deepEqual([0, 1, 2].map((n) => slugCandidate('grillen', '', n)), ['grillen', 'grillen-2', 'grillen-3']);
});

test('slugCandidate with date tries month suffix before counting', () => {
	assert.deepEqual(
		[0, 1, 2, 3].map((n) => slugCandidate('genial-grillen', '2027-08', n)),
		['genial-grillen', 'genial-grillen-2027-08', 'genial-grillen-2027-08-2', 'genial-grillen-2027-08-3'],
	);
});

test('slugCandidate does not repeat a date the title already contains', () => {
	assert.deepEqual(
		[0, 1, 2].map((n) => slugCandidate('grilltag-2027-08', '2027-08', n)),
		['grilltag-2027-08', 'grilltag-2027-08-2', 'grilltag-2027-08-3'],
	);
});
