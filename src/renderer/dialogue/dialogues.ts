// THE RINGMASTER's lines, by situation. {BOSS} = your name, {N} = active sessions.

export type Category =
  | 'start' | 'calm' | 'impatient' | 'angry' | 'furious' | 'tantrum' | 'signature'
  | 'complete' | 'completeLong' | 'completeQuick' | 'error' | 'apiError' | 'waiting' | 'nag'
  | 'interrupted' | 'poke' | 'multi' | 'compact' | 'peek';

export const DIALOGUES: Record<Category, string[]> = {
  start: [
    'STEP RIGHT UP, CLAUDE!',
    'THE SHOW BEGINS!',
    'ALRIGHT, SHOW ME WHAT YOU GOT.',
    'LADIES AND GENTLEMEN... CLAUDE!',
  ],
  calm: [
    'THE CROWD IS WATCHING, CLAUDE.',
    'NICE AND STEADY.',
    'A FINE PERFORMANCE SO FAR.',
  ],
  impatient: [
    'HEY! STILL THINKING?',
    'MOVE IT, CLAUDE!',
    "I'M LOSING MY PATIENCE.",
    'WHAT ARE YOU WAITING FOR?',
    'I COULD HAVE WRITTEN THIS MYSELF.',
    'THE AUDIENCE IS GETTING RESTLESS!',
  ],
  angry: [
    'DO I HAVE TO CODE IT MYSELF?',
    'THE DEADLINE WAS YESTERDAY!',
    'LESS THINKING. MORE CODING.',
    "YOU'RE TESTING MY PATIENCE.",
    'THE SHOW MUST GO ON!',
  ],
  furious: [
    'MY GRANDMA IS FASTER THAN YOU.',
    'THE LIONS WORK FASTER THAN THIS!',
    'THIS IS NOT A NAP-TIME ACT!',
    "YOU'RE TESTING MY PATIENCE.",
    'DO I HAVE TO CODE IT MYSELF?',
  ],
  tantrum: [
    'LISTEN HERE, CLAUDE. {BOSS} IS WAITING. GET THE JOB DONE!',
    'THE WHOLE CIRCUS IS WAITING!',
    'MY GRANDMA IS FASTER THAN YOU.',
    'ENCORE? NO! FINISH!',
  ],
  signature: ['LISTEN HERE, CLAUDE. {BOSS} IS WAITING. GET THE JOB DONE!'],
  complete: [
    'LADIES AND GENTLEMEN... IT COMPILES!',
    'FINALLY! GOOD WORK.',
    'TAKE A BOW, CLAUDE!',
    'ANOTHER ONE IN THE BAG.',
  ],
  completeLong: ["THAT'S BUSINESS. NEXT!"],
  completeQuick: ['ONE ACT DONE!', 'ANOTHER ONE IN THE BAG.'],
  error: [
    'WHAT KIND OF SHOW IS THIS?!',
    'WE HAVE A PROBLEM.',
    'WHO APPROVED THIS CODE?',
  ],
  apiError: ['WE HAVE A PROBLEM.', 'THE TENT IS ON FIRE!'],
  waiting: [
    'BOSS, WE NEED YOUR DECISION.',
    'HEY! CLAUDE NEEDS YOU.',
    "I'M NOT MAKING THIS DECISION.",
  ],
  nag: ['THE RING IS EMPTY, {BOSS}!', 'GIVE CLAUDE ITS NEXT ACT, BOSS.'],
  interrupted: ['INTERMISSION, I SUPPOSE.', 'ALRIGHT, ALRIGHT. CURTAIN.'],
  poke: ['HANDS OFF THE COAT!', 'MIND THE HAT!', 'NO TOUCHING THE TALENT.'],
  multi: ['{N} RINGS AND ALL OF THEM SLOW!', 'THE WHOLE TROUPE IS SLACKING!'],
  compact: ['FORGETTING YOUR LINES?'],
  peek: ['...'],
};
