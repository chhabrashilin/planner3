import type { Profile } from '../shared/contracts.js';
import { stages } from '../shared/contracts.js';
const overlap = (a: string[], b: string[]) => a.some((v) => b.includes(v));
export function compatibility(a: Profile, b: Profile): number {
  const industry =
    !a.industry.length || !b.industry.length
      ? 0.5
      : overlap(a.industry, b.industry)
        ? 0.9
        : 0.4;
  const distance = Math.abs(stages.indexOf(a.stage) - stages.indexOf(b.stage));
  const stage = [1, 0.85, 0.65, 0.45][distance] ?? 0.3;
  const shared = a.skills.filter((v) => b.skills.includes(v)).length;
  const ratio = shared / Math.max(a.skills.length, b.skills.length, 1);
  const skills =
    !a.skills.length || !b.skills.length
      ? 0.5
      : ratio >= 0.3 && ratio <= 0.5
        ? 0.9
        : ratio > 0.5
          ? 0.6
          : 0.75;
  const city = a.location.city.toLowerCase(),
    otherCity = b.location.city.toLowerCase();
  const country = a.location.country.toLowerCase(),
    otherCountry = b.location.country.toLowerCase();
  const location =
    !city || !otherCity || !country || !otherCountry
      ? 0.5
      : country === otherCountry
        ? city === otherCity
          ? 1
          : 0.7
        : 0.4;
  const goals =
    !a.lookingFor.length || !b.lookingFor.length
      ? 0.5
      : overlap(a.lookingFor, b.lookingFor)
        ? 0.95
        : 0.4;
  return Math.round(
    100 *
      (industry * 0.25 +
        stage * 0.2 +
        skills * 0.2 +
        location * 0.15 +
        goals * 0.2),
  );
}
