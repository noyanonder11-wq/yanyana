import { netlifyHandler } from '../../server/netlify.ts';

export default netlifyHandler;

// Okul ağları tek IP paylaştığı için sınırlar geniş tutuldu.
export const config = {
  path: '/api/auth/*',
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
