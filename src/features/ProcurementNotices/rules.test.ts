import { describe, expect, it } from 'vitest';
import { cancelProblem, deleteProblem, editProblem, lastStage, republishProblem, stageProblem } from './rules';
import { makeNotice } from '@/test/fixtures';

const NOW = new Date('2026-12-10T06:00:00Z').getTime();
const past = '2026-12-05T04:00:00Z';
const future = '2026-12-20T04:00:00Z';
const stage = (kind: 'protocol' | 'results' | 'contract' | 'execution') => ({
  kind,
  note: 'x',
  attachments: [],
  published_at: past,
  updated_at: past,
});

describe('Правила этапов закупки', () => {
  it('до крайнего срока этапы закрыты, после — открыты по порядку', () => {
    const open = makeNotice({ deadline: future });
    expect(stageProblem(open, 'protocol', NOW)).toBe('Доступно после крайнего срока');

    const closed = makeNotice({ deadline: past });
    expect(stageProblem(closed, 'protocol', NOW)).toBeNull();
    expect(stageProblem(closed, 'results', NOW)).toBeNull();
    expect(stageProblem(closed, 'contract', NOW)).toBe('Сначала опубликуйте итоги');
    expect(stageProblem(closed, 'execution', NOW)).toBe('Сначала опубликуйте договор');

    const withResults = makeNotice({ deadline: past, stages: [stage('results')] });
    expect(stageProblem(withResults, 'contract', NOW)).toBeNull();
  });

  it('черновик и отменённое объявление этапов не получают', () => {
    expect(stageProblem(makeNotice({ status: 'draft', deadline: past }), 'results', NOW)).toBe('Сначала опубликуйте объявление');
    expect(stageProblem(makeNotice({ status: 'cancelled', deadline: past }), 'results', NOW)).toBe('Объявление отменено');
  });

  it('после повторной публикации договор по старому объявлению не оформляется', () => {
    const old = makeNotice({ deadline: past, republished_as: 9, stages: [stage('results')] });
    expect(stageProblem(old, 'contract', NOW)).toBe('Объявление опубликовано повторно');
    expect(stageProblem(old, 'protocol', NOW)).toBeNull();
  });

  it('объявление меняется только до крайнего срока', () => {
    expect(editProblem(makeNotice({ deadline: future }), NOW)).toBeNull();
    expect(editProblem(makeNotice({ status: 'draft', deadline: past }), NOW)).toBeNull();
    expect(editProblem(makeNotice({ deadline: past }), NOW)).toMatch(/истёк/);
    expect(editProblem(makeNotice({ status: 'cancelled', deadline: future }), NOW)).toMatch(/Отменённое/);
  });

  it('повторно публикуется только закрытое или отменённое объявление без договора', () => {
    expect(republishProblem(makeNotice({ deadline: future }), NOW)).toMatch(/не истёк/);
    expect(republishProblem(makeNotice({ deadline: past }), NOW)).toBeNull();
    expect(republishProblem(makeNotice({ status: 'cancelled', deadline: future }), NOW)).toBeNull();
    expect(republishProblem(makeNotice({ deadline: past, stages: [stage('results'), stage('contract')] }), NOW)).toMatch(/договор/);
    expect(republishProblem(makeNotice({ deadline: past, republished_as: 12 }), NOW)).toMatch(/№ 12/);
    expect(republishProblem(makeNotice({ status: 'draft', deadline: past }), NOW)).toMatch(/Черновик/);
  });

  it('отмена и удаление', () => {
    expect(cancelProblem(makeNotice())).toBeNull();
    expect(cancelProblem(makeNotice({ status: 'draft' }))).not.toBeNull();
    expect(cancelProblem(makeNotice({ stages: [stage('results'), stage('contract')] }))).toMatch(/договор/);
    expect(deleteProblem(makeNotice({ status: 'draft' }), false)).toBeNull();
    expect(deleteProblem(makeNotice(), false)).toMatch(/только отменить/);
    expect(deleteProblem(makeNotice(), true)).toBeNull();
  });

  it('убрать можно только последний опубликованный этап', () => {
    expect(lastStage(makeNotice())).toBeNull();
    expect(lastStage(makeNotice({ stages: [stage('protocol'), stage('results')] }))).toBe('results');
  });
});
