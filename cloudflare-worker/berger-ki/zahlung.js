// Online bezahlen per Link: Der Betrieb verbindet sein eigenes Stripe-Konto
// (geheimer oder eingeschränkter Schlüssel), der Kunde zahlt auf der
// Rechnungsseite (rechnung.html#<token>) per Karte, Apple Pay, Google Pay,
// Klarna, SEPA … - je nachdem, was im Stripe-Konto eingeschaltet ist. Das
// Geld geht direkt an den Betrieb, dieser Server sieht nur den Status.
//
// Ablage (Sammlung = env.PUSH_SAMMLUNG, nur für den Worker lesbar):
//   <Intern>/<bestand>/zahlung/stripe       Schlüssel des Betriebs (nie an die App zurück)
//   <Intern>/<bestand>/checkout/<token>     letzte Stripe-Checkout-Sitzung zu einem Rechnungslink
// Rechnungslinks (env.RECHNUNG_SAMMLUNG, Standard "rechnungLinks"): legt die
// App an; nur der Worker setzt dort status "bezahlt" und zahlung { … }.
// Anzahlung nach Online-Annahme: Angebotslinks (env.LINK_SAMMLUNG, Standard
// "angebotLinks") mit anzahlung { betrag, text, seite } von der App; ist der
// Link angenommen, zahlt der Kunde dort die erste Rate. Nur der Worker setzt
// anzahlung.status "bezahlt" und anzahlung.zahlung { … }.

import { firestoreRest, pushDienst } from './push.js';

export const STRIPE_API = 'https://api.stripe.com/v1';

