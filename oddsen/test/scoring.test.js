import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bustProbability,
  countFaces,
  describeSelection,
  isBust,
  rollScore,
  selectionScore,
} from '../scoring.js';

test('singles: ones are 100, fives are 50', () => {
  assert.equal(selectionScore([1]), 100);
  assert.equal(selectionScore([5]), 50);
  assert.equal(selectionScore([1, 1]), 200);
  assert.equal(selectionScore([5, 5]), 100);
  assert.equal(selectionScore([1, 5]), 150);
});

test('three of a kind matches the KCD table', () => {
  assert.equal(selectionScore([1, 1, 1]), 1000);
  assert.equal(selectionScore([2, 2, 2]), 200);
  assert.equal(selectionScore([3, 3, 3]), 300);
  assert.equal(selectionScore([4, 4, 4]), 400);
  assert.equal(selectionScore([5, 5, 5]), 500);
  assert.equal(selectionScore([6, 6, 6]), 600);
});

test('each extra die of a kind doubles the triple', () => {
  assert.equal(selectionScore([2, 2, 2, 2]), 400);
  assert.equal(selectionScore([2, 2, 2, 2, 2]), 800);
  assert.equal(selectionScore([2, 2, 2, 2, 2, 2]), 1600);
  assert.equal(selectionScore([1, 1, 1, 1]), 2000);
  assert.equal(selectionScore([6, 6, 6, 6, 6, 6]), 4800);
});

test('straights', () => {
  assert.equal(selectionScore([1, 2, 3, 4, 5]), 500);
  assert.equal(selectionScore([2, 3, 4, 5, 6]), 750);
  assert.equal(selectionScore([1, 2, 3, 4, 5, 6]), 1500);
  assert.equal(selectionScore([1, 2, 3, 4]), 0, 'four in a row is nothing');
});

test('a mixed selection adds up its combinations', () => {
  assert.equal(selectionScore([1, 1, 1, 5]), 1050);
  assert.equal(selectionScore([1, 1, 1, 5, 5]), 1100);
  assert.equal(selectionScore([4, 4, 4, 4, 5]), 850);
  assert.equal(selectionScore([6, 6, 6, 1]), 700);
});

test('every die in a selection must score', () => {
  assert.equal(selectionScore([]), 0);
  assert.equal(selectionScore([2]), 0);
  assert.equal(selectionScore([2, 3, 4]), 0);
  assert.equal(selectionScore([1, 3]), 0);
  assert.equal(selectionScore([1, 1, 2]), 0);
  assert.equal(selectionScore([5, 6, 6, 6]), 650, 'the 5 and three sixes both score');
});

test('rollScore picks the best combination in the roll', () => {
  assert.equal(rollScore([1, 2, 3, 4, 5, 5]), 500, 'straight 1-5 beats two fives');
  assert.equal(rollScore([2, 3, 4, 6]), 0);
  assert.equal(rollScore([2, 3, 4, 5]), 50);
  assert.equal(rollScore([1, 1, 2, 3, 4, 6]), 200);
  assert.equal(rollScore([1, 1, 1, 2, 2, 2]), 1200);
});

test('isBust is the empty score', () => {
  assert.equal(isBust([2, 3, 4, 6]), true);
  assert.equal(isBust([2, 3, 4, 5]), false);
  assert.equal(isBust([6, 6]), true);
  assert.equal(isBust([1]), false);
});

test('bust odds by enumeration', () => {
  assert.deepEqual(
    { busts: bustProbability(1).busts, total: bustProbability(1).total },
    { busts: 4, total: 6 },
  );
  assert.equal(bustProbability(2).busts, 16);
  assert.equal(bustProbability(3).busts, 60);
  assert.equal(bustProbability(4).busts, 204);
  assert.equal(bustProbability(5).busts, 600);
  assert.equal(bustProbability(6).busts, 1440);
  for (let dice = 1; dice < 6; dice += 1) {
    assert.ok(bustProbability(dice).p > bustProbability(dice + 1).p, 'fewer dice is riskier');
  }
});

test('names of combinations', () => {
  assert.equal(describeSelection([1]), 'en etta');
  assert.equal(describeSelection([5, 5]), 'två femmor');
  assert.equal(describeSelection([6, 6, 6]), 'tre sexor');
  assert.equal(describeSelection([2, 2, 2, 2]), 'fyra tvåor');
  assert.equal(describeSelection([1, 2, 3, 4, 5]), 'stege 1–5');
  assert.equal(describeSelection([1, 2, 3, 4, 5, 6]), 'hel stege 1–6');
  assert.equal(describeSelection([1, 1, 1, 5, 5]), 'tre ettor + två femmor');
});

test('countFaces always carries all six faces', () => {
  assert.deepEqual(countFaces([1, 1, 6]), { 1: 2, 2: 0, 3: 0, 4: 0, 5: 0, 6: 1 });
});
