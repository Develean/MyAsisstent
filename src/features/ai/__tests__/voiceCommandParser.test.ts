import { describe, it, expect } from 'bun:test';
import {
  parseIndonesianVoiceCommand,
  extractTimeRange,
  extractTargetDate,
} from '../services/voiceCommandParser';

describe('voiceCommandParser - Indonesian Student AI Commands', () => {
  // Reference date: Saturday, 2026-11-28
  const refNow = new Date(2026, 10, 28, 10, 0, 0);

  it('parses schedule creation with day, time range, and room', () => {
    const res = parseIndonesianVoiceCommand(
      'Set jadwal Matematika hari Senin jam 08.00 sampai 09.30 di ruang R102',
      refNow
    );
    expect(res.toolCalls.length).toBe(1);
    expect(res.toolCalls[0].tool).toBe('add_schedule');
    expect(res.toolCalls[0].args.subjectName).toBe('Matematika');
    expect(res.toolCalls[0].args.dayOfWeek).toBe('Senin');
    expect(res.toolCalls[0].args.startTime).toBe('08:00');
    expect(res.toolCalls[0].args.endTime).toBe('09:30');
    expect(res.toolCalls[0].args.room).toBe('R102');
  });

  it('parses afternoon/evening Indonesian times accurately', () => {
    const r = extractTimeRange('jam 3 sore sampai 5 sore');
    expect(r).toEqual({ startTime: '15:00', endTime: '17:00' });

    const single = extractTimeRange('pukul 7 malam');
    expect(single).toEqual({ startTime: '19:00', endTime: '20:30' });
  });

  it('parses task creation with relative deadline and urgent priority', () => {
    const res = parseIndonesianVoiceCommand(
      'Tambah tugas PR Fisika Bab 3 deadline besok jam 20.00 mendesak',
      refNow
    );
    expect(res.toolCalls.length).toBe(1);
    expect(res.toolCalls[0].tool).toBe('create_task');
    expect(res.toolCalls[0].args.title).toContain('Fisika');
    expect(res.toolCalls[0].args.deadlineDate).toBe('2026-11-29');
    expect(res.toolCalls[0].args.deadlineTime).toBe('20:00');
    expect(res.toolCalls[0].args.priority).toBe('urgent');
  });

  it('parses exam creation with Indonesian month name', () => {
    const date = extractTargetDate('tanggal 5 Desember', refNow);
    expect(date).toBe('2026-12-05');

    const res = parseIndonesianVoiceCommand('Set ujian UTS Kimia tanggal 5 Desember', refNow);
    expect(res.toolCalls.length).toBe(1);
    expect(res.toolCalls[0].tool).toBe('create_exam');
    expect(res.toolCalls[0].args.examDate).toBe('2026-12-05');
  });

  it('parses focus timer start, pause, and reset commands', () => {
    const start = parseIndonesianVoiceCommand('Mulai fokus 45 menit', refNow);
    expect(start.toolCalls[0].tool).toBe('start_focus');
    expect(start.toolCalls[0].args.minutes).toBe(45);

    const pause = parseIndonesianVoiceCommand('Jeda timer fokus', refNow);
    expect(pause.toolCalls[0].tool).toBe('pause_focus');

    const reset = parseIndonesianVoiceCommand('Reset timer fokus', refNow);
    expect(reset.toolCalls[0].tool).toBe('reset_focus');
  });

  it('marks destructive delete commands as HIGH risk requiring confirmation', () => {
    const delTask = parseIndonesianVoiceCommand('Hapus tugas Fisika', refNow);
    expect(delTask.toolCalls[0].tool).toBe('delete_task');
    expect(delTask.toolCalls[0].riskLevel).toBe('high');

    const delSch = parseIndonesianVoiceCommand('Hapus jadwal Matematika hari Senin', refNow);
    expect(delSch.toolCalls[0].tool).toBe('delete_schedule');
    expect(delSch.toolCalls[0].riskLevel).toBe('high');
  });

  it('parses complete task, note, query summary, and navigation commands', () => {
    const complete = parseIndonesianVoiceCommand('Selesaikan tugas Fisika', refNow);
    expect(complete.toolCalls[0].tool).toBe('complete_task');

    const note = parseIndonesianVoiceCommand('Catat rumus energi kinetik setengah mv kuadrat', refNow);
    expect(note.toolCalls[0].tool).toBe('add_note');
    expect(note.toolCalls[0].args.content).toContain('energi kinetik');

    const query = parseIndonesianVoiceCommand('Jadwal hari ini apa saja?', refNow);
    expect(query.toolCalls[0].tool).toBe('query_summary');
    expect(query.toolCalls[0].args.topic).toBe('schedules');

    const nav = parseIndonesianVoiceCommand('Buka jadwal', refNow);
    expect(nav.toolCalls[0].tool).toBe('navigate_to');
    expect(nav.toolCalls[0].args.tab).toBe('Jadwal');
  });

  it('strips redundant "tugas" word from PR titles and gives warm study help for tutoring prompts', () => {
    const pr = parseIndonesianVoiceCommand('Tambah tugas PR Fisika deadline besok', refNow);
    expect(pr.toolCalls[0].tool).toBe('create_task');
    expect(pr.toolCalls[0].args.title).toBe('PR Fisika');

    const tutor = parseIndonesianVoiceCommand('bantu belajar fisika', refNow);
    expect(tutor.toolCalls.length).toBe(0);
    expect(tutor.replyText.toLowerCase()).toContain('fisika');
    expect(tutor.replyText).not.toContain('belum yakin perintah itu');

    const greet = parseIndonesianVoiceCommand('halo aiko', refNow);
    expect(greet.replyText.toLowerCase()).toContain('aiko');
  });
});