/** Objekt -> application/x-www-form-urlencoded in Stripe-Schreibweise (a[b][0][c]=…). */
export function stripeFormular(daten, praefix = '') {
  const teile = [];
  for (const [k, v] of Object.entries(daten)) {
    if (v === undefined || v === null || v === '') continue;
    const name = praefix ? `${praefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((x, i) => teile.push(typeof x === 'object' ? stripeFormular(x, `${name}[${i}]`) : `${encodeURIComponent(`${name}[${i}]`)}=${encodeURIComponent(x)}`));
    else if (typeof v === 'object') teile.push(stripeFormular(v, name));
    else teile.push(`${encodeURIComponent(name)}=${encodeURIComponent(v)}`);
  }
  return teile.filter(Boolean).join('&');
}

const fehler = (status, m) => Object.assign(new Error(m), { status });
const TOKEN = /^[\w-]{32,64}$/;
/** sk_live_…, sk_test_…, rk_live_…, rk_test_… */
export const SCHLUESSEL = /^(sk|rk)_(live|test)_[A-Za-z0-9]{16,247}$/;
const cent = (euro) => Math.round((Number(euro) || 0) * 100);
const kurz = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Rücksprung nur zur eigenen Kundenseite (erlaubte Herkunft, Pfad endet auf rechnung.html bzw. angebot.html). */
export function rechnungsSeite(env, wunsch, datei = 'rechnung.html') {
  const erlaubt = String(env.ALLOWED_ORIGINS || '').split(',').map((x) => x.trim()).filter(Boolean);
  try {
    const u = new URL(String(wunsch || ''));
    const lokal = ['localhost', '127.0.0.1'].includes(u.hostname) && env.ZAHLUNG_LOKAL === 'true';
    if ((erlaubt.includes(u.origin) || lokal) && u.pathname.endsWith(`/${datei}`)) return `${u.origin}${u.pathname}`;
  } catch { /* ungültig */ }
  return null;
}

/** Was der Kunde zahlen soll: offener Betrag aus dem Link (in Cent, mind. 0,50 €). */
export function zahlbetragCent(link) {
  const c = cent(link?.beleg?.betrag);
  return c >= 50 && c <= 99999999 ? c : 0;
}

/** Stripe-Sitzung -> unser Status: bezahlt | wartet (z. B. SEPA in Bearbeitung) | offen | abgelaufen */
export function sitzungsStatus(s) {
  if (!s) return 'offen';
  if (s.payment_status === 'paid' || s.payment_status === 'no_payment_required') return 'bezahlt';
  if (s.status === 'complete') return 'wartet';
  if (s.status === 'expired') return 'abgelaufen';
  return 'offen';
}

const ZAHLART = { card: 'Karte', sepa_debit: 'SEPA-Lastschrift', klarna: 'Klarna', paypal: 'PayPal', link: 'Link', giropay: 'giropay', sofort: 'Sofort', eps: 'eps', ideal: 'iDEAL', bancontact: 'Bancontact', revolut_pay: 'Revolut Pay', amazon_pay: 'Amazon Pay' };

/**
 * env: PUSH_SAMMLUNG, RECHNUNG_SAMMLUNG, KONTEN_SAMMLUNG, GEMEINSAMER_BESTAND,
 * ALLOWED_ORIGINS, STRIPE_API_BASIS (nur Tests), ZAHLUNG_LOKAL (nur Tests).
 * kontoFuer(uid) -> { bestand, rolle } | null, wie beim Push-Dienst.
 */
export function zahlungDienst(env, { fetchFn = fetch, kontoFuer = null, jetzt = () => Date.now() } = {}) {
  const db = firestoreRest(env, { fetchFn });
  if (!db) return null;
  const INTERN = env.PUSH_SAMMLUNG || 'pushIntern';
  const LINKS = env.RECHNUNG_SAMMLUNG || 'rechnungLinks';
  const ANGEBOTE = env.LINK_SAMMLUNG || 'angebotLinks';
  const KONTEN = env.KONTEN_SAMMLUNG || 'teamKonten';
  const GEMEINSAM = env.GEMEINSAMER_BESTAND || '';
  const API = env.STRIPE_API_BASIS || STRIPE_API;

  const konto = kontoFuer || (async (uid) => {
    const k = await db.get(`${KONTEN}/${uid}`);
    if (k?.betrieb) return { bestand: k.betrieb, rolle: k.rolle || 'mitarbeiter' };
    return GEMEINSAM ? null : { bestand: uid, rolle: 'admin' };
  });

  async function buero(uid) {
    const k = await konto(uid);
    if (!k?.bestand || !['admin', 'buero'].includes(k.rolle)) throw fehler(403, 'Nur Inhaber und Büro richten Zahlungen ein.');
    return k;
  }

  async function stripe(schluessel, methode, pfad, daten = null) {
    const r = await fetchFn(`${API}${pfad}`, {
      method: methode,
      headers: { Authorization: `Bearer ${schluessel}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' },
      body: daten ? stripeFormular(daten) : undefined,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = fehler(r.status === 401 || r.status === 403 ? 400 : 502, r.status === 401 ? 'Stripe lehnt den Schlüssel ab.' : r.status === 403 ? 'Dem Schlüssel fehlen Rechte (Checkout Sessions: Schreiben).' : `Stripe: ${kurz(d?.error?.message || r.status, 200)}`);
      e.stripe = r.status;
      throw e;
    }
    return d;
  }

  const ablage = (bestand) => `${INTERN}/${bestand}/zahlung/stripe`;

  async function linkUndBetrieb(token, sammlung = LINKS) {
    if (!TOKEN.test(String(token || ''))) throw fehler(404, 'Dieser Link ist nicht mehr gültig.');
    const l = await db.get(`${sammlung}/${token}`);
    if (!l || l.token !== token) throw fehler(404, 'Dieser Link ist nicht mehr gültig.');
    const k = await konto(l.uid).catch(() => null);
    if (!k?.bestand) throw fehler(404, 'Dieser Link ist nicht mehr gültig.');
    return { l, bestand: k.bestand };
  }

  /** Bezahlt-Status in den Link schreiben (einmal) und das Büro benachrichtigen. */
  async function alsBezahlt(token, l, bestand, s, { anzahlung = false } = {}) {
    if (anzahlung ? l.anzahlung?.status === 'bezahlt' : l.status === 'bezahlt') return;
    const pi = s.payment_intent && typeof s.payment_intent === 'object' ? s.payment_intent : null;
    const methode = pi?.payment_method_types?.[0] || s.payment_method_types?.[0] || '';
    const zahlung = {
      am: new Date((s.created ? s.created * 1000 : jetzt())).toISOString().slice(0, 10),
      betrag: (Number(s.amount_total) || 0) / 100,
      art: ZAHLART[methode] || methode || 'online',
      anbieter: 'stripe',
      sitzung: String(s.id || '').slice(0, 120),
      zahlungsId: String(pi?.id || s.payment_intent || '').slice(0, 120),
      gemeldetAm: new Date(jetzt()).toISOString(),
    };
    const ok = anzahlung
      ? await db.aendere(`${ANGEBOTE}/${token}`, { anzahlung: { ...l.anzahlung, status: 'bezahlt', zahlung } })
      : await db.aendere(`${LINKS}/${token}`, { status: 'bezahlt', zahlung });
    if (!ok) return;
    // nur einmal melden, auch wenn Kundenseite und App gleichzeitig nachsehen
    if (!(await db.setze(`${INTERN}/${bestand}/gemeldet/${anzahlung ? 'anzahlung' : 'zahlung'}-${token}`, { am: zahlung.gemeldetAm }, { nurNeu: true }))) return;
    const push = pushDienst(env, { fetchFn, kontoFuer: konto, jetzt });
    const name = kurz(l.kunde?.name, 60);
    const betrag = zahlung.betrag.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
    await push?.anBuero(bestand, {
      titel: (anzahlung ? `💶 Anzahlung zu Angebot ${l.projekt?.angebot?.nummer || ''} online bezahlt` : `💶 ${l.beleg?.titel || 'Rechnung'} ${l.beleg?.nummer || ''} online bezahlt`).replace(/\s+/g, ' '),
      text: [name, betrag, zahlung.art].filter(Boolean).join(' · '),
      url: l.projektId ? `#/p/${encodeURIComponent(l.projektId)}` : '#/',
      tag: `zahlung-${token.slice(0, 8)}`,
    }).catch((err) => console.warn('Push:', err?.message || err));
  }

  /** Stripe-Sitzung anlegen oder eine offene wiederverwenden -> { url } */
  async function sitzung({ token, merkName, bestand, cfg, betrag, titel, beschreibung, nummer, metadata, seite, bezahlt }) {
    const merk = `${INTERN}/${bestand}/checkout/${merkName}`;
    const alt = await db.get(merk);
    if (alt?.sitzung && alt.betrag === betrag && alt.endung === cfg.endung) {
      const s = await stripe(cfg.schluessel, 'GET', `/checkout/sessions/${encodeURIComponent(alt.sitzung)}`).catch(() => null);
      const st = sitzungsStatus(s);
      if (st === 'bezahlt') { await bezahlt(s); throw fehler(409, 'Das ist bereits bezahlt.'); }
      if (st === 'wartet') throw fehler(409, 'Ihre Zahlung wird gerade bearbeitet.');
      if (st === 'offen' && s?.url) return { url: s.url, neu: false };
    }
    const s = await stripe(cfg.schluessel, 'POST', '/checkout/sessions', {
      mode: 'payment',
      line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: betrag, product_data: { name: titel, description: beschreibung || undefined } } }],
      client_reference_id: nummer || undefined,
      metadata: { ...metadata, token: token.slice(0, 8) },
      payment_intent_data: { description: titel, metadata },
      locale: 'de',
      success_url: `${seite}?zahlung=ok#${token}`,
      cancel_url: `${seite}#${token}`,
      expires_at: String(Math.floor(jetzt() / 1000) + 23 * 3600),
    });
    await db.setze(merk, { sitzung: String(s.id), betrag, endung: cfg.endung, am: new Date(jetzt()).toISOString() });
    return { url: s.url, neu: true };
  }

  /** Anzahlung zu einem angenommenen Angebotslink bezahlen -> { url } */
  async function anzahlungCheckout(token) {
    const { l, bestand } = await linkUndBetrieb(token, ANGEBOTE);
    const a = l.anzahlung;
    if (a?.status === 'bezahlt') throw fehler(409, 'Die Anzahlung ist bereits bezahlt.');
    if (!a || a.status !== 'offen') throw fehler(400, 'Für dieses Angebot ist keine Online-Anzahlung vorgesehen.');
    if (l.status !== 'angenommen') throw fehler(400, 'Die Anzahlung ist erst nach der Auftragserteilung möglich.');
    const betrag = zahlbetragCent({ beleg: { betrag: a.betrag } });
    if (!betrag) throw fehler(400, 'Der Betrag kann nicht online bezahlt werden.');
    const seite = rechnungsSeite(env, a.seite, 'angebot.html');
    if (!seite) throw fehler(400, 'Rücksprungadresse ungültig.');
    const cfg = await db.get(ablage(bestand));
    if (!cfg?.schluessel) throw fehler(400, 'Online-Zahlung ist beim Betrieb gerade nicht eingerichtet.');
    const nummer = kurz(l.projekt?.angebot?.nummer, 40);
    const r = await sitzung({
      token, merkName: `a-${token}`, bestand, cfg, betrag, seite, nummer,
      titel: `Anzahlung zu Angebot ${nummer}`.trim(),
      beschreibung: kurz([a.text, l.projekt?.titel].filter(Boolean).join(' – '), 200),
      metadata: { angebot: nummer, art: 'anzahlung' },
      bezahlt: (s) => alsBezahlt(token, l, bestand, s, { anzahlung: true }),
    });
    if (r.neu) await db.aendere(`${ANGEBOTE}/${token}`, { anzahlung: { ...a, checkoutAm: new Date(jetzt()).toISOString() } }).catch(() => {});
    return { url: r.url };
  }

  async function anzahlungPruefen(token) {
    const { l, bestand } = await linkUndBetrieb(token, ANGEBOTE);
    if (!l.anzahlung) return { status: 'offen' };
    if (l.anzahlung.status === 'bezahlt') return { status: 'bezahlt', zahlung: l.anzahlung.zahlung || null };
    const merk = await db.get(`${INTERN}/${bestand}/checkout/a-${token}`);
    const cfg = merk?.sitzung ? await db.get(ablage(bestand)) : null;
    if (!merk?.sitzung || !cfg?.schluessel) return { status: 'offen' };
    const s = await stripe(cfg.schluessel, 'GET', `/checkout/sessions/${encodeURIComponent(merk.sitzung)}?expand%5B%5D=payment_intent`);
    const st = sitzungsStatus(s);
    if (st === 'bezahlt') {
      await alsBezahlt(token, l, bestand, s, { anzahlung: true });
      return { status: 'bezahlt', zahlung: (await db.get(`${ANGEBOTE}/${token}`))?.anzahlung?.zahlung || null };
    }
    return { status: st };
  }

  return {
    /** Status für die App: { stripe: { aktiv, modus, endung, seit } } - nie der Schlüssel selbst. */
    async status(nutzer) {
      const k = await buero(nutzer.uid);
      const s = await db.get(ablage(k.bestand));
      return { stripe: s?.schluessel ? { aktiv: true, modus: s.modus, endung: s.endung, seit: s.seit, konto: s.konto || '' } : { aktiv: false } };
    },

    async einrichten(nutzer, body) {
      const k = await buero(nutzer.uid);
      const schluessel = String(body?.schluessel || '').trim();
      if (!SCHLUESSEL.test(schluessel)) throw fehler(400, 'Das ist kein Stripe-Schlüssel (beginnt mit sk_live_, rk_live_, sk_test_ oder rk_test_).');
      // Probe: Checkout-Sitzungen lesen dürfen (braucht jeder Bezahllink)
      await stripe(schluessel, 'GET', '/checkout/sessions?limit=1');
      let kontoName = '';
      try {
        const a = await stripe(schluessel, 'GET', '/account');
        kontoName = kurz(a?.settings?.dashboard?.display_name || a?.business_profile?.name || '', 80);
      } catch { /* eingeschränkte Schlüssel dürfen das Konto oft nicht lesen */ }
      const modus = schluessel.includes('_live_') ? 'live' : 'test';
      const daten = { schluessel, modus, endung: schluessel.slice(-4), konto: kontoName, seit: new Date(jetzt()).toISOString(), von: nutzer.uid };
      await db.setze(ablage(k.bestand), daten);
      return { stripe: { aktiv: true, modus, endung: daten.endung, seit: daten.seit, konto: kontoName } };
    },

    async entfernen(nutzer) {
      const k = await buero(nutzer.uid);
      await db.loesche(ablage(k.bestand));
      return { stripe: { aktiv: false } };
    },

    /** Kundenseite: Stripe-Checkout für einen Rechnungslink (oder art "anzahlung": Angebotslink) öffnen -> { url } */
    async checkout(body) {
      const token = String(body?.token || '');
      if (body?.art === 'anzahlung') return anzahlungCheckout(token);
      const { l, bestand } = await linkUndBetrieb(token);
      if (l.status === 'bezahlt') throw fehler(409, 'Diese Rechnung ist bereits bezahlt.');
      if (l.status !== 'offen' || !(Date.parse(l.ablaufAm) > jetzt())) throw fehler(404, 'Dieser Link ist nicht mehr gültig.');
      if (!l.zahlarten?.karte) throw fehler(400, 'Online-Zahlung ist für diese Rechnung nicht freigeschaltet.');
      const betrag = zahlbetragCent(l);
      if (!betrag) throw fehler(400, 'Der Betrag kann nicht online bezahlt werden.');
      const seite = rechnungsSeite(env, l.seite);
      if (!seite) throw fehler(400, 'Rücksprungadresse ungültig.');
      const cfg = await db.get(ablage(bestand));
      if (!cfg?.schluessel) throw fehler(400, 'Online-Zahlung ist beim Betrieb gerade nicht eingerichtet.');
      const nummer = kurz(l.beleg?.nummer, 40);
      const r = await sitzung({
        token, merkName: token, bestand, cfg, betrag, seite, nummer,
        titel: `${kurz(l.beleg?.titel || 'Rechnung', 40)} ${nummer}`.trim(),
        beschreibung: kurz(l.projekt?.titel || l.betrieb?.firmenname, 200),
        metadata: { rechnung: nummer },
        bezahlt: (s) => alsBezahlt(token, l, bestand, s),
      }).catch((e) => { if (e.status === 409 && e.message === 'Das ist bereits bezahlt.') e.message = 'Diese Rechnung ist bereits bezahlt.'; throw e; });
      if (r.neu) await db.aendere(`${LINKS}/${token}`, { checkoutAm: new Date(jetzt()).toISOString() }).catch(() => {});
      return { url: r.url };
    },

    /** Kundenseite oder App: Zahlungsstand bei Stripe nachsehen -> { status } */
    async pruefen(body) {
      const token = String(body?.token || '');
      if (body?.art === 'anzahlung') return anzahlungPruefen(token);
      const { l, bestand } = await linkUndBetrieb(token);
      if (l.status === 'bezahlt') return { status: 'bezahlt', zahlung: l.zahlung || null };
      const merk = await db.get(`${INTERN}/${bestand}/checkout/${token}`);
      const cfg = merk?.sitzung ? await db.get(ablage(bestand)) : null;
      if (!merk?.sitzung || !cfg?.schluessel) return { status: 'offen' };
      const s = await stripe(cfg.schluessel, 'GET', `/checkout/sessions/${encodeURIComponent(merk.sitzung)}?expand%5B%5D=payment_intent`);
      const st = sitzungsStatus(s);
      if (st === 'bezahlt') {
        await alsBezahlt(token, l, bestand, s);
        return { status: 'bezahlt', zahlung: (await db.get(`${LINKS}/${token}`))?.zahlung || null };
      }
      return { status: st };
    },
  };
}
