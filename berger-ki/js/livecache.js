// Live-Zwischenspeicher für Sammlungen (Firestore).
//
// Vorher holte jeder Seitenwechsel alle Listen der Seite neu vom Server
// (die Startseite 18 Sammlungen, Projekte mehrfach). Jetzt: Die erste
// Abfrage einer Sammlung läuft wie bisher (Server, bei schlechtem Netz der
// Gerätespeicher). Danach hält eine Live-Verbindung die Sammlung aktuell,
// weitere Abfragen kommen ohne Warten aus dem Speicher - auch Änderungen
// anderer Geräte kommen über die Live-Verbindung an.
//
// Nach eigenem Schreiben in eine Sammlung läuft die nächste Abfrage noch
// einmal über den bisherigen Weg (sicher mit der eigenen Änderung), erst
// danach wieder aus dem Speicher.
//
// beobachten(samm, weiter, fehler) -> stop   (onSnapshot mit Metadaten)
// lesen(samm) -> Promise<snapshot>           (bisheriger Lesepfad)
// umwandeln(snapshot) -> Liste               (frische Objekte je Aufruf)
// docVon(snapshot, id) -> Objekt | null
//
// Schneller erster Start (optional): lesenCache(samm) liest den Stand vom
// letzten Mal aus dem Gerätespeicher. Ist er da, kommt die erste Abfrage
// sofort daraus; der Server-Stand wird im Hintergrund geholt. Weicht er ab,
// meldet veraltet(samm, ids) die geänderten Einträge (die App baut die Seite
// dann neu auf, nie mitten in einer Eingabe).

/** IDs, deren Inhalt sich zwischen zwei Ständen unterscheidet (neu, geändert, gelöscht). */
export function unterschiede(alt, neu) {
  const karte = (snap) => new Map((snap?.docs || []).map((d) => [d.id, JSON.stringify(typeof d.data === 'function' ? d.data() : d)]));
  const a = karte(alt), n = karte(neu);
  const ids = [];
  for (const [id, v] of n) if (a.get(id) !== v) ids.push(id);
  for (const id of a.keys()) if (!n.has(id)) ids.push(id);
  return ids;
}

export function liveSammlungen({ beobachten, lesen, umwandeln, docVon, lesenCache = null, veraltet = null }) {
  const eintraege = new Map(); // samm -> { snap, frisch, stop }
  const laufend = new Map(); // samm -> Promise<snapshot>
  const veraendert = new Map(); // samm -> Zähler eigener Schreibvorgänge
  const ohneLive = new Set(); // Sammlungen, deren Live-Verbindung fehlschlug
  const sofort = new Map(); // samm -> Promise<snapshot|null> (Stand vom letzten Mal, einmal je Sitzung)

  function starte(samm) {
    if (eintraege.has(samm) || ohneLive.has(samm)) return;
    const e = { snap: null, frisch: false, stop: null };
    eintraege.set(samm, e);
    e.stop = beobachten(samm, (snap) => {
      e.snap = snap;
      if (!snap?.metadata?.fromCache) e.frisch = true;
    }, () => {
      try { e.stop?.(); } catch { /* schon beendet */ }
      eintraege.delete(samm);
      ohneLive.add(samm);
    });
  }

  const bereit = (samm) => {
    const e = eintraege.get(samm);
    return e?.frisch && e.snap && !veraendert.get(samm) ? e : null;
  };

  function hole(samm) {
    if (laufend.has(samm)) return laufend.get(samm);
    const stand = veraendert.get(samm) || 0;
    const p = Promise.resolve().then(() => lesen(samm)).then((snap) => {
      // Nur zurücksetzen, wenn seitdem nicht noch einmal geschrieben wurde
      if ((veraendert.get(samm) || 0) === stand) veraendert.delete(samm);
      starte(samm);
      return snap;
    }).finally(() => { if (laufend.get(samm) === p) laufend.delete(samm); });
    laufend.set(samm, p);
    return p;
  }

  /** Erste Abfrage je Sitzung: Stand vom letzten Mal (oder null), Server im Hintergrund. */
  function ausSpeicher(samm) {
    if (!lesenCache || veraendert.get(samm)) return null;
    if (sofort.has(samm)) return sofort.get(samm);
    const p = Promise.resolve().then(() => lesenCache(samm)).catch(() => null).then((alt) => {
      if (!alt?.docs?.length) return null;
      // Bis der Server-Stand da ist, bekommen alle Abfragen den alten Stand;
      // danach (einmal je Sitzung) nie wieder aus dem alten Gerätespeicher.
      hole(samm).then((frisch) => {
        sofort.set(samm, null);
        const ids = unterschiede(alt, frisch);
        if (ids.length) veraltet?.(samm, ids);
      }).catch(() => { sofort.set(samm, null); });
      return alt;
    });
    sofort.set(samm, p);
    p.then((alt) => { if (!alt) sofort.set(samm, null); });
    return p;
  }

  return {
    /** Liste einer Sammlung (jeder Aufruf bekommt eigene Objekte). */
    async list(samm) {
      const e = bereit(samm);
      if (e) return umwandeln(e.snap);
      const vorrat = ausSpeicher(samm);
      const alt = vorrat ? await vorrat : null;
      if (alt) return umwandeln(alt);
      return umwandeln(await hole(samm));
    },
    /** Ein Dokument aus dem Speicher: { wert } oder undefined (dann normal lesen). */
    get(samm, id) {
      const e = bereit(samm);
      return e ? { wert: docVon(e.snap, id) } : undefined;
    },
    /** Nach eigenem Schreiben: nächste Abfrage wieder über den Server. */
    geschrieben(samm) {
      veraendert.set(samm, (veraendert.get(samm) || 0) + 1);
      // Laufende Abfrage könnte die Änderung noch nicht enthalten
      laufend.delete(samm);
    },
    /** Alle Live-Verbindungen beenden (Abmelden, anderer Bestand). */
    beenden() {
      for (const e of eintraege.values()) { try { e.stop?.(); } catch { /* egal */ } }
      eintraege.clear(); laufend.clear(); veraendert.clear(); ohneLive.clear(); sofort.clear();
    },
    /** Für Tests und Anzeige: Sammlungen mit Live-Verbindung. */
    aktiv: () => [...eintraege.keys()],
  };
}
