import { createAction, Property } from '@activepieces/pieces-framework';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const INCOMING_ROOT = '/jaz-ingest/incoming';
const PROCESSED_ROOT = '/jaz-ingest/processed';
const FAILED_ROOT = '/jaz-ingest/failed';

function slugify(value: string, fallback: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 48) || fallback
  );
}

function existingFileForHash(dir: string, hash: string) {
  if (!fs.existsSync(dir)) {
    return null;
  }
  return fs.readdirSync(dir).find((name) => name.endsWith(`-${hash}.md`)) ?? null;
}

function existingPathForHash(dirs: string[], hash: string) {
  for (const dir of dirs) {
    const file = existingFileForHash(dir, hash);
    if (file) {
      return path.join(dir, file);
    }
  }
  return null;
}

export const storeToLake = createAction({
  name: 'store_to_lake',
  displayName: 'Store to Ingest',
  description:
    'Write one item as a markdown file with provenance frontmatter. Idempotent: the file name derives from the external id, so replays are no-ops.',
  props: {
    source: Property.ShortText({
      displayName: 'Source',
      description: 'Connector lane, e.g. gmail, slack, linear, calendar, linkedin',
      required: true,
    }),
    externalId: Property.ShortText({
      displayName: 'External ID',
      description: 'Stable upstream id (message id, event id). Drives idempotent naming.',
      required: true,
    }),
    occurredAt: Property.ShortText({
      displayName: 'Occurred At',
      description: 'ISO-8601 timestamp of the event itself',
      required: true,
    }),
    title: Property.ShortText({ displayName: 'Title', required: true }),
    body: Property.LongText({ displayName: 'Body', required: true }),
    url: Property.ShortText({ displayName: 'URL', required: false }),
    people: Property.Array({
      displayName: 'People',
      description: 'Emails or names involved',
      required: false,
    }),
    destination: Property.StaticDropdown({
      displayName: 'Destination',
      description: 'Jaz ingest incoming for connector sync; jazmem inbox only for explicit "remember this" captures',
      required: false,
      defaultValue: INCOMING_ROOT,
      options: {
        disabled: false,
        options: [
          { label: 'Jaz ingest incoming', value: INCOMING_ROOT },
          { label: 'jazmem inbox (/memory-inbox)', value: '/memory-inbox' },
        ],
      },
    }),
  },
  async run(context) {
    const p = context.propsValue;
    const destination = p.destination === '/memory-inbox' ? '/memory-inbox' : INCOMING_ROOT;
    const source = slugify(String(p.source), 'unknown');
    const hash = crypto
      .createHash('sha256')
      .update(p.externalId || p.body)
      .digest('hex')
      .slice(0, 8);
    const day = /^\d{4}-\d{2}-\d{2}/.test(p.occurredAt)
      ? p.occurredAt.slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    const slug = slugify(p.title, 'untitled');
    const fileName = `${day}-${slug}-${hash}.md`;
    const sourcePath = path.join(source, day.slice(0, 4), day.slice(5, 7));
    const dir =
      destination === '/memory-inbox'
        ? '/memory-inbox'
        : path.join(INCOMING_ROOT, sourcePath);
    const existingPath =
      destination === '/memory-inbox'
        ? existingPathForHash(['/memory-inbox'], hash)
        : existingPathForHash(
            [
              path.join(INCOMING_ROOT, sourcePath),
              path.join(PROCESSED_ROOT, sourcePath),
              path.join(FAILED_ROOT, sourcePath),
            ],
            hash
          );
    if (existingPath) {
      return { path: existingPath, skipped: true };
    }
    const file = path.join(dir, fileName);

    const people = (p.people ?? []).map((value) => String(value));
    const frontmatter = [
      '---',
      `title: ${JSON.stringify(p.title)}`,
      `type: ${destination === '/memory-inbox' ? 'inbox' : source}`,
      `source: ${source}`,
      `external_id: ${JSON.stringify(p.externalId)}`,
      `occurred_at: ${p.occurredAt}`,
      p.url ? `url: ${JSON.stringify(p.url)}` : null,
      people.length > 0 ? `people: ${JSON.stringify(people)}` : null,
      `fetched_at: ${new Date().toISOString()}`,
      '---',
    ]
      .filter(Boolean)
      .join('\n');

    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, `${frontmatter}\n\n# ${p.title}\n\n${p.body}\n`);
    return { path: file, skipped: false };
  },
});
