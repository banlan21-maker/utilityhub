import { planBars, planOrder } from '@/lib/planBars';
import type { JobOutput, NestJob } from './model';

export function runJob(job: NestJob): JobOutput {
  if (job.mode === 'std') return { key: job.key, candidates: [], result: planBars(job.input, job.stocks) };
  return { key: job.key, candidates: planOrder(job.input, job.range), result: null };
}
