import { randomBytes } from 'node:crypto';

export function generateApplicationId(date = new Date()) {
  const year = date.getFullYear();
  const suffix = randomBytes(5).toString('hex').toUpperCase();
  return `SJR-${year}-${suffix}`;
}
