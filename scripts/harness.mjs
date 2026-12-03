#!/usr/bin/env node

import { runUp } from './up.mjs';

const command = process.argv[2];

if (command !== 'up') {
  console.error(`Uso: npm run ${command ?? 'harness'} — comando não suportado`);
  process.exitCode = 1;
} else {
  try {
    await runUp();
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Falha desconhecida');
    process.exitCode = 1;
  }
}
