import { writeFileSync } from 'node:fs';
import { connect, deploy, operatorAccount } from './lib.ts';

const op = connect(operatorAccount());
const d = await deploy(op);
writeFileSync(new URL('../web/src/deployment.json', import.meta.url), JSON.stringify(d, null, 2) + '\n');
console.log('wrote web/src/deployment.json');
op.sdk.terminate();
process.exit(0);
