// defineHook() from @directus/extensions-sdk is an identity helper; exporting the plain
// function keeps the SDK (and zod) out of the bundle.
import { CONFIG_ENV_KEY, dateSuffix, parseConfig, slugCandidate, slugify, toStringValue } from './lib.js';

async function createItemsService(collection, context, services, getSchema) {
	const { ItemsService } = services;

	return new ItemsService(collection, {
		schema: await getSchema(),
		accountability: context.accountability,
		knex: context.database,
	});
}

async function getPrimaryKeyField(collection, getSchema) {
	const schema = await getSchema();
	return schema.collections?.[collection]?.primary ?? 'id';
}

async function ensureUniqueSlug(collection, slugField, baseSlug, suffix, key, context, services, getSchema) {
	const service = await createItemsService(collection, context, services, getSchema);
	const primaryKey = await getPrimaryKeyField(collection, getSchema);

	for (let attempt = 0; ; attempt += 1) {
		const candidate = slugCandidate(baseSlug, suffix, attempt);
		const matches = await service.readByQuery({
			fields: [primaryKey],
			filter: {
				_and: [
					{ [slugField]: { _eq: candidate } },
					key !== undefined && key !== null ? { [primaryKey]: { _neq: key } } : {},
				],
			},
			limit: 1,
		});

		if (matches.length === 0) {
			return candidate;
		}
	}
}

async function loadExistingItem(collection, key, fields, context, services, getSchema) {
	if (key === null || key === undefined) {
		return null;
	}

	const service = await createItemsService(collection, context, services, getSchema);
	return service.readOne(key, { fields });
}

async function applyAutoSlug(payload, meta, context, config, services, getSchema) {
	const settings = config.get(meta.collection);

	if (!settings || !payload || typeof payload !== 'object' || Array.isArray(payload)) {
		return payload;
	}

	const { sourceField, slugField, dateField } = settings;
	const nextPayload = { ...payload };
	// Batch updates would write the same slug into several items – leave them alone.
	if (Array.isArray(meta.keys) && meta.keys.length > 1) {
		return payload;
	}

	const existingKey = Array.isArray(meta.keys) ? meta.keys[0] : meta.key;

	if (toStringValue(nextPayload[slugField])) {
		return nextPayload;
	}

	let sourceValue = toStringValue(nextPayload[sourceField]);
	let suffix = dateField ? dateSuffix(nextPayload[dateField]) : '';

	if (existingKey !== undefined && existingKey !== null) {
		const existingItem = await loadExistingItem(
			meta.collection,
			existingKey,
			dateField ? [slugField, sourceField, dateField] : [slugField, sourceField],
			context,
			services,
			getSchema,
		);

		// Never overwrite an existing slug on update (unless the payload explicitly sets one).
		if (toStringValue(existingItem?.[slugField]) && !(slugField in nextPayload)) {
			return nextPayload;
		}

		if (!sourceValue) {
			sourceValue = toStringValue(existingItem?.[sourceField]);
		}

		if (dateField && !suffix) {
			suffix = dateSuffix(existingItem?.[dateField]);
		}
	}

	if (!sourceValue) {
		return nextPayload;
	}

	const baseSlug = slugify(sourceValue);

	if (!baseSlug) {
		return nextPayload;
	}

	nextPayload[slugField] = await ensureUniqueSlug(
		meta.collection,
		slugField,
		baseSlug,
		suffix,
		existingKey,
		context,
		services,
		getSchema,
	);

	return nextPayload;
}

export default ({ filter }, { env, services, getSchema, logger }) => {
	const { collections, errors } = parseConfig(env[CONFIG_ENV_KEY]);

	for (const error of errors) {
		logger.warn(`[auto-slug] ${error}`);
	}

	if (collections.size === 0) {
		logger.warn(`[auto-slug] ${CONFIG_ENV_KEY} is empty – hook is inactive`);
		return;
	}

	logger.info(`[auto-slug] active for: ${[...collections.keys()].join(', ')}`);

	const handler = (payload, meta, context) => applyAutoSlug(payload, meta, context, collections, services, getSchema);

	filter('items.create', handler);
	filter('items.update', handler);
};
