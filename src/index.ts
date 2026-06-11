import { createPiece, PieceAuth } from '@activepieces/pieces-framework';
import { storeToLake } from './lib/actions/store-to-lake';

export const lakeWriter = createPiece({
  displayName: 'Jaz Ingest Writer',
  description:
    'Store incoming items as markdown files in Jaz ingest incoming, or in jazmem inbox for explicit captures.',
  auth: PieceAuth.None(),
  minimumSupportedRelease: '0.36.1',
  logoUrl: 'https://cdn.activepieces.com/pieces/markdown.svg',
  authors: ['wins'],
  actions: [storeToLake],
  triggers: [],
});
