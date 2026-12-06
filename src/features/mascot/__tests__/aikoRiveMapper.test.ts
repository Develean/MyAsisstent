import { describe, it, expect } from 'bun:test';
import {
  AIKO_RIVE_ARTBOARD,
  AIKO_RIVE_STATE_MACHINE,
  AIKO_RIVE_VIEW_MODEL,
  AIKO_STATE_ID_TO_NUMBER,
  ACTION_CLIP_TO_RIVE_TRIGGER,
  resolveAikoRiveInputs,
  resolveAutoStateTrigger,
  resolveImpulseTrigger,
  sampleProceduralMouthOpen,
} from '../services/aikoRiveMapper';

describe('aikoRiveMapper - AikoStateMachine & AikoViewModel Contract', () => {
  it('matches exact Rive artboard, state machine, ViewModel, and 17 stateId numbers (0..16 incl. diam)', () => {
    expect(AIKO_RIVE_ARTBOARD).toBe('Aiko');
    expect(AIKO_RIVE_STATE_MACHINE).toBe('AikoStateMachine');
    expect(AIKO_RIVE_VIEW_MODEL).toBe('AikoViewModel');

    const expectedOrder = [
      'senang',
      'semangat',
      'fokus',
      'merayakan',
      'catatan',
      'listening',
      'speaking',
      'sedih',
      'tidur',
      'love',
      'giggle',
      'surprised',
      'dizzy',
      'menyapa',
      'mengingatkan',
      'mengetik',
      'diam',
    ] as const;

    expect(Object.keys(AIKO_STATE_ID_TO_NUMBER).length).toBe(17);
    expectedOrder.forEach((key, idx) => {
      expect(AIKO_STATE_ID_TO_NUMBER[key]).toBe(idx);
    });
  });

  it('enforces Bab 6 voice priority: isListening > isThinking > isSpeaking > explicit stateId > mood/pose', () => {
    // Priority 1: isListening beats everything
    const listen = resolveAikoRiveInputs({
      stateId: 'tidur',
      mood: 'love',
      pose: 'sedih',
      isListening: true,
      isThinking: true,
      isSpeaking: true,
    });
    expect(listen.stateKey).toBe('listening');
    expect(listen.stateId).toBe(5);

    // Priority 2: isThinking -> catatan (4) when not listening
    const think = resolveAikoRiveInputs({
      stateId: 'merayakan',
      isListening: false,
      isThinking: true,
      isSpeaking: true,
    });
    expect(think.stateKey).toBe('catatan');
    expect(think.stateId).toBe(4);

    // Priority 3: isSpeaking -> speaking (6) when neither listening nor thinking
    const speak = resolveAikoRiveInputs({
      pose: 'fokus',
      isSpeaking: true,
    });
    expect(speak.stateKey).toBe('speaking');
    expect(speak.stateId).toBe(6);

    // Priority 4: explicit stateId overrides pose & mood
    const explicit = resolveAikoRiveInputs({
      stateId: 'mengingatkan',
      pose: 'tidur',
      mood: 'sad',
    });
    expect(explicit.stateKey).toBe('mengingatkan');
    expect(explicit.stateId).toBe(14);
  });

  it('clamps interactive gaze, tilt, and squish inputs within Rive contract bounds', () => {
    const clamped = resolveAikoRiveInputs({
      externalGaze: { x: 4.5, y: -3.2 },
      externalTilt: 40,
      externalSquish: -0.9,
      onDark: true,
    });
    expect(clamped.gazeX).toBe(1);
    expect(clamped.gazeY).toBe(-1);
    expect(clamped.tilt).toBe(18);
    expect(clamped.squish).toBe(-0.3);
    expect(clamped.onDark).toBe(true);
  });

  it('maps all 6 actionClips and state transitions to exact Rive ViewModel triggers', () => {
    expect(ACTION_CLIP_TO_RIVE_TRIGGER.jumpSplash).toBe('trigJumpSplash');
    expect(ACTION_CLIP_TO_RIVE_TRIGGER.doubleCelebrate).toBe('trigCelebrate');
    expect(ACTION_CLIP_TO_RIVE_TRIGGER.waveHello).toBe('trigWave');
    expect(ACTION_CLIP_TO_RIVE_TRIGGER.pokeJelly).toBe('trigPoke');
    expect(ACTION_CLIP_TO_RIVE_TRIGGER.petPurr).toBe('trigPet');
    expect(ACTION_CLIP_TO_RIVE_TRIGGER.giggleShimmy).toBe('trigGiggle');

    expect(resolveImpulseTrigger()).toBe('trigJumpSplash');
    expect(resolveImpulseTrigger('pokeJelly')).toBe('trigPoke');

    expect(resolveAutoStateTrigger('senang', 'merayakan')).toBe('trigCelebrate');
    expect(resolveAutoStateTrigger('senang', 'menyapa')).toBe('trigWave');
    expect(resolveAutoStateTrigger('senang', 'love')).toBe('trigPet');
    expect(resolveAutoStateTrigger('senang', 'giggle')).toBe('trigGiggle');
    expect(resolveAutoStateTrigger('tidur', 'surprised')).toBe('trigJumpSplash');
    expect(resolveAutoStateTrigger('senang', 'senang')).toBeNull();
  });

  it('generates bounded procedural mouthOpen envelope (0..0.98) for speaking lip-sync', () => {
    for (let t = 0; t < 4; t += 0.13) {
      const val = sampleProceduralMouthOpen(t);
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(0.98);
    }
  });
});

