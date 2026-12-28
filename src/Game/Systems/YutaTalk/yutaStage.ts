import type { YutaSave, YutaStage } from '../../../Types/yuta';

export function yutaStage({ hasMet, hasAgreed, leaveAt }: YutaSave): YutaStage {
  if (leaveAt !== null) return 'leaving';
  if (hasAgreed) return 'agreed';
  return hasMet ? 'met' : 'new';
}
