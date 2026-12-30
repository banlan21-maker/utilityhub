import { bestOrderLengths, nestBars } from '@/lib/barNesting';
import type { JobOutput, NestJob } from './model';

export function runJob(job: NestJob): JobOutput {
  if (job.mode === 'std') return { key: job.key, candidates: [], result: nestBars(job.parts, job.stocks, job.settings) };
  return { key: job.key, candidates: bestOrderLengths(job.parts, job.range, job.settings), result: null };
}
