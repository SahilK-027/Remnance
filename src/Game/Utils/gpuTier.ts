import { QUALITY_TIER_ORDER } from '../../Config/quality';
import type { QualityTier } from '../../Types/quality';

function tierIndex(name: string): number {
  const gpu = name.toLowerCase();
  if (!gpu) return 1;
  if (/swiftshader|llvmpipe|softpipe|software|microsoft basic/.test(gpu))
    return 0;

  const laptop = /laptop|mobile|max-q|notebook/.test(gpu);
  const forDevice = (tier: number): number =>
    laptop ? Math.max(0, tier - 1) : tier;

  if (gpu.includes('apple')) {
    const chip = /\bm(\d+)(?: (pro|max|ultra))?/.exec(gpu);
    if (!chip) return 1;
    if (chip[2] === 'max' || chip[2] === 'ultra') return 2;
    const generation = Number(chip[1]);
    const base = generation >= 5 ? 2 : generation >= 3 ? 1 : 0;
    return Math.min(2, base + (chip[2] === 'pro' ? 1 : 0));
  }

  let model = /rtx\s*(\d{4})/.exec(gpu);
  if (model) {
    const number = Number(model[1]);
    const generation = Math.floor(number / 100);
    const level = number % 100;
    let tier: number;
    if (level >= 80) tier = generation >= 30 ? 3 : 2;
    else if (level >= 70) tier = generation >= 40 ? 3 : 2;
    else if (level >= 60) tier = generation >= 30 ? 2 : 1;
    else tier = generation >= 30 ? 1 : 0;
    return forDevice(tier);
  }
  if (/rtx\s*a\d{4}|quadro rtx|rtx \d{4} ada/.test(gpu)) return forDevice(2);
  model = /gtx\s*(\d{3,4})/.exec(gpu);
  if (model) {
    const number = Number(model[1]);
    return forDevice(
      number >= 1650 || (number >= 1060 && number < 1100) ? 1 : 0,
    );
  }
  if (/geforce mx|\bmx\d{3}/.test(gpu)) return 0;

  model = /rx\s*(\d{4})/.exec(gpu);
  if (model) {
    const number = Number(model[1]);
    const series = Math.floor(number / 1000);
    const level = Math.floor(number / 100) % 10;
    let tier: number;
    if (level >= 8) tier = series >= 6 ? 3 : 2;
    else if (level === 7) tier = series >= 9 ? 3 : 2;
    else if (level === 6) tier = series >= 6 ? 2 : 1;
    else if (level === 5) tier = 1;
    else tier = 0;
    return forDevice(tier);
  }
  model = /rx\s*(\d{3})\b/.exec(gpu);
  if (model) return Number(model[1]) % 100 >= 70 ? 1 : 0;
  if (/radeon.*\b(7[68]0m|8[89]0m)\b/.test(gpu)) return 1;
  if (/radeon|vega/.test(gpu)) return 0;

  model = /arc(?:\(tm\))?\s*([ab])(\d{3})/.exec(gpu);
  if (model) return Number(model[2]) >= 700 || model[1] === 'b' ? 2 : 1;
  if (/arc.*1[34]0v/.test(gpu)) return 1;
  if (/intel|uhd|iris/.test(gpu)) return 0;

  if (/mali|adreno|powervr/.test(gpu)) return 0;
  return 1;
}

export function gpuTier(name: string): QualityTier {
  return QUALITY_TIER_ORDER[tierIndex(name)] ?? 'medium';
}
