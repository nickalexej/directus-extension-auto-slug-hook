import { test } from 'node:test';
import assert from 'node:assert/strict';
import registerHook from '../src/index.js';

/**
 * Registers the hook against an in-memory collection and returns the
 * `items.create` / `items.update` handlers.
 */
function setup(envValue, rows) {
	const handlers = {};

	class ItemsService {
		async readByQuery({ filter }) {
			const [slugFilter, keyFilter] = filter._and;
			const [[field, { _eq: slug }]] = Object.entries(slugFilter);
			const excludedId = keyFilter.id?._neq;
			return rows.filter((row) => row[field] === slug && row.id !== excludedId).map((row) => ({ id: row.id }));
		}

		async readOne(key) {
			return rows.find((row) => row.id === key) ?? null;
		}
	}

	const logger = { info() {}, warn() {} };
	registerHook(
		{ filter: (event, handler) => (handlers[event] = handler) },
		{
			env: { AUTO_SLUG_COLLECTIONS: envValue },
			services: { ItemsService },
			getSchema: async () => ({ collections: { grillseminare: { primary: 'id' }, news: { primary: 'id' } } }),
			logger,
		},
	);

	return handlers;
}

const meta = (extra = {}) => ({ collection: 'grillseminare', ...extra });

test('create: first item keeps the plain slug', async () => {
	const { 'items.create': create } = setup('grillseminare:titel::datum_start', []);
	const result = await create({ titel: 'Genial Grillen', datum_start: '2027-08-14T10:00:00' }, meta(), {});
	assert.equal(result.slug, 'genial-grillen');
});

test('create: duplicate title gets month and year instead of -2', async () => {
	const rows = [{ id: 1, slug: 'genial-grillen' }];
	const { 'items.create': create } = setup('grillseminare:titel::datum_start', rows);
	const result = await create({ titel: 'Genial Grillen', datum_start: '2027-08-14T10:00:00' }, meta(), {});
	assert.equal(result.slug, 'genial-grillen-2027-08');
});

test('create: same title in the same month falls back to a counter', async () => {
	const rows = [
		{ id: 1, slug: 'genial-grillen' },
		{ id: 2, slug: 'genial-grillen-2027-08' },
	];
	const { 'items.create': create } = setup('grillseminare:titel::datum_start', rows);
	const result = await create({ titel: 'Genial Grillen', datum_start: '2027-08-28T10:00:00' }, meta(), {});
	assert.equal(result.slug, 'genial-grillen-2027-08-2');
});

test('create: without date field the old -2 behaviour stays', async () => {
	const rows = [{ id: 1, slug: 'genial-grillen' }];
	const { 'items.create': create } = setup('grillseminare:titel', rows);
	const result = await create({ titel: 'Genial Grillen', datum_start: '2027-08-14T10:00:00' }, meta(), {});
	assert.equal(result.slug, 'genial-grillen-2');
});

test('update: title change never touches an existing slug', async () => {
	const rows = [{ id: 1, slug: 'grillen-2-0-mit-markus-hofmann', titel: 'Grillen 2.0', datum_start: '2027-08-14' }];
	const { 'items.update': update } = setup('grillseminare:titel::datum_start', rows);
	const result = await update({ titel: 'Neuer Titel' }, meta({ keys: [1] }), {});
	assert.equal(result.slug, undefined);
});

test('update: cleared slug is rebuilt with the stored date on collision', async () => {
	const rows = [
		{ id: 1, slug: 'genial-grillen' },
		{ id: 2, slug: 'alt', titel: 'Genial Grillen', datum_start: '2027-09-05T10:00:00' },
	];
	const { 'items.update': update } = setup('grillseminare:titel::datum_start', rows);
	const result = await update({ slug: '' }, meta({ keys: [2] }), {});
	assert.equal(result.slug, 'genial-grillen-2027-09');
});
