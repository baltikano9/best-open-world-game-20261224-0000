// Speech panel state and what each of the five townsfolk says, with lines that rotate on every visit.

import { NPC_DEFS } from './world-layout.js';
import { litCount } from './quest-system.js';

export const NPC_TALK_RADIUS = 64;

export function createDialogueState() {
  return { active: false, npc: null, lines: [], index: 0, onFinish: null, talkCounts: {} };
}

/** The closest NPC within talking reach, or null. */
export function findTalkableNpc(x, y) {
  let best = null;
  let bestDist = NPC_TALK_RADIUS;
  for (const npc of NPC_DEFS) {
    const d = Math.hypot(npc.x - x, npc.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = npc;
    }
  }
  return best;
}

function keeperLines(quest) {
  if (!quest.started) {
    return [
      'A courier, and just in time! The festival is nearly here and the whole coast has gone dark.',
      'Seven Lanterns stand on the Lantern Coast: at the lighthouse, the windmill, the Elder Tree, the Falls, the observatory, the shrine and right here on the pier.',
      'Light them in any order you please. Roads are safe, shortcuts are quick. The teal scooter by the plaza is yours.',
    ];
  }
  if (quest.finished) return ['Look at that sky! Seven beams, and not one of them is dim. Thank you, courier.'];
  const lit = litCount(quest);
  const remaining = 7 - lit;
  const options = [
    `${lit} lit, ${remaining} to go. I can see your beams from the pier.`,
    'Remember: two bridges cross the river, but a good pair of boots crosses anything else.',
    'The rowboat on the north pier reaches the lighthouse faster than any road.',
  ];
  return [options[lit % options.length]];
}

/** Begins a conversation. For the keeper's first talk, onFinish starts the quest. */
export function startDialogue(dialogue, npc, quest, onFinish) {
  const count = dialogue.talkCounts[npc.id] || 0;
  dialogue.talkCounts[npc.id] = count + 1;
  dialogue.active = true;
  dialogue.npc = npc;
  dialogue.index = 0;
  dialogue.onFinish = onFinish || null;
  dialogue.lines = npc.id === 'keeper' ? keeperLines(quest) : [npc.lines[count % npc.lines.length]];
}

/** Advances to the next line; closes the panel after the last. Returns true when the panel closed. */
export function advanceDialogue(dialogue) {
  dialogue.index++;
  if (dialogue.index >= dialogue.lines.length) {
    dialogue.active = false;
    const done = dialogue.onFinish;
    dialogue.onFinish = null;
    if (done) done();
    return true;
  }
  return false;
}
