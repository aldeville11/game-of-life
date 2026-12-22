export type RuleId = 'conway' | 'highlife' | 'day-night' | 'seeds' | 'maze';

export interface RuleDefinition {
  id: RuleId;
  name: string;
  notation: string;
  description: string;
  birth: Uint8Array;
  survive: Uint8Array;
}

/**
 * Parses a standard B/S rule notation (e.g. "B3/S23", "B36/S23", "B2/S", "23/3")
 * into 9-element Uint8Array lookup masks indexed by neighbor count (0..8).
 */
export function parseRuleNotation(notation: string): {
  birth: Uint8Array;
  survive: Uint8Array;
  normalized: string;
} {
  const cleaned = notation.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned) {
    throw new Error('Rule notation is empty.');
  }

  let birthStr = '';
  let surviveStr = '';

  const bsMatch = /^B([0-8]*)\/S([0-8]*)$/.exec(cleaned);
  if (bsMatch) {
    birthStr = bsMatch[1];
    surviveStr = bsMatch[2];
  } else {
    const sbMatch = /^([0-8]*)\/([0-8]*)$/.exec(cleaned);
    if (sbMatch) {
      surviveStr = sbMatch[1];
      birthStr = sbMatch[2];
    } else {
      throw new Error(`Invalid rule notation "${notation}". Expected format like B3/S23.`);
    }
  }

  const birth = new Uint8Array(9);
  const survive = new Uint8Array(9);

  for (const ch of birthStr) {
    birth[Number(ch)] = 1;
  }
  for (const ch of surviveStr) {
    survive[Number(ch)] = 1;
  }

  const normB: string[] = [];
  const normS: string[] = [];
  for (let i = 0; i <= 8; i++) {
    if (birth[i]) normB.push(String(i));
    if (survive[i]) normS.push(String(i));
  }

  return {
    birth,
    survive,
    normalized: `B${normB.join('')}/S${normS.join('')}`,
  };
}

function makeRule(
  id: RuleId,
  name: string,
  notation: string,
  description: string,
): RuleDefinition {
  const parsed = parseRuleNotation(notation);
  return {
    id,
    name,
    notation: parsed.normalized,
    description,
    birth: parsed.birth,
    survive: parsed.survive,
  };
}

export const RULES: ReadonlyArray<RuleDefinition> = [
  makeRule('conway', 'Conway', 'B3/S23', 'Classic Game of Life — balanced oscillators and spaceships.'),
  makeRule('highlife', 'HighLife', 'B36/S23', 'Adds birth on 6 neighbors; enables a famous self-replicator.'),
  makeRule('day-night', 'Day & Night', 'B3678/S34678', 'Symmetric rule where live and dead cells obey dual laws.'),
  makeRule('seeds', 'Seeds', 'B2/S', 'Explosive sparks — every live cell dies each tick while 2 neighbors birth.'),
  makeRule('maze', 'Maze', 'B3/S12345', 'Crystallizes random noise into dense labyrinth corridors.'),
];

export const RULE_MAP: Record<RuleId, RuleDefinition> = RULES.reduce(
  (acc, rule) => {
    acc[rule.id] = rule;
    return acc;
  },
  {} as Record<RuleId, RuleDefinition>,
);

/**
 * Matches a rule notation string to a built-in RuleId if possible.
 */
export function findRuleIdByNotation(notation: string): RuleId | null {
  try {
    const { normalized } = parseRuleNotation(notation);
    const found = RULES.find((r) => r.notation === normalized);
    return found ? found.id : null;
  } catch {
    return null;
  }
}
