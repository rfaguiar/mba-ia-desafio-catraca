#!/usr/bin/env node

import { runUp } from './up.mjs';
import { runDown } from './down.mjs';

const command = process.argv[2];
const commands = {
  up: runUp,
  down: runDown,
};

const action = commands[command];
if (!action) {
  console.error(`Uso: npm run ${command ?? 'harness'} — comando não suportado`);
  process.exitCode = 1;
} else {
  try {
    await action();
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Falha desconhecida');
    process.exitCode = 1;
  }
}
