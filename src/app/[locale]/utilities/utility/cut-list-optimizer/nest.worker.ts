// 절단 배치 계산을 화면과 따로 돌린다 (부재가 많아도 입력이 멈추지 않게)
import { runJob } from './runJob';
import type { NestJob } from './model';

self.onmessage = (e: MessageEvent<NestJob[]>) => {
  for (const job of e.data) self.postMessage(runJob(job));
  self.postMessage('done');
};
