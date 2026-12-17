import { createStage as createRodaStage } from './roda.js';

export function createStage(root, options = {}) {
  return createRodaStage(root, { ...options, slow: true });
}
