import { solveLevel } from '../src/core/solver.ts';
import { LEVELS } from '../src/data/levels.ts';

let allOk = true;

console.log(`Verifying ${LEVELS.length} Afterimage levels...\n`);

for (const level of LEVELS) {
  const result = solveLevel(level, 120000);
  const status = result.solved ? 'OK' : result.truncated ? 'TIMEOUT' : 'UNSOLVABLE';
  const actionsStr = result.actions
    .map((a) => {
      if (a.type === 'wait') return 'W';
      if (a.type === 'move') return `(${a.to.x},${a.to.y})`;
      return `[${a.fromId}<->${a.toId}]`;
    })
    .join(' -> ');

  console.log(
    `#${String(level.number).padStart(2, '0')} ${level.id.padEnd(10)} | ${status.padEnd(10)} | best=${String(result.moves).padStart(2)} (par=${String(level.par).padStart(2)}) | states=${String(result.exploredStates).padStart(6)} | delay=${level.echoDelay}`
  );
  if (result.solved && result.moves <= 22) {
    console.log(`    sol: ${actionsStr}`);
  }
  if (!result.solved) {
    allOk = false;
  }
}

console.log('');
if (!allOk) {
  console.error('One or more levels failed verification!');
  process.exit(1);
} else {
  console.log('All levels verified solvable!');
}
