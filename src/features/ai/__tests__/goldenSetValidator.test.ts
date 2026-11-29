import { describe, it, expect } from 'bun:test';
import { GOLDEN_SET_SCENARIOS } from './fixtures/goldenSetFixtures';
import { DeterministicDetector } from '../../scheduler/services/deterministicDetector';
import { ProposalSimulator } from '../../scheduler/services/proposalSimulator';

describe('Golden Set Automated CI Validator (10 Scenarios)', () => {
  const dateToDayMap: Record<string, string> = {
    '2026-11-16': 'Senin',
    '2026-11-17': 'Selasa',
    '2026-11-18': 'Rabu',
    '2026-11-19': 'Kamis',
    '2026-11-20': 'Jumat',
    '2026-11-21': 'Sabtu',
    '2026-11-22': 'Minggu',
  };

  for (const scenario of GOLDEN_SET_SCENARIOS) {
    it(`Scenario #${scenario.id}: ${scenario.name}`, () => {
      // 1. Validate initial conflict count matches expected
      const conflicts = DeterministicDetector.detectConflicts(
        scenario.slots,
        scenario.tasks,
        dateToDayMap
      );
      expect(conflicts.length).toBe(scenario.expectedInitialConflicts);

      // 2. If a sample AI proposal is provided, validate approval/rejection decision
      if (scenario.sampleAiProposal && scenario.shouldProposalBeApproved !== undefined) {
        const sim = ProposalSimulator.simulate(
          scenario.slots,
          scenario.tasks,
          scenario.sampleAiProposal,
          dateToDayMap
        );
        expect(sim.isValid).toBe(scenario.shouldProposalBeApproved);
      }
    });
  }
});

