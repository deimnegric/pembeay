'use strict';
// Planlama mantığı için hızlı kontroller (firebase gerektirmez): node test.js
const assert = require('assert');
const s = require('./send.js');
const list = require('./iltifatlar.json');

// 1) plan: 3 slot, her biri kendi penceresinde
for (let n = 0; n < 500; n++) {
  const p = s.makePlan('2026-12-02');
  assert.strictEqual(p.times.length, 3);
  p.times.forEach((t, i) => assert(t >= s.WINDOWS[i][0] && t <= s.WINDOWS[i][1], 'pencere dışı'));
}

// 2) iltifat: liste bitmeden tekrar yok, bitince sıfırlanır
let used = [];
const seen = new Set();
for (let i = 0; i < list.length; i++) {
  const r = s.pickCompliment(used, list.length);
  assert(!seen.has(r.idx), 'tekrar etti');
  seen.add(r.idx); used = r.used;
}
assert.strictEqual(seen.size, list.length);
assert.strictEqual(s.pickCompliment(used, list.length).used.length, 1);

// 3) slot değerlendirme
const plan = { date: 'x', times: [600, 900, 1200], done: [false, false, false] };
assert.strictEqual(s.evaluate(plan, 590).slot, null);          // henüz erken
assert.strictEqual(s.evaluate(plan, 610).slot, 0);             // zamanı geldi
let e = s.evaluate(plan, 800);                                  // 600'daki slot 200 dk bayat
assert.strictEqual(e.slot, null); assert.strictEqual(e.plan.done[0], true);
e = s.evaluate(plan, 950);                                      // 900 taze, 600 bayat
assert.strictEqual(e.slot, 1); assert.strictEqual(e.plan.done[0], true);
assert.strictEqual(s.evaluate({ ...plan, done: [true, true, true] }, 1300).slot, null);

// 4) gün sayısı
assert.strictEqual(s.dayNumber('2026-12-01', '2026-12-01'), 1);
assert.strictEqual(s.dayNumber('2026-12-01', '2026-12-04'), 4);
assert.strictEqual(s.dayNumber('2026-11-29', '2026-12-02'), 4);

// 5) İstanbul saati
assert.strictEqual(s.trDate(s.trNow(Date.parse('2026-12-01T21:30:00Z'))), '2026-12-02'); // 00:30 TR
assert.strictEqual(s.trMinutes(s.trNow(Date.parse('2026-12-01T06:00:00Z'))), 9 * 60);

console.log('tüm kontroller geçti ✔');
