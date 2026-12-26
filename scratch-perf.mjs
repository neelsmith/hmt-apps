import { readFileSync } from 'node:fs';
import { parseRelease } from './src/hmt-release.js';
import { scansionRecords, recordReading } from './src/scansion-data.js';
const rel = parseRelease(readFileSync('/sessions/rcw-01em66fkmyzgk5dndpswnbcf/mnt/hmt-apps/scratch/hmt-2026o-rc10.cex','utf8'));
const idx = scansionRecords(rel);
console.log('lines', idx.size);
const t=Date.now(); let n=0;
for (const [k,rs] of idx) { recordReading(rs[0]); if (++n>=2000) break; }
console.log('2000 readings ms', Date.now()-t);
