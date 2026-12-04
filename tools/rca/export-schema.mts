/** Writes docs/rca-schema.json from the Zod schema, so the documented contract and the validator cannot drift. */
import { writeFileSync } from 'node:fs';
import { z } from 'zod';
import { RcaRecord } from './schema.mts';

export function rcaJsonSchema(): object {
  return {
    $id: 'https://github.com/aiman-nasir04/qa-ai-level3/docs/rca-schema.json',
    title: 'RCA record',
    description:
      'One root-cause analysis record per failing or flaky test. Generated from tools/rca/schema.mts; do not edit by hand.',
    ...z.toJSONSchema(RcaRecord),
  };
}

if (process.argv[1]?.endsWith('export-schema.mts')) {
  writeFileSync('docs/rca-schema.json', `${JSON.stringify(rcaJsonSchema(), null, 2)}\n`);
  console.log('[rca:schema] wrote docs/rca-schema.json');
}
