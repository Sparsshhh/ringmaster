import { describe, it, expect } from 'vitest';
import { DialogueEngine } from '../src/renderer/dialogue/dialogueEngine';
import { DIALOGUES } from '../src/renderer/dialogue/dialogues';
import { validateEvent } from '../src/main/validate';

describe('dialogue engine', () => {
  it('never repeats a line back-to-back and uses every line', () => {
    const d = new DialogueEngine();
    const seen = new Set<string>();
    let prev = '';
    for (let i = 0; i < 200; i++) {
      const l = d.pick('impatient');
      expect(l).not.toBe(prev);
      prev = l; seen.add(l);
    }
    expect(seen.size).toBe(DIALOGUES.impatient.length);
  });
  it('fills in the boss name for the signature line', () => {
    expect(new DialogueEngine().pick('signature', { BOSS: 'SPARSH' })).toBe('LISTEN HERE, CLAUDE. SPARSH IS WAITING. GET THE JOB DONE!');
  });
  it('frequency scales the gap between lines', () => {
    expect(DialogueEngine.gapMs(1000, 1)).toBeGreaterThan(DialogueEngine.gapMs(1000, 2));
    expect(DialogueEngine.gapMs(1000, 3)).toBeLessThan(DialogueEngine.gapMs(1000, 2));
  });
  it('includes all the requested lines', () => {
    expect(DIALOGUES.start).toContain('ALRIGHT, SHOW ME WHAT YOU GOT.');
    expect(DIALOGUES.completeLong).toContain("THAT'S BUSINESS. NEXT!");
    expect(DIALOGUES.waiting).toContain('BOSS, WE NEED YOUR DECISION.');
  });
});

describe('event validation', () => {
  it('keeps only allow-listed metadata, even from an unfiltered payload', () => {
    const e = validateEvent({
      hook_event_name: 'UserPromptSubmit', session_id: 'abc-123', cwd: '/Users/x/secret-project',
      prompt: 'my secret prompt', tool_input: { command: 'cat ~/.ssh/id_rsa' }, tool_response: 'lots of code',
      transcript_path: '/Users/x/.claude/projects/p/abc.jsonl',
    }, '4242');
    expect(e).toEqual({ hook_event_name: 'UserPromptSubmit', session_id: 'abc-123', project: 'secret-project', transcript_path: '/Users/x/.claude/projects/p/abc.jsonl', pid: 4242 });
    expect(JSON.stringify(e)).not.toContain('secret prompt');
  });
  it('rejects unknown events and bad session ids', () => {
    expect(validateEvent({ hook_event_name: 'Hack', session_id: 'a' })).toBeNull();
    expect(validateEvent({ hook_event_name: 'Stop', session_id: '../../etc' })).toBeNull();
    expect(validateEvent({ hook_event_name: 'Stop' })).toBeNull();
    expect(validateEvent('nope')).toBeNull();
  });
  it('drops oversized or odd field values', () => {
    const e = validateEvent({ hook_event_name: 'PreToolUse', session_id: 's', tool_name: 'x'.repeat(500), notification_type: 'a b;rm' });
    expect(e).toEqual({ hook_event_name: 'PreToolUse', session_id: 's' });
  });
});
