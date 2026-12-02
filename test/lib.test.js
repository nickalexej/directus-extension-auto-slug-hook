import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseConfig, slugify } from '../src/lib.js';

test('slugify transliterates German umlauts and ampersand', () => {
	assert.equal(slugify('Grillen & Räuchern für Großväter'), 'grillen-und-raeuchern-fuer-grossvaeter');
	assert.equal(slugify('  Öfen  ---  Übersicht  '), 'oefen-uebersicht');
	assert.equal(slugify('Crème brûlée'), 'creme-brulee');
	assert.equal(slugify('!!!'), '');
});

test('parseConfig reads comma separated string', () => {
	const { collections, errors } = parseConfig('news:titel, marken:name ,events:titel:url_slug');
	assert.deepEqual(errors, []);
	assert.deepEqual(collections.get('news'), { sourceField: 'titel', slugField: 'slug' });
	assert.deepEqual(collections.get('marken'), { sourceField: 'name', slugField: 'slug' });
	assert.deepEqual(collections.get('events'), { sourceField: 'titel', slugField: 'url_slug' });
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
	const { collections, errors } = parseConfig('news,news:titel,news:name,a:b:c:d,bad name:x');
	assert.deepEqual([...collections.keys()], ['news']);
	assert.equal(collections.get('news').sourceField, 'titel');
	assert.equal(errors.length, 4);
});
