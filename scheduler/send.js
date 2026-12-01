'use strict';
/**
 * GitHub Actions her 15 dakikada bir bu dosyayı çalıştırır.
 * - Regl günlerinde (active=true) günde 3 rastgele saat planlar (sabah / öğleden sonra / akşam)
 * - Zamanı gelen slot için rastgele bir iltifatı FCM ile gönderir
 * - Aynı iltifat, liste bitmeden tekrar etmez
 */

const compliments = require('./iltifatlar.json');

const TR_OFFSET_MS = 3 * 3600 * 1000;                 // Türkiye UTC+3 (yaz saati yok)
const WINDOWS = [[9 * 60, 12 * 60], [13 * 60, 17 * 60], [18 * 60, 21 * 60 + 30]]; // dakika cinsinden
const STALE_MIN = 90;                                  // 90 dk'dan fazla geçmiş slot atlanır
const MAX_DAY = 14;                                    // "regl bitti" unutulursa güvenlik sınırı
const TITLE = '🌸 sana bir not var';

const trNow = (ms = Date.now()) => new Date(ms + TR_OFFSET_MS);
const trDate = (d) => d.toISOString().slice(0, 10);
const trMinutes = (d) => d.getUTCHours() * 60 + d.getUTCMinutes();

function dayNumber(start, today) {
  const a = Date.parse(start + 'T00:00:00Z');
  const b = Date.parse(today + 'T00:00:00Z');
  return Math.round((b - a) / 864e5) + 1;
}

function makePlan(today, rnd = Math.random) {
  return {
    date: today,
    times: WINDOWS.map(([a, b]) => a + Math.floor(rnd() * (b - a + 1))),
    done: WINDOWS.map(() => false),
  };
}

function pickCompliment(used, total, rnd = Math.random) {
  let usedList = Array.isArray(used) ? used.filter((i) => i >= 0 && i < total) : [];
  let pool = [];
  for (let i = 0; i < total; i++) if (!usedList.includes(i)) pool.push(i);
  if (!pool.length) { usedList = []; pool = Array.from({ length: total }, (_, i) => i); }
  const idx = pool[Math.floor(rnd() * pool.length)];
  return { idx, used: [...usedList, idx] };
}

/** Planı değerlendirir: çok eski slotları kapatır, gönderilecek ilk slotu döndürür. */
function evaluate(plan, nowMin) {
  const next = { date: plan.date, times: plan.times.slice(), done: plan.done.slice() };
  let slot = null;
  for (let i = 0; i < next.times.length; i++) {
    if (next.done[i] || nowMin < next.times[i]) continue;
    if (nowMin - next.times[i] > STALE_MIN) { next.done[i] = true; continue; }
    if (slot === null) slot = i;
  }
  return { plan: next, slot };
}

async function main() {
  const admin = require('firebase-admin');
  const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '');
  admin.initializeApp({ credential: admin.credential.cert(sa) });
  const db = admin.firestore();
  const messaging = admin.messaging();
  const testNow = process.env.TEST_NOW === '1';

  const now = trNow();
  const today = trDate(now);
  const nowMin = trMinutes(now);

  const query = testNow ? db.collection('devices') : db.collection('devices').where('active', '==', true);
  const snap = await query.get();

  // Aynı token birden fazla belgede varsa (anonim kimlik sıfırlanmışsa) en yenisini kullan
  const byToken = new Map();
  for (const d of snap.docs) {
    const v = d.data();
    if (!v.token) continue;
    const cur = byToken.get(v.token);
    if (!cur || (v.updatedAt || 0) > (cur.data().updatedAt || 0)) byToken.set(v.token, d);
  }

  console.log(`[${today} ${Math.floor(nowMin / 60)}:${String(nowMin % 60).padStart(2, '0')} TR] ${byToken.size} cihaz`);

  for (const doc of byToken.values()) {
    const data = doc.data();
    const update = {};

    if (testNow) {
      const { idx } = pickCompliment([], compliments.length);
      await send(messaging, doc, data.token, compliments[idx], 'test-' + Date.now(), update);
      if (Object.keys(update).length) await doc.ref.update(update);
      continue;
    }

    if (!data.startDate) continue;
    const day = dayNumber(data.startDate, today);
    if (day < 1 || day > MAX_DAY) { console.log(`  ${doc.id}: gün ${day}, atlandı`); continue; }

    const basePlan = data.plan && data.plan.date === today ? data.plan : makePlan(today);
    const { plan, slot } = evaluate(basePlan, nowMin);

    if (slot !== null) {
      const { idx, used } = pickCompliment(data.usedIdx, compliments.length);
      const ok = await send(messaging, doc, data.token, compliments[idx], `iltifat-${today}-${slot}`, update);
      if (ok) { plan.done[slot] = true; update.usedIdx = used; }
    }

    if (JSON.stringify(plan) !== JSON.stringify(data.plan)) update.plan = plan;
    if (Object.keys(update).length) await doc.ref.update(update);
    console.log(`  ${doc.id}: gün ${day}, planlanan ${plan.times.map((m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`).join(' ')}`);
  }
}

async function send(messaging, doc, token, body, tag, update) {
  try {
    await messaging.send({
      token,
      data: { title: TITLE, body, tag },
      webpush: { headers: { Urgency: 'high', TTL: '3600' } },
    });
    console.log(`  gönderildi (${doc.id}): ${body}`);
    return true;
  } catch (e) {
    const code = e && (e.code || (e.errorInfo && e.errorInfo.code));
    if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
      const admin = require('firebase-admin');
      update.token = admin.firestore.FieldValue.delete();
      console.log(`  geçersiz token silindi (${doc.id})`);
    } else {
      console.error(`  gönderilemedi (${doc.id}):`, code || e.message);
    }
    return false;
  }
}

module.exports = { makePlan, pickCompliment, evaluate, dayNumber, trNow, trDate, trMinutes, WINDOWS, STALE_MIN };

if (require.main === module) {
  main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
}
