// Echter Firestore-Security-Rules-Test gegen einen LAUFENDEN Firestore-
// Emulator (nicht nur gegen die Cloudflare-Worker-Mocks in
// cloudflare-worker/jarvis-tests/) - deckt firestore.rules direkt ab: wer
// darf welche Collection lesen/schreiben, abhängig von der Rolle in
// users/{uid}.role.
//
// Phase 10.1 Hintergrund: der Phase-9-Commit (3adaac6) behauptete
// "38/38 Firestore-Regel-Tests ... grün", obwohl zu keinem Zeitpunkt eine
// solche Testdatei, eine firebase.json mit "emulators"-Block oder
// firebase-tools/@firebase/rules-unit-testing im Repo vorhanden waren -
// diese Behauptung war nicht verifizierbar/reproduzierbar. Diese Datei
// ersetzt das NICHT 1:1 (die ursprünglichen 38 Einzeltests sind nirgends
// dokumentiert und lassen sich nicht rekonstruieren), deckt aber die
// sicherheitskritischsten Regeln ab, die in Phase 9/10 tatsächlich bearbeitet
// wurden (siriGeraeteTokens, jarvisAktionen, sensible Collections, users).
//
// Ausführen (braucht einmalig "npm install" im Repo-Root):
//   npm run test:rules
// (nutzt "firebase emulators:exec", startet/stoppt den Firestore-Emulator
// automatisch; erfordert eine lokale Java-Installation, die der Emulator
// selbst benötigt)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, Timestamp, serverTimestamp, runTransaction, writeBatch } from 'firebase/firestore';

const hierDir = path.dirname(fileURLToPath(import.meta.url));
const rules = fs.readFileSync(path.join(hierDir, '..', 'firestore.rules'), 'utf8');

const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const [host, portStr] = emulatorHost.split(':');

const testEnv = await initializeTestEnvironment({
  projectId: 'demo-test',
  firestore: { host, port: Number(portStr), rules },
});

let bestanden = 0, fehlgeschlagen = 0;
async function pruefe(name, fn) {
  try { await fn(); console.log('OK  ', name); bestanden++; }
  catch (err) { console.log('FAIL', name, '-', err.message); fehlgeschlagen++; }
}

async function seedUser(uid, data) {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'users', uid), data);
  });
}

await testEnv.clearFirestore();
await seedUser('admin-1', { role: 'admin' });
await seedUser('buero-1', { role: 'buero' });
await seedUser('mitarbeiter-1', { role: 'mitarbeiter' });
await seedUser('admin-2', { role: 'admin' });
await seedUser('kunde-1', { role: 'kunde', kundeId: 'kunde-1' });
await seedUser('kunde-2', { role: 'kunde', kundeId: 'kunde-2' });
await seedUser('techniker-1', { role: 'techniker', mitarbeiterId: 'ma-tech-1' });
await seedUser('techniker-2', { role: 'techniker', mitarbeiterId: 'ma-tech-2' });
await seedUser('mitarbeiter-2', { role: 'mitarbeiter', mitarbeiterId: 'ma-2' });
await seedUser('mitarbeiter-3', { role: 'mitarbeiter', mitarbeiterId: 'ma-3' });
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), 'siriGeraeteTokens', 'tok-1'), { label: 'Test' });
  await setDoc(doc(ctx.firestore(), 'jarvisAktionen', 'akt-1'), { status: 'pending' });
  await setDoc(doc(ctx.firestore(), 'kunden', 'kunde-1'), { firma: 'Test' });
  await setDoc(doc(ctx.firestore(), 'angebote', 'angebot-1'), { kundeId: 'kunde-1', titel: 'Test-Angebot' });
  await setDoc(doc(ctx.firestore(), 'belegVorschlaege', 'vorschlag-1'), {
    ausgabeId: 'a1', status: 'offen',
    alteWerte: { betragBrutto: 0 }, neueWerte: { betragBrutto: 100 }, erwarteteVersion: 'v1',
  });
  await setDoc(doc(ctx.firestore(), 'aufgaben', 'aufgabe-1'), { titel: 'Test-Aufgabe' });
  await setDoc(doc(ctx.firestore(), 'serviceauftraege', 'sa-1'), {
    externeAuftragsnummer: 'SE-001', kundenname: 'Max Mustermann', kundeId: 'kunde-1',
    technikerIds: ['ma-tech-1'], status: 'zugewiesen', technikerNotizen: '',
  });
});

await pruefe('R1: nicht angemeldeter Nutzer kann siriGeraeteTokens NICHT lesen', async () => {
  const unauth = testEnv.unauthenticatedContext();
  await assertFails(getDoc(doc(unauth.firestore(), 'siriGeraeteTokens', 'tok-1')));
});

await pruefe('R2: Rolle "buero" kann siriGeraeteTokens NICHT lesen (nur admin)', async () => {
  const buero = testEnv.authenticatedContext('buero-1');
  await assertFails(getDoc(doc(buero.firestore(), 'siriGeraeteTokens', 'tok-1')));
});

await pruefe('R3: Rolle "admin" KANN siriGeraeteTokens lesen', async () => {
  const admin = testEnv.authenticatedContext('admin-1');
  await assertSucceeds(getDoc(doc(admin.firestore(), 'siriGeraeteTokens', 'tok-1')));
});

await pruefe('R4: Rolle "admin" kann jarvisAktionen NICHT schreiben (write:false - rein serverseitig per Service-Account, nie direkt aus dem Browser)', async () => {
  const admin = testEnv.authenticatedContext('admin-1');
  await assertFails(setDoc(doc(admin.firestore(), 'jarvisAktionen', 'akt-1'), { status: 'freigegeben' }));
});

await pruefe('R5: Rolle "admin" KANN jarvisAktionen lesen', async () => {
  const admin = testEnv.authenticatedContext('admin-1');
  await assertSucceeds(getDoc(doc(admin.firestore(), 'jarvisAktionen', 'akt-1')));
});

await pruefe('R6: Rolle "mitarbeiter" kann die sensible Collection "kunden" NICHT lesen (nur admin/büro)', async () => {
  const mitarbeiter = testEnv.authenticatedContext('mitarbeiter-1');
  await assertFails(getDoc(doc(mitarbeiter.firestore(), 'kunden', 'kunde-1')));
});

await pruefe('R7: Rolle "buero" KANN die sensible Collection "kunden" lesen', async () => {
  const buero = testEnv.authenticatedContext('buero-1');
  await assertSucceeds(getDoc(doc(buero.firestore(), 'kunden', 'kunde-1')));
});

await pruefe('R8: ein Nutzer kann sein EIGENES users-Dokument lesen, aber nicht das eines anderen (außer admin)', async () => {
  const buero = testEnv.authenticatedContext('buero-1');
  await assertSucceeds(getDoc(doc(buero.firestore(), 'users', 'buero-1')));
  await assertFails(getDoc(doc(buero.firestore(), 'users', 'mitarbeiter-1')));
  const admin = testEnv.authenticatedContext('admin-1');
  await assertSucceeds(getDoc(doc(admin.firestore(), 'users', 'mitarbeiter-1')));
});

// =============================================================================
// Phase 11 Punkt 3: erweiterte Rollenprüfung - Kundenportal (strikt auf
// eigene kundeId beschränkt), gemeinsam genutzte Collections (alle drei
// internen Rollen), und die neue belegVorschlaege-Collection (Phase 11
// Punkt 1, bulkFixReceipts-Vorschlagsmodus - admin/büro wie "ausgaben").
// =============================================================================

await pruefe('R9: Rolle "kunde" kann NUR das eigene Kunden-Dokument lesen, nicht das eines anderen Kunden', async () => {
  const kunde1 = testEnv.authenticatedContext('kunde-1');
  await assertSucceeds(getDoc(doc(kunde1.firestore(), 'kunden', 'kunde-1')));
  await assertFails(getDoc(doc(kunde1.firestore(), 'kunden', 'kunde-2')));
});

await pruefe('R10: Rolle "kunde" kann ein Angebot lesen, das zur eigenen kundeId gehört, aber keine interne Collection wie "aufgaben"', async () => {
  const kunde1 = testEnv.authenticatedContext('kunde-1');
  await assertSucceeds(getDoc(doc(kunde1.firestore(), 'angebote', 'angebot-1')));
  await assertFails(getDoc(doc(kunde1.firestore(), 'aufgaben', 'aufgabe-1')));
});

await pruefe('R11: "kunde" hat KEINEN Zugriff über die generelle isSensitiveCollection/isSharedCollection-Regel (nicht Teil von isAnyRole())', async () => {
  const kunde1 = testEnv.authenticatedContext('kunde-1');
  await assertFails(getDoc(doc(kunde1.firestore(), 'kunden', 'kunde-1-nicht-vorhanden')));
  await assertFails(setDoc(doc(kunde1.firestore(), 'angebote', 'angebot-1'), { titel: 'manipuliert' }));
});

await pruefe('R12: alle drei internen Rollen (admin/büro/mitarbeiter) dürfen die geteilte Collection "aufgaben" lesen', async () => {
  for (const uid of ['admin-1', 'buero-1', 'mitarbeiter-1']) {
    await assertSucceeds(getDoc(doc(testEnv.authenticatedContext(uid).firestore(), 'aufgaben', 'aufgabe-1')));
  }
});

await pruefe('R13: Rolle "admin" KANN einen offenen Beleg-Vorschlag per Teil-Update korrekt ablehnen (eigene uid als abgelehntVonUid, keine inhaltlichen Felder geändert)', async () => {
  const admin = testEnv.authenticatedContext('admin-1');
  await assertSucceeds(getDoc(doc(admin.firestore(), 'belegVorschlaege', 'vorschlag-1')));
  await assertSucceeds(updateDoc(doc(admin.firestore(), 'belegVorschlaege', 'vorschlag-1'), { status: 'abgelehnt', abgelehntVonUid: 'admin-1' }));
});

await pruefe('R14: Rolle "mitarbeiter" kann belegVorschlaege NICHT lesen UND NICHT schreiben (bewusst admin-only, siehe unten)', async () => {
  const mitarbeiter = testEnv.authenticatedContext('mitarbeiter-1');
  await assertFails(getDoc(doc(mitarbeiter.firestore(), 'belegVorschlaege', 'vorschlag-1')));
  await assertFails(updateDoc(doc(mitarbeiter.firestore(), 'belegVorschlaege', 'vorschlag-1'), { status: 'abgelehnt', abgelehntVonUid: 'mitarbeiter-1' }));
});

await pruefe('R14b: Rolle "büro" kann belegVorschlaege NICHT lesen/schreiben - bewusst ADMIN-ONLY, anders als "ausgaben" selbst (JARVIS/KI-Bürokraft-Automation ist im gesamten Rollout auf admin beschränkt)', async () => {
  const buero = testEnv.authenticatedContext('buero-1');
  await assertFails(getDoc(doc(buero.firestore(), 'belegVorschlaege', 'vorschlag-1')));
  await assertFails(updateDoc(doc(buero.firestore(), 'belegVorschlaege', 'vorschlag-1'), { status: 'abgelehnt', abgelehntVonUid: 'buero-1' }));
});

// =============================================================================
// Phase 11.1 Punkt 1: Belegfreigaben dürfen NICHT allein durch Client-Code
// (belegvorschlaege.js) abgesichert sein - die folgenden Angriffe müssen
// SERVERSEITIG (durch firestore.rules selbst) abgelehnt werden, unabhängig
// davon, ob sie über die echte App, eine manipulierte Browseranfrage oder
// eine veränderte JavaScript-Datei kommen. Jeder dieser Tests simuliert
// genau das: ein direkter Firestore-Schreibzugriff, der belegvorschlaege.js
// komplett umgeht.
// =============================================================================

await pruefe('R16: ein admin/büro-Nutzer kann über einen direkten Schreibzugriff NICHT die inhaltlichen Felder eines Vorschlags verändern (z.B. neueWerte nachträglich erhöhen) und ihn dabei "freigeben"', async () => {
  const admin = testEnv.authenticatedContext('admin-1');
  await assertFails(updateDoc(doc(admin.firestore(), 'belegVorschlaege', 'vorschlag-1'), {
    status: 'freigegeben', freigegebenVonUid: 'admin-1', neueWerte: { betragBrutto: 999999 },
  }));
});

await pruefe('R17: ein bereits entschiedener Vorschlag (nicht mehr "offen") kann NICHT erneut freigegeben/abgelehnt werden - verhindert eine doppelte Anwendung über einen direkten Schreibzugriff', async () => {
  const admin = testEnv.authenticatedContext('admin-1');
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'belegVorschlaege', 'vorschlag-entschieden'), {
      ausgabeId: 'a1', status: 'freigegeben', alteWerte: { betragBrutto: 0 }, neueWerte: { betragBrutto: 100 }, erwarteteVersion: 'v1',
    });
  });
  await assertFails(updateDoc(doc(admin.firestore(), 'belegVorschlaege', 'vorschlag-entschieden'), { status: 'abgelehnt', abgelehntVonUid: 'admin-1' }));
});

await pruefe('R18: ein zweiter, ebenfalls berechtigter admin kann eine Freigabe NICHT im Namen eines ANDEREN Nutzers eintragen (freigegebenVonUid muss der eigenen uid entsprechen, auch wenn die Rolle an sich passt)', async () => {
  const admin2 = testEnv.authenticatedContext('admin-2');
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'belegVorschlaege', 'vorschlag-fremd'), {
      ausgabeId: 'a1', status: 'offen', alteWerte: { betragBrutto: 0 }, neueWerte: { betragBrutto: 100 }, erwarteteVersion: 'v1',
    });
  });
  await assertFails(updateDoc(doc(admin2.firestore(), 'belegVorschlaege', 'vorschlag-fremd'), { status: 'freigegeben', freigegebenVonUid: 'admin-1' }));
  await assertSucceeds(updateDoc(doc(admin2.firestore(), 'belegVorschlaege', 'vorschlag-fremd'), { status: 'freigegeben', freigegebenVonUid: 'admin-2' }));
});

await pruefe('R19: aus dem Browser kann NIE ein neuer Beleg-Vorschlag angelegt werden - das darf ausschließlich der KI-Bürokraft-Worker per Service-Account (umgeht Regeln per Definition)', async () => {
  const admin = testEnv.authenticatedContext('admin-1');
  await assertFails(setDoc(doc(admin.firestore(), 'belegVorschlaege', 'selbst-erfunden'), {
    ausgabeId: 'a1', status: 'offen', alteWerte: {}, neueWerte: { betragBrutto: 50000 }, erwarteteVersion: 'x',
  }));
});

await pruefe('R20: ein Beleg-Vorschlag kann NICHT auf einen willkürlichen Zielstatus gesetzt werden (z.B. direkt zurück auf "offen" oder einen erfundenen Status)', async () => {
  const admin = testEnv.authenticatedContext('admin-1');
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'belegVorschlaege', 'vorschlag-status-check'), {
      ausgabeId: 'a1', status: 'offen', alteWerte: { betragBrutto: 0 }, neueWerte: { betragBrutto: 100 }, erwarteteVersion: 'v1',
    });
  });
  await assertFails(updateDoc(doc(admin.firestore(), 'belegVorschlaege', 'vorschlag-status-check'), { status: 'erfundener-status' }));
});

await pruefe('R15: ein nicht angemeldeter Nutzer kann KEINE einzige der oben genannten Collections lesen', async () => {
  const unauth = testEnv.unauthenticatedContext();
  await assertFails(getDoc(doc(unauth.firestore(), 'belegVorschlaege', 'vorschlag-1')));
  await assertFails(getDoc(doc(unauth.firestore(), 'aufgaben', 'aufgabe-1')));
  await assertFails(getDoc(doc(unauth.firestore(), 'kunden', 'kunde-1')));
});

// =============================================================================
// Phase 0/1 der Service-/Techniker-/Personalverwaltung: neue Rolle
// "techniker" + neue Collection "serviceauftraege" (siehe firestore.rules
// Kommentar dort für die Begründung jeder einzelnen Einschränkung).
// =============================================================================

await pruefe('R21: ein Techniker kann einen ihm zugewiesenen Serviceauftrag lesen', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertSucceeds(getDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-1')));
});

await pruefe('R22: ein Techniker kann einen ihm NICHT zugewiesenen Serviceauftrag NICHT lesen', async () => {
  const tech2 = testEnv.authenticatedContext('techniker-2');
  await assertFails(getDoc(doc(tech2.firestore(), 'serviceauftraege', 'sa-1')));
});

await pruefe('R23: ein Techniker kann den Status des eigenen Auftrags auf "in_bearbeitung" setzen (nur status/technikerNotizen/aktualisiertAm geändert)', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertSucceeds(updateDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-1'), {
    status: 'in_bearbeitung', technikerNotizen: 'Vor Ort, Anlage läuft.', aktualisiertAm: '2026-10-24',
  }));
});

await pruefe('R24: ein Techniker kann einen Serviceauftrag NICHT auf einen willkürlichen/unzulässigen Status setzen (z.B. zurück auf "offen")', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertFails(updateDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-1'), { status: 'offen' }));
  await assertFails(updateDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-1'), { status: 'abgebrochen' }));
});

await pruefe('R25: ein Techniker kann Kundenstammdaten oder die Technikerzuweisung eines eigenen Auftrags NICHT ändern', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertFails(updateDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-1'), {
    status: 'in_bearbeitung', kundenname: 'Manipuliert',
  }));
  await assertFails(updateDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-1'), {
    status: 'in_bearbeitung', technikerIds: ['ma-tech-1', 'ma-tech-2'],
  }));
});

await pruefe('R26: ein Techniker kann KEINEN neuen Serviceauftrag anlegen (kein Hauptauftrag) und keinen löschen', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertFails(setDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-neu'), {
    externeAuftragsnummer: 'SE-002', technikerIds: ['ma-tech-1'], status: 'offen',
  }));
  await assertFails(deleteDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-1')));
});

await pruefe('R27: admin/büro haben vollen Zugriff auf serviceauftraege (lesen, anlegen, beliebig ändern, löschen)', async () => {
  // Bewusst NICHT "sa-1" umschreiben - das ist die gemeinsame Fixture für
  // R21/R22/R28-R31 (dort muss techniker-1 weiterhin zugewiesen bleiben);
  // ein eigenes Dokument für den "beliebig ändern"-Nachweis statt die
  // anderen Tests durch eine dauerhafte Mutation zu verfälschen.
  const buero = testEnv.authenticatedContext('buero-1');
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'serviceauftraege', 'sa-buero-test'), {
      externeAuftragsnummer: 'SE-004', technikerIds: ['ma-tech-1'], status: 'zugewiesen',
    });
  });
  await assertSucceeds(getDoc(doc(buero.firestore(), 'serviceauftraege', 'sa-buero-test')));
  await assertSucceeds(updateDoc(doc(buero.firestore(), 'serviceauftraege', 'sa-buero-test'), { technikerIds: ['ma-tech-2'] }));
  await assertSucceeds(setDoc(doc(buero.firestore(), 'serviceauftraege', 'sa-2'), {
    externeAuftragsnummer: 'SE-003', technikerIds: [], status: 'offen',
  }));
  await assertSucceeds(deleteDoc(doc(buero.firestore(), 'serviceauftraege', 'sa-2')));
});

await pruefe('R28: ein Techniker hat KEINEN pauschalen Zugriff auf gemeinsame Collections (anders als "mitarbeiter" - bewusst nicht Teil von isAnyRole())', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertFails(getDoc(doc(tech1.firestore(), 'aufgaben', 'aufgabe-1')));
  await assertFails(getDoc(doc(tech1.firestore(), 'kunden', 'kunde-1')));
});

await pruefe('R29: ein Techniker darf einstellungen/mitarbeiterOeffentlich trotzdem lesen (Basis-UI), aber nicht schreiben', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'einstellungen', 'global'), { firma: 'Test' });
  });
  await assertSucceeds(getDoc(doc(tech1.firestore(), 'einstellungen', 'global')));
  await assertFails(setDoc(doc(tech1.firestore(), 'einstellungen', 'global'), { firma: 'manipuliert' }));
});

// =============================================================================
// Phase 4 (mobile Technikeroberfläche): erweiterte Felddokumentation auf
// serviceauftraege (checklistenPunkte/maengel/zusatzarbeitVorschlag/
// berichtsentwurf) - weiterhin niemals Kundenstammdaten/Zuweisung.
// =============================================================================

await pruefe('R30: ein Techniker kann Checkliste, Mängel, Zusatzarbeit-Vorschlag und Berichtsentwurf des eigenen Auftrags zusammen mit dem Status speichern', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertSucceeds(updateDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-1'), {
    status: 'in_bearbeitung',
    checklistenPunkte: [{ titel: 'Sichtprüfung durchgeführt', erledigt: true, notiz: '' }],
    maengel: 'Dichtung an der Außeneinheit porös.',
    zusatzarbeitVorschlag: 'Austausch der Dichtung empfohlen, ca. 1 Std. Zusatzaufwand.',
    berichtsentwurf: 'Jahreswartung durchgeführt, Anlage funktionstüchtig.',
  }));
});

await pruefe('R31: ein Techniker kann über diese erweiterten Felder TROTZDEM nicht die Technikerzuweisung oder Kundendaten ändern', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertFails(updateDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-1'), {
    status: 'in_bearbeitung', checklistenPunkte: [], technikerIds: ['ma-tech-1', 'ma-tech-2'],
  }));
  await assertFails(updateDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-1'), {
    status: 'in_bearbeitung', maengel: 'x', kundenname: 'Manipuliert',
  }));
});

await pruefe('R31b: ein Techniker kann die Materialliste des eigenen Auftrags abhaken (zusammen mit dem Status)', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertSucceeds(updateDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-1'), {
    status: 'in_bearbeitung',
    materialliste: [{ titel: 'Kältemittel R32', erledigt: true }],
  }));
});

await pruefe('R31c: Materialliste alleine (ohne die übrigen erlaubten Felder) ist für den eigenen Auftrag ebenfalls erlaubt', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertSucceeds(updateDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-1'), {
    materialliste: [{ titel: 'Ersatzfilter', erledigt: true }],
  }));
});

// =============================================================================
// Service-/Techniker-/Personalverwaltung Phase 2 (JARVIS SmartDispatch):
// jarvisTechnikerVorschlaege wie alle übrigen jarvis*-Collections admin-only
// lesbar, niemals clientseitig beschreibbar.
// =============================================================================

await pruefe('R32: jarvisTechnikerVorschlaege ist NUR für admin lesbar, nicht für büro/mitarbeiter/techniker', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'jarvisTechnikerVorschlaege', 'sa-1'), { auftragId: 'sa-1', status: 'vorschlag_erstellt' });
  });
  await assertSucceeds(getDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'jarvisTechnikerVorschlaege', 'sa-1')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'jarvisTechnikerVorschlaege', 'sa-1')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('techniker-1').firestore(), 'jarvisTechnikerVorschlaege', 'sa-1')));
});

await pruefe('R33: jarvisTechnikerVorschlaege ist NIEMALS clientseitig beschreibbar, auch nicht für admin', async () => {
  const admin = testEnv.authenticatedContext('admin-1');
  await assertFails(updateDoc(doc(admin.firestore(), 'jarvisTechnikerVorschlaege', 'sa-1'), { freigabeStatus: 'freigegeben' }));
});

// =============================================================================
// Service-/Techniker-/Personalverwaltung Phase 9 (Reisekosten und
// Verpflegungspauschalen): reisekostensaetze (admin-only Schreibzugriff,
// breit lesbar) + reisekostenabrechnungen (eigene Entwürfe, nie Selbst-
// genehmigung).
// =============================================================================

await pruefe('R34: reisekostensaetze ist für alle internen Rollen inkl. Techniker lesbar, aber nur admin darf schreiben', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'reisekostensaetze', 'satz-2020'), { gueltigAb: '2020-01-01', gueltigBis: '', verpflegungGanztag: 28 });
  });
  await assertSucceeds(getDoc(doc(testEnv.authenticatedContext('mitarbeiter-1').firestore(), 'reisekostensaetze', 'satz-2020')));
  await assertSucceeds(getDoc(doc(testEnv.authenticatedContext('techniker-1').firestore(), 'reisekostensaetze', 'satz-2020')));
  await assertFails(updateDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'reisekostensaetze', 'satz-2020'), { verpflegungGanztag: 99 }));
  await assertSucceeds(updateDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'reisekostensaetze', 'satz-2020'), { verpflegungGanztag: 29 }));
});

await pruefe('R35: ein Techniker kann eine EIGENE Reisekostenabrechnung als Entwurf anlegen und bearbeiten', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertSucceeds(setDoc(doc(tech1.firestore(), 'reisekostenabrechnungen', 'rk-1'), {
    mitarbeiterId: 'ma-tech-1', status: 'entwurf', von: '2026-03-10T08:00', bis: '2026-03-10T18:00', anlass: 'Kundentermin',
  }));
  await assertSucceeds(updateDoc(doc(tech1.firestore(), 'reisekostenabrechnungen', 'rk-1'), { anlass: 'Kundentermin (korrigiert)' }));
  await assertSucceeds(updateDoc(doc(tech1.firestore(), 'reisekostenabrechnungen', 'rk-1'), { status: 'eingereicht' }));
});

await pruefe('R36: ein Techniker kann KEINE fremde Reisekostenabrechnung anlegen/lesen/bearbeiten', async () => {
  const tech2 = testEnv.authenticatedContext('techniker-2');
  await assertFails(getDoc(doc(tech2.firestore(), 'reisekostenabrechnungen', 'rk-1')));
  await assertFails(setDoc(doc(tech2.firestore(), 'reisekostenabrechnungen', 'rk-fremd'), { mitarbeiterId: 'ma-tech-1', status: 'entwurf' }));
  await assertFails(updateDoc(doc(tech2.firestore(), 'reisekostenabrechnungen', 'rk-1'), { anlass: 'Manipuliert' }));
});

await pruefe('R37: ein Techniker kann die EIGENE Reisekostenabrechnung NICHT selbst genehmigen/ablehnen/prüfen', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertFails(updateDoc(doc(tech1.firestore(), 'reisekostenabrechnungen', 'rk-1'), { status: 'genehmigt' }));
  await assertFails(updateDoc(doc(tech1.firestore(), 'reisekostenabrechnungen', 'rk-1'), { status: 'abgelehnt' }));
});

await pruefe('R38: admin/büro können jede Reisekostenabrechnung lesen und genehmigen/ablehnen', async () => {
  const buero = testEnv.authenticatedContext('buero-1');
  await assertSucceeds(getDoc(doc(buero.firestore(), 'reisekostenabrechnungen', 'rk-1')));
  await assertSucceeds(updateDoc(doc(buero.firestore(), 'reisekostenabrechnungen', 'rk-1'), { status: 'genehmigt', geprueftVonUid: 'buero-1' }));
});

await pruefe('R39: ein Mitarbeiter kann nach erfolgter Genehmigung seine eigene Abrechnung NICHT mehr nachträglich ändern', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await assertFails(updateDoc(doc(tech1.firestore(), 'reisekostenabrechnungen', 'rk-1'), { anlass: 'nachträglich verändert' }));
});

// =============================================================================
// Service-/Techniker-/Personalverwaltung Phase 8 (Performance- und
// Bonus-Simulation): bonusreferenzwerte - admin/büro lesbar (die Ansicht ist
// ohnehin admin/büro-only), nur admin darf schreiben, mitarbeiter/techniker
// haben KEINEN Zugriff (keine Geschäftsentscheidung für Nicht-Büro-Rollen).
// =============================================================================

await pruefe('R40: bonusreferenzwerte ist nur für admin/büro lesbar, mitarbeiter/techniker haben keinen Zugriff', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'bonusreferenzwerte', 'r-1'), {
      kennzahl: 'abgeschlosseneAuftraege', schwellenwert: 10, bonusBetrag: 100, gueltigAb: '2026-01-01', gueltigBis: '',
    });
  });
  await assertSucceeds(getDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'bonusreferenzwerte', 'r-1')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('mitarbeiter-1').firestore(), 'bonusreferenzwerte', 'r-1')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('techniker-1').firestore(), 'bonusreferenzwerte', 'r-1')));
});

await pruefe('R41: nur admin darf einen Bonus-Referenzwert anlegen/ändern, büro NICHT (globale Planungsregel)', async () => {
  await assertFails(setDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'bonusreferenzwerte', 'r-2'), {
    kennzahl: 'istStunden', schwellenwert: 150, bonusBetrag: 50, gueltigAb: '2026-01-01', gueltigBis: '',
  }));
  await assertSucceeds(setDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'bonusreferenzwerte', 'r-2'), {
    kennzahl: 'istStunden', schwellenwert: 150, bonusBetrag: 50, gueltigAb: '2026-01-01', gueltigBis: '',
  }));
});

// =============================================================================
// Service-/Techniker-/Personalverwaltung Phase 10-13 (Mitarbeiter-Benefits,
// Steuerregeln, Gesamtkosten): mitarbeiterBenefits ist admin/büro-Vollzugriff
// wie "mitarbeiter" selbst, benefitSteuerregeln admin-only Schreibzugriff.
// =============================================================================

await pruefe('R42: mitarbeiterBenefits ist admin/büro-Vollzugriff, aber NICHT für mitarbeiter/techniker lesbar (genauso schützenswert wie mitarbeiter selbst)', async () => {
  await assertSucceeds(setDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'mitarbeiterBenefits', 'b-1'), {
    mitarbeiterId: 'ma-tech-1', benefitTyp: 'jobrad', arbeitgeberKostenMonatlich: 30, beginnDatum: '2026-01-01', endeDatum: '',
    geaendertVon: 'buero-1', erstelltVon: 'buero-1',
  }));
  await assertSucceeds(getDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'mitarbeiterBenefits', 'b-1')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('mitarbeiter-1').firestore(), 'mitarbeiterBenefits', 'b-1')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('techniker-1').firestore(), 'mitarbeiterBenefits', 'b-1')));
});

await pruefe('R43: benefitSteuerregeln ist admin/büro lesbar, aber nur admin darf schreiben, mitarbeiter/techniker haben keinen Zugriff', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'benefitSteuerregeln', 's-1'), {
      benefitTyp: 'sachbezug', regelBeschreibung: 'Sachbezugsfreigrenze 50 EUR/Monat', gueltigAb: '2022-01-01', gueltigBis: '', quelle: '§8 Abs. 2 Satz 11 EStG',
    });
  });
  await assertSucceeds(getDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'benefitSteuerregeln', 's-1')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('mitarbeiter-1').firestore(), 'benefitSteuerregeln', 's-1')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('techniker-1').firestore(), 'benefitSteuerregeln', 's-1')));
  await assertFails(updateDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'benefitSteuerregeln', 's-1'), { regelBeschreibung: 'manipuliert' }));
  await assertSucceeds(updateDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'benefitSteuerregeln', 's-1'), { regelBeschreibung: 'Sachbezugsfreigrenze 50 EUR/Monat (korrigiert)' }));
});

// =============================================================================
// Phase 15 (Sicherheits-Härtungspass) - zwei bei der Prüfung gefundene Lücken:
// serviceauftraege erlaubte bisher jeden ZIELstatus-Wechsel unabhängig vom
// AUSGANGSstatus (ein Techniker konnte einen bereits "abgebrochen"en Auftrag
// auf "abgeschlossen" setzen und damit eine Büro-Entscheidung umgehen);
// reisekostenabrechnungen erlaubte inhaltliche Änderungen auch noch NACH dem
// Einreichen, solange der Status in ['entwurf','eingereicht'] blieb.
// =============================================================================

await pruefe('R44: ein Techniker kann einen bereits ABGEBROCHENEN Serviceauftrag NICHT per Status-Update "abschließen" (Büro-Entscheidung darf nicht umgangen werden)', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'serviceauftraege', 'sa-abgebrochen'), {
      externeAuftragsnummer: 'SE-005', technikerIds: ['ma-tech-1'], status: 'abgebrochen',
    });
  });
  await assertFails(updateDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-abgebrochen'), { status: 'abgeschlossen' }));
  await assertFails(updateDoc(doc(tech1.firestore(), 'serviceauftraege', 'sa-abgebrochen'), { status: 'in_bearbeitung' }));
});

await pruefe('R45: ein Mitarbeiter kann eine bereits EINGEREICHTE Reisekostenabrechnung nicht mehr inhaltlich ändern (nur noch den Status selbst, z.B. zurückziehen)', async () => {
  const tech1 = testEnv.authenticatedContext('techniker-1');
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'reisekostenabrechnungen', 'rk-eingereicht'), {
      mitarbeiterId: 'ma-tech-1', status: 'eingereicht', von: '2026-03-10T08:00', bis: '2026-03-10T18:00', anlass: 'Kundentermin', kilometer: 10,
    });
  });
  await assertFails(updateDoc(doc(tech1.firestore(), 'reisekostenabrechnungen', 'rk-eingereicht'), { kilometer: 500 }));
  await assertFails(updateDoc(doc(tech1.firestore(), 'reisekostenabrechnungen', 'rk-eingereicht'), { anlass: 'nachträglich erhöht' }));
  // Zurückziehen auf "entwurf" bleibt erlaubt (nur der Status ändert sich) -
  // und erst DANACH darf wieder inhaltlich bearbeitet werden.
  await assertSucceeds(updateDoc(doc(tech1.firestore(), 'reisekostenabrechnungen', 'rk-eingereicht'), { status: 'entwurf' }));
  await assertSucceeds(updateDoc(doc(tech1.firestore(), 'reisekostenabrechnungen', 'rk-eingereicht'), { kilometer: 500 }));
});

// =============================================================================
// KI-Wartungsdisposition MVP Phase 1 (Screenshot-Import Partner-
// Wartungsaufträge): jarvisPartnerImportEntwuerfe ist admin-only lesbar und
// NIEMALS clientseitig beschreibbar, wie alle anderen jarvis*-Collections.
// =============================================================================

await pruefe('R46: jarvisPartnerImportEntwuerfe ist NUR für admin lesbar, nicht für büro/mitarbeiter/techniker', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'jarvisPartnerImportEntwuerfe', 'batch-1'), { partnerId: 'wr-gruppe', zeilen: [] });
  });
  await assertSucceeds(getDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'jarvisPartnerImportEntwuerfe', 'batch-1')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'jarvisPartnerImportEntwuerfe', 'batch-1')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('mitarbeiter-1').firestore(), 'jarvisPartnerImportEntwuerfe', 'batch-1')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('techniker-1').firestore(), 'jarvisPartnerImportEntwuerfe', 'batch-1')));
});

await pruefe('R47: jarvisPartnerImportEntwuerfe ist NIEMALS clientseitig beschreibbar, auch nicht für admin', async () => {
  await assertFails(updateDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'jarvisPartnerImportEntwuerfe', 'batch-1'), { partnerId: 'manipuliert' }));
});

// =============================================================================
// P0-Sicherheitskorrektur 28.10.2026 (Master-Audit Bericht 03, Risiko #2):
// eine versendete (GoBD-gesperrte) Rechnung darf sich serverseitig nicht
// mehr inhaltlich ändern oder hart löschen lassen - vorher schützte nur
// eine Oberflächen-Variable (rechnungen.js "locked"), ein direkter
// Firestore-Zugriff mit admin/büro-Rolle konnte das umgehen.
// =============================================================================

const RECHNUNG_ENTWURF = {
  nummer: 'R-2026-0001', datum: '2026-01-10', kundeId: 'kunde-1', projektId: '', positionen: [{ menge: 1, einzelpreis: 100 }],
  netto: 100, steuer: 19, brutto: 119, steuerart: 'regel', betreff: 'Test', versendet: false,
};
const RECHNUNG_VERSENDET = { ...RECHNUNG_ENTWURF, nummer: 'R-2026-0002', versendet: true };

await testEnv.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), 'rechnungen', 'r-entwurf'), RECHNUNG_ENTWURF);
  await setDoc(doc(ctx.firestore(), 'rechnungen', 'r-versendet'), RECHNUNG_VERSENDET);
});

await pruefe('R48: büro kann eine neue Rechnung anlegen, mitarbeiter nicht', async () => {
  await assertSucceeds(setDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'rechnungen', 'r-neu'), { ...RECHNUNG_ENTWURF, geaendertVon: 'buero-1', erstelltVon: 'buero-1' }));
  await assertFails(setDoc(doc(testEnv.authenticatedContext('mitarbeiter-1').firestore(), 'rechnungen', 'r-neu-2'), { ...RECHNUNG_ENTWURF, geaendertVon: 'mitarbeiter-1', erstelltVon: 'mitarbeiter-1' }));
});

await pruefe('R48b: eine neue Rechnung ohne korrektes geaendertVon/erstelltVon (fremde oder fehlende uid) wird abgelehnt, auch für büro', async () => {
  await assertFails(setDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'rechnungen', 'r-neu-3'), RECHNUNG_ENTWURF));
  await assertFails(setDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'rechnungen', 'r-neu-4'), { ...RECHNUNG_ENTWURF, geaendertVon: 'buero-1', erstelltVon: 'admin-1' }));
});

await pruefe('R49: ein NICHT versendeter Rechnungsentwurf lässt sich inhaltlich frei bearbeiten (admin/büro)', async () => {
  await assertSucceeds(updateDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'rechnungen', 'r-entwurf'), { netto: 200, steuer: 38, brutto: 238, geaendertVon: 'buero-1', erstelltVon: 'buero-1' }));
});

await pruefe('R50: eine VERSENDETE Rechnung darf ihren Inhalt (Betrag) NICHT mehr ändern, auch nicht für admin', async () => {
  await assertFails(updateDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'rechnungen', 'r-versendet'), { netto: 999, steuer: 190, brutto: 1189 }));
  await assertFails(updateDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'rechnungen', 'r-versendet'), { positionen: [{ menge: 99, einzelpreis: 1 }] }));
  await assertFails(updateDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'rechnungen', 'r-versendet'), { kundeId: 'kunde-2' }));
});

await pruefe('R51: eine VERSENDETE Rechnung darf weiterhin Status/Zahlungs-/Verknüpfungsfelder ändern (Storno, Zahlungseingang) - erstelltVon bleibt dabei dauerhaft erhalten (Maßnahme 6), nur geaendertVon zeigt den jeweils Handelnden', async () => {
  await assertSucceeds(updateDoc(doc(testEnv.authenticatedContext('buero-1').firestore(), 'rechnungen', 'r-versendet'), { status: 'bezahlt', bezahltAm: '2026-02-01', skontoGenutzt: false, zahlungsart: 'ueberweisung', geaendertVon: 'buero-1', erstelltVon: 'buero-1' }));
  // Die ursprüngliche erstelltVon-Zuordnung (buero-1, aus dem Aufruf direkt
  // darüber) muss auch bei einem ZWEITEN Update durch eine ANDERE Person
  // (admin-1) exakt erhalten bleiben - das ist der eigentliche Zweck von
  // Maßnahme 6 (wer hat diese Rechnung ursprünglich ausgestellt, bleibt auch
  // nach einem späteren Storno durch jemand anderen nachvollziehbar).
  await assertSucceeds(updateDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'rechnungen', 'r-versendet'), { status: 'storniert', storniertDurchNummer: 'R-2026-0099', verrechneteGutschriften: [], gutschriftVerrechnetAm: '', geaendertVon: 'admin-1', erstelltVon: 'buero-1' }));
  let nachStorno;
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    nachStorno = await getDoc(doc(ctx.firestore(), 'rechnungen', 'r-versendet'));
  });
  if (nachStorno.data().erstelltVon !== 'buero-1') throw new Error(`erstelltVon muss weiterhin "buero-1" sein, war "${nachStorno.data().erstelltVon}"`);
  if (nachStorno.data().geaendertVon !== 'admin-1') throw new Error(`geaendertVon muss jetzt "admin-1" sein, war "${nachStorno.data().geaendertVon}"`);
});

await pruefe('R51b: beim Storno darf erstelltVon NICHT auf eine andere Person als die ursprüngliche umgeschrieben werden', async () => {
  await assertFails(updateDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'rechnungen', 'r-versendet'), { status: 'bezahlt', geaendertVon: 'admin-1', erstelltVon: 'admin-1' }));
});

await pruefe('R52: eine VERSENDETE Rechnung lässt sich nie hart löschen, auch nicht als admin oder im Papierkorb', async () => {
  await assertFails(deleteDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'rechnungen', 'r-versendet')));
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'rechnungen', 'r-versendet'), { ...RECHNUNG_VERSENDET, _geloescht: true, _geloeschtAm: '2000-01-01T00:00:00.000Z' });
  });
  await assertFails(deleteDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'rechnungen', 'r-versendet')));
});

await pruefe('R53: ein NICHT versendeter, bereits im Papierkorb liegender Rechnungsentwurf lässt sich endgültig löschen', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'rechnungen', 'r-entwurf-geloescht'), { ...RECHNUNG_ENTWURF, _geloescht: true, _geloeschtAm: '2000-01-01T00:00:00.000Z' });
  });
  await assertSucceeds(deleteDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'rechnungen', 'r-entwurf-geloescht')));
});

await pruefe('R54: ein NICHT versendeter Entwurf, der NOCH NICHT im Papierkorb liegt, lässt sich nicht direkt hart löschen (muss erst weich gelöscht werden)', async () => {
  await assertFails(deleteDoc(doc(testEnv.authenticatedContext('admin-1').firestore(), 'rechnungen', 'r-entwurf')));
});

await pruefe('R55: ein Kunde sieht nur seine eigenen Rechnungen, mitarbeiter/techniker sehen gar keine', async () => {
  await assertSucceeds(getDoc(doc(testEnv.authenticatedContext('kunde-1').firestore(), 'rechnungen', 'r-entwurf')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('kunde-2').firestore(), 'rechnungen', 'r-entwurf')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('mitarbeiter-1').firestore(), 'rechnungen', 'r-entwurf')));
  await assertFails(getDoc(doc(testEnv.authenticatedContext('techniker-1').firestore(), 'rechnungen', 'r-entwurf')));
});

// --- Berger KI Software (bergerKi/{uid}) ---
const bergerDb = (uid) => testEnv.authenticatedContext(uid).firestore();

await pruefe('R56: Admin und Büro lesen/schreiben ihre eigenen Berger-KI-Daten', async () => {
  for (const uid of ['admin-1', 'buero-1']) {
    await assertSucceeds(setDoc(doc(bergerDb(uid), 'bergerKi', uid), { name: 'Betrieb' }));
    await assertSucceeds(getDoc(doc(bergerDb(uid), 'bergerKi', uid)));
    await assertSucceeds(setDoc(doc(bergerDb(uid), 'bergerKi', uid, 'projekte', 'p1'), { id: 'p1', titel: 'Bad' }));
    await assertSucceeds(getDoc(doc(bergerDb(uid), 'bergerKi', uid, 'projekte', 'p1')));
    await assertSucceeds(deleteDoc(doc(bergerDb(uid), 'bergerKi', uid, 'projekte', 'p1')));
  }
});

await pruefe('R57: fremde Berger-KI-Daten sind gesperrt, auch für einen anderen Admin', async () => {
  await assertFails(getDoc(doc(bergerDb('admin-2'), 'bergerKi', 'admin-1')));
  await assertFails(setDoc(doc(bergerDb('admin-2'), 'bergerKi', 'admin-1', 'projekte', 'x'), { id: 'x' }));
  await assertFails(getDoc(doc(bergerDb('buero-1'), 'bergerKi', 'admin-1')));
});

await pruefe('R58: Mitarbeiter, Kunden und Konten ohne Rolle dürfen Berger KI nicht nutzen', async () => {
  for (const uid of ['mitarbeiter-1', 'kunde-1', 'ohne-rolle']) {
    await assertFails(setDoc(doc(bergerDb(uid), 'bergerKi', uid), { name: 'x' }));
    await assertFails(getDoc(doc(bergerDb(uid), 'bergerKi', uid)));
    await assertFails(setDoc(doc(bergerDb(uid), 'bergerKi', uid, 'projekte', 'p1'), { id: 'p1' }));
  }
  await assertFails(getDoc(doc(testEnv.unauthenticatedContext().firestore(), 'bergerKi', 'admin-1')));
});

await pruefe('R59: nur erlaubte Unter-Sammlungen, Dokument-ID muss zum Feld id passen', async () => {
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKi', 'admin-1', 'rechnungen', 'r1'), { id: 'r1' }));
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKi', 'admin-1', 'kunden', 'k1'), { id: 'anders' }));
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKi', 'admin-1', 'kunden', 'k1'), { id: 'k1' }));
});

await pruefe('R60: Berger KI Akte (Fotos/Dokumente/Notizen): Eigentümer darf, fremder Admin nicht', async () => {
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKi', 'admin-1', 'akte', 'a1'), { id: 'a1', art: 'notiz', text: 'x' }));
  await assertSucceeds(getDoc(doc(bergerDb('admin-1'), 'bergerKi', 'admin-1', 'akte', 'a1')));
  await assertFails(getDoc(doc(bergerDb('admin-2'), 'bergerKi', 'admin-1', 'akte', 'a1')));
  await assertSucceeds(deleteDoc(doc(bergerDb('admin-1'), 'bergerKi', 'admin-1', 'akte', 'a1')));
});

await pruefe('R61: Berger KI Vorlagen: Eigentümer darf, fremder Admin nicht', async () => {
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKi', 'admin-1', 'vorlagen', 'v1'), { id: 'v1', name: 'Bad', positionen: [] }));
  await assertSucceeds(getDoc(doc(bergerDb('admin-1'), 'bergerKi', 'admin-1', 'vorlagen', 'v1')));
  await assertFails(getDoc(doc(bergerDb('admin-2'), 'bergerKi', 'admin-1', 'vorlagen', 'v1')));
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKi', 'admin-1', 'vorlagen', 'v2'), { id: 'falsch', name: 'x' }));
});

await pruefe('R62: Angebot per Link: nur Admin/Büro legt an, mit langem Schlüssel und max. 91 Tagen', async () => {
  const tok = 'A'.repeat(32);
  const inhalt = (uid, tage = 30) => ({ token: tok, uid, status: 'offen', projektId: 'p1', ablaufAm: Timestamp.fromMillis(Date.now() + tage * 86400000) });
  await assertFails(setDoc(doc(bergerDb('admin-2'), 'bergerKiLinks', tok), inhalt('admin-1')));
  await assertFails(setDoc(doc(testEnv.unauthenticatedContext().firestore(), 'bergerKiLinks', tok), inhalt('admin-1')));
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiLinks', 'kurz'), { ...inhalt('admin-1'), token: 'kurz' }));
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiLinks', tok), inhalt('admin-1', 120)));
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiLinks', tok), { ...inhalt('admin-1'), status: 'angenommen' }));
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKiLinks', tok), inhalt('admin-1')));
});

await pruefe('R63: Angebot per Link: Kunde liest ohne Login, Auflisten verboten', async () => {
  const tok = 'A'.repeat(32);
  const kunde = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(kunde, 'bergerKiLinks', tok)));
  await assertFails(getDocs(collection(kunde, 'bergerKiLinks')));
  await assertFails(getDocs(collection(bergerDb('admin-1'), 'bergerKiLinks')));
  await assertFails(getDoc(doc(kunde, 'bergerKiLinks', 'B'.repeat(32))));
});

await pruefe('R64: Angebot per Link: Kunde antwortet genau einmal und nur mit Status/Antwort', async () => {
  const tok = 'A'.repeat(32);
  const kunde = testEnv.unauthenticatedContext().firestore();
  const ref = doc(kunde, 'bergerKiLinks', tok);
  const bild = 'data:image/png;base64,iVBORw0KGgo=';
  await assertFails(updateDoc(ref, { status: 'angenommen', antwort: { name: 'Erika', bild }, antwortAm: serverTimestamp(), uid: 'boese' }));
  await assertFails(updateDoc(ref, { status: 'angenommen', antwort: { name: '', bild }, antwortAm: serverTimestamp() }));
  await assertFails(updateDoc(ref, { status: 'angenommen', antwort: { name: 'Erika', bild: 'javascript:alert(1)' }, antwortAm: serverTimestamp() }));
  await assertFails(updateDoc(ref, { status: 'angenommen', antwort: { name: 'Erika', bild, extra: 1 }, antwortAm: serverTimestamp() }));
  await assertFails(updateDoc(ref, { status: 'offen', antwort: { name: 'Erika' }, antwortAm: serverTimestamp() }));
  await assertSucceeds(updateDoc(ref, { status: 'angenommen', antwort: { name: 'Erika Muster', ort: 'Essen', bild, zeitpunkt: '2026-12-15T09:00:00.000Z', datum: '2026-12-15' }, antwortAm: serverTimestamp() }));
  await assertFails(updateDoc(ref, { status: 'abgelehnt', antwort: { grund: 'doch nicht' }, antwortAm: serverTimestamp() }));
});

await pruefe('R65: Angebot per Link: abgelaufen = für Kunden unsichtbar, Admin/Büro liest und löscht', async () => {
  const tok = 'C'.repeat(32);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'bergerKiLinks', tok), { token: tok, uid: 'admin-1', status: 'offen', ablaufAm: Timestamp.fromMillis(Date.now() - 1000) });
  });
  const kunde = testEnv.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(kunde, 'bergerKiLinks', tok)));
  await assertFails(updateDoc(doc(kunde, 'bergerKiLinks', tok), { status: 'abgelehnt', antwort: {}, antwortAm: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(bergerDb('admin-1'), 'bergerKiLinks', tok)));
  // gemeinsamer Bestand: jedes Admin-/Büro-Konto darf Links verwalten, Mitarbeiter nicht
  await assertSucceeds(getDoc(doc(bergerDb('buero-1'), 'bergerKiLinks', tok)));
  await assertFails(deleteDoc(doc(bergerDb('mitarbeiter-1'), 'bergerKiLinks', tok)));
  await assertFails(deleteDoc(doc(kunde, 'bergerKiLinks', tok)));
  await assertSucceeds(deleteDoc(doc(bergerDb('admin-1'), 'bergerKiLinks', tok)));
});

await pruefe('R66: Angebot per Link: Ablehnen mit Grund geht ohne Unterschrift', async () => {
  const tok = 'D'.repeat(32);
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKiLinks', tok), { token: tok, uid: 'admin-1', status: 'offen', ablaufAm: Timestamp.fromMillis(Date.now() + 86400000) }));
  const ref = doc(testEnv.unauthenticatedContext().firestore(), 'bergerKiLinks', tok);
  await assertFails(updateDoc(ref, { status: 'abgelehnt', antwort: { grund: 'x'.repeat(1001) }, antwortAm: serverTimestamp() }));
  await assertSucceeds(updateDoc(ref, { status: 'abgelehnt', antwort: { grund: 'Zu teuer' }, antwortAm: serverTimestamp() }));
});

await pruefe('R67: Gemeinsamer Berger-KI-Bestand: alle Admin- und Büro-Konten lesen und schreiben dieselben Daten', async () => {
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam'), { firmenname: 'Betrieb', rechnungZaehler: 1 }));
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'projekte', 'p1'), { id: 'p1', titel: 'Bad' }));
  for (const uid of ['admin-2', 'buero-1']) {
    await assertSucceeds(getDoc(doc(bergerDb(uid), 'bergerKi', 'gemeinsam')));
    await assertSucceeds(getDocs(collection(bergerDb(uid), 'bergerKi', 'gemeinsam', 'projekte')));
    await assertSucceeds(setDoc(doc(bergerDb(uid), 'bergerKi', 'gemeinsam', 'projekte', 'p1'), { id: 'p1', titel: `Bad (${uid})` }));
  }
  for (const s of ['vertraege', 'freigaben', 'mitarbeiter', 'termine', 'zeiten', 'lieferanten', 'katalog']) await assertSucceeds(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', s, 'x1'), { id: 'x1' }));
  await assertFails(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'rechnungen', 'r1'), { id: 'r1' }));
});

await pruefe('R68: Gemeinsamer Berger-KI-Bestand: Mitarbeiter, Kunden und Gäste bleiben draußen', async () => {
  for (const uid of ['mitarbeiter-1', 'kunde-1', 'techniker-1', 'ohne-rolle']) {
    await assertFails(getDoc(doc(bergerDb(uid), 'bergerKi', 'gemeinsam')));
    await assertFails(getDoc(doc(bergerDb(uid), 'bergerKi', 'gemeinsam', 'projekte', 'p1')));
    await assertFails(setDoc(doc(bergerDb(uid), 'bergerKi', 'gemeinsam', 'projekte', 'p2'), { id: 'p2' }));
    for (const samm of ['mitarbeiter', 'termine', 'zeiten', 'lieferanten', 'katalog']) {
      await assertFails(getDocs(collection(bergerDb(uid), 'bergerKi', 'gemeinsam', samm)));
      await assertFails(setDoc(doc(bergerDb(uid), 'bergerKi', 'gemeinsam', samm, 'x2'), { id: 'x2' }));
    }
  }
  await assertFails(getDoc(doc(testEnv.unauthenticatedContext().firestore(), 'bergerKi', 'gemeinsam')));
});

await pruefe('R69: Neben dem gemeinsamen bleibt jeder eigene Bestand privat (nur zur Übernahme)', async () => {
  await assertSucceeds(getDoc(doc(bergerDb('admin-1'), 'bergerKi', 'admin-1')));
  await assertFails(getDoc(doc(bergerDb('buero-1'), 'bergerKi', 'admin-1')));
  await assertFails(getDocs(collection(bergerDb('buero-1'), 'bergerKi', 'admin-1', 'projekte')));
});

await pruefe('R70: Rechnungsnummer im gemeinsamen Bestand per Transaktion: zwei Konten gleichzeitig, keine doppelte Nummer', async () => {
  const ziehe = (uid) => { const db = bergerDb(uid); return runTransaction(db, async (tx) => {
    const ref = doc(db, 'bergerKi', 'gemeinsam');
    const n = ((await tx.get(ref)).data().rechnungZaehler || 0) + 1;
    tx.set(ref, { rechnungZaehler: n }, { merge: true });
    return n;
  }); };
  await testEnv.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'bergerKi', 'gemeinsam'), { rechnungZaehler: 0 }); });
  const nummern = await Promise.all(['admin-1', 'buero-1', 'admin-2', 'buero-1', 'admin-1'].map(ziehe));
  if (new Set(nummern).size !== nummern.length) throw new Error(`doppelte Nummern: ${nummern}`);
  if (Math.max(...nummern) !== 5) throw new Error(`Lücke: ${nummern}`);
});

// Mitarbeiter-Zugang: Baustellenblätter und Meldungen
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'bergerKi', 'gemeinsam', 'baustellen', 'p1'), { id: 'p1', projektId: 'p1', titel: 'Bad', mitarbeiterIds: ['ma-2', 'ma-tech-1'] });
  await setDoc(doc(db, 'bergerKi', 'gemeinsam', 'baustellen', 'p9'), { id: 'p9', projektId: 'p9', titel: 'Geheim', mitarbeiterIds: ['ma-3'] });
  await setDoc(doc(db, 'bergerKi', 'gemeinsam', 'meldungen', 'm-fremd'), { id: 'm-fremd', projektId: 'p9', mitarbeiterId: 'ma-3', uid: 'mitarbeiter-3', art: 'notiz', daten: { text: 'x' }, name: '', am: '2026-12-14' });
});
const meld = (id, extra = {}) => ({ id, projektId: 'p1', mitarbeiterId: 'ma-2', uid: 'mitarbeiter-2', name: 'Max', art: 'tagebuch', daten: { datum: '2026-12-14', arbeiten: 'Kabel gezogen' }, am: '2026-12-14T10:00:00.000Z', ...extra });

await pruefe('R71: Mitarbeiter lesen nur ihre zugeteilten Baustellenblätter', async () => {
  const db = bergerDb('mitarbeiter-2');
  await assertSucceeds(getDoc(doc(db, 'bergerKi', 'gemeinsam', 'baustellen', 'p1')));
  await assertFails(getDoc(doc(db, 'bergerKi', 'gemeinsam', 'baustellen', 'p9')));
  const { query, where } = await import('firebase/firestore');
  await assertSucceeds(getDocs(query(collection(db, 'bergerKi', 'gemeinsam', 'baustellen'), where('mitarbeiterIds', 'array-contains', 'ma-2'))));
  await assertFails(getDocs(collection(db, 'bergerKi', 'gemeinsam', 'baustellen')));
  await assertSucceeds(getDoc(doc(bergerDb('techniker-1'), 'bergerKi', 'gemeinsam', 'baustellen', 'p1')));
  for (const uid of ['mitarbeiter-1', 'kunde-1', 'techniker-2']) await assertFails(getDoc(doc(bergerDb(uid), 'bergerKi', 'gemeinsam', 'baustellen', 'p1')));
});

await pruefe('R72: Mitarbeiter sehen keine Projekte, Kunden, Firmendaten und schreiben keine Baustellenblätter', async () => {
  const db = bergerDb('mitarbeiter-2');
  await assertFails(getDoc(doc(db, 'bergerKi', 'gemeinsam')));
  await assertFails(getDoc(doc(db, 'bergerKi', 'gemeinsam', 'projekte', 'p1')));
  await assertFails(getDocs(collection(db, 'bergerKi', 'gemeinsam', 'kunden')));
  await assertFails(setDoc(doc(db, 'bergerKi', 'gemeinsam', 'baustellen', 'p1'), { id: 'p1', mitarbeiterIds: ['ma-2'], titel: 'x' }));
  await assertFails(setDoc(doc(db, 'bergerKi', 'gemeinsam', 'baustellen', 'p5'), { id: 'p5', mitarbeiterIds: ['ma-2'] }));
});

await pruefe('R73: Meldungen: nur für zugeteilte Baustellen, unter eigenem Namen, nur bekannte Felder', async () => {
  const db = bergerDb('mitarbeiter-2');
  const ref = (id) => doc(db, 'bergerKi', 'gemeinsam', 'meldungen', id);
  await assertSucceeds(setDoc(ref('m1'), meld('m1')));
  await assertFails(setDoc(ref('m2'), meld('m2', { projektId: 'p9' })));
  await assertFails(setDoc(ref('m3'), meld('m3', { mitarbeiterId: 'ma-3' })));
  await assertFails(setDoc(ref('m4'), meld('m4', { uid: 'mitarbeiter-3' })));
  await assertFails(setDoc(ref('m5'), meld('m5', { art: 'rechnung' })));
  await assertFails(setDoc(ref('m6'), meld('m6', { preis: 100 })));
  await assertFails(setDoc(ref('anders'), meld('m7')));
  await assertFails(setDoc(ref('m1'), meld('m1', { name: 'geändert' })), 'kein Überschreiben');
  await assertFails(deleteDoc(ref('m1')));
  await assertSucceeds(getDoc(ref('m1')));
  await assertFails(getDoc(ref('m-fremd')));
  const { query, where } = await import('firebase/firestore');
  await assertSucceeds(getDocs(query(collection(db, 'bergerKi', 'gemeinsam', 'meldungen'), where('mitarbeiterId', '==', 'ma-2'))));
  await assertFails(getDocs(collection(db, 'bergerKi', 'gemeinsam', 'meldungen')));
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-1'), 'bergerKi', 'gemeinsam', 'meldungen', 'm8'), meld('m8', { uid: 'mitarbeiter-1' })), 'ohne mitarbeiterId');
  await assertFails(setDoc(doc(bergerDb('kunde-1'), 'bergerKi', 'gemeinsam', 'meldungen', 'm9'), meld('m9', { uid: 'kunde-1' })));
});

await pruefe('R74: Büro schreibt Baustellenblätter, liest und löscht Meldungen; Mitarbeiter-Zugang nur im gemeinsamen Bestand', async () => {
  const db = bergerDb('buero-1');
  await assertSucceeds(setDoc(doc(db, 'bergerKi', 'gemeinsam', 'baustellen', 'p2'), { id: 'p2', mitarbeiterIds: ['ma-2'] }));
  await assertSucceeds(getDocs(collection(db, 'bergerKi', 'gemeinsam', 'meldungen')));
  await assertSucceeds(deleteDoc(doc(db, 'bergerKi', 'gemeinsam', 'meldungen', 'm1')));
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'bergerKi', 'admin-1', 'baustellen', 'p1'), { id: 'p1', mitarbeiterIds: ['ma-2'] });
  });
  await assertFails(getDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKi', 'admin-1', 'baustellen', 'p1')));
});

// --- Berger KI: eigene Konten (bergerKiKonten), Einladungen, Werkora abschalten ---
const ab = (tage) => Timestamp.fromMillis(Date.now() + tage * 86400000);
const konto = (uid, extra = {}) => ({ uid, email: `${uid}@test.de`, name: uid, betrieb: 'gemeinsam', rolle: 'admin', mitarbeiterId: '', quelle: 'werkora', seit: '2026-12-18', ...extra });

await pruefe('R80: Übernahme aus Werkora nur mit derselben Rolle, nur für sich selbst', async () => {
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'admin-1'), konto('admin-1')));
  await assertSucceeds(setDoc(doc(bergerDb('buero-1'), 'bergerKiKonten', 'buero-1'), konto('buero-1', { rolle: 'buero' })));
  await assertFails(setDoc(doc(bergerDb('admin-2'), 'bergerKiKonten', 'admin-2'), konto('admin-2', { rolle: 'buero' })), 'andere Rolle als in Werkora');
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKiKonten', 'mitarbeiter-2'), konto('mitarbeiter-2', { rolle: 'admin' })), 'Mitarbeiter wird nicht Admin');
  await assertSucceeds(setDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKiKonten', 'mitarbeiter-2'), konto('mitarbeiter-2', { rolle: 'mitarbeiter', mitarbeiterId: 'ma-2' })));
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-3'), 'bergerKiKonten', 'mitarbeiter-3'), konto('mitarbeiter-3', { rolle: 'mitarbeiter', mitarbeiterId: 'ma-2' })), 'fremde mitarbeiterId');
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'kunde-1'), konto('kunde-1')), 'nicht für andere');
  await assertFails(setDoc(doc(bergerDb('kunde-1'), 'bergerKiKonten', 'kunde-1'), konto('kunde-1', { rolle: 'buero' })));
  await assertFails(setDoc(doc(bergerDb('neu-1'), 'bergerKiKonten', 'neu-1'), konto('neu-1')), 'ohne Werkora-Rolle keine Übernahme');
  await assertSucceeds(getDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKiKonten', 'mitarbeiter-2')));
  await assertFails(getDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKiKonten', 'admin-1')));
  // Runde 25a: Auflisten nur gefiltert auf den eigenen Betrieb (wie die App abfragt)
  const { query, where } = await import('firebase/firestore');
  await assertFails(getDocs(collection(bergerDb('buero-1'), 'bergerKiKonten')), 'ungefiltert nicht (Mandantentrennung)');
  await assertSucceeds(getDocs(query(collection(bergerDb('buero-1'), 'bergerKiKonten'), where('betrieb', '==', 'gemeinsam'))));
  await assertFails(getDocs(collection(bergerDb('mitarbeiter-2'), 'bergerKiKonten')));
});

await pruefe('R81: Einladung mit Rolle: Admin lädt Büro ein, Büro nur Mitarbeiter, einmal einlösbar', async () => {
  const e = (code, extra = {}) => ({ code, betrieb: 'gemeinsam', rolle: 'buero', mitarbeiterId: '', name: 'Neu', erstelltVon: 'admin-1', erstelltAm: '2026-12-18', ablaufAm: ab(14), eingeloestVon: null, ...extra });
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKiEinladungen', 'CODEBUERO001'), e('CODEBUERO001')));
  await assertFails(setDoc(doc(bergerDb('buero-1'), 'bergerKiEinladungen', 'CODEADMIN001'), e('CODEADMIN001', { rolle: 'admin', erstelltVon: 'buero-1' })), 'Büro darf keine Admins einladen');
  await assertSucceeds(setDoc(doc(bergerDb('buero-1'), 'bergerKiEinladungen', 'CODEMA000001'), e('CODEMA000001', { rolle: 'mitarbeiter', mitarbeiterId: 'ma-9', erstelltVon: 'buero-1' })));
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiEinladungen', 'CODEMA000002'), e('CODEMA000002', { rolle: 'mitarbeiter' })), 'Mitarbeiter-Einladung braucht mitarbeiterId');
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKiEinladungen', 'CODEMA000003'), e('CODEMA000003', { erstelltVon: 'mitarbeiter-2' })));
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiEinladungen', 'CODELANG0001'), e('CODELANG0001', { ablaufAm: ab(60) })));
  // Einlösen: neues Konto ohne Werkora-Rolle
  const { writeBatch } = await import('firebase/firestore');
  const einloesen = async (uid, code, rolle, mitarbeiterId = '') => {
    const db = bergerDb(uid);
    const b = writeBatch(db);
    b.set(doc(db, 'bergerKiKonten', uid), konto(uid, { rolle, mitarbeiterId, quelle: 'einladung', einladung: code }));
    b.update(doc(db, 'bergerKiEinladungen', code), { eingeloestVon: uid, eingeloestAm: '2026-12-18' });
    return b.commit();
  };
  await assertFails(einloesen('neu-1', 'CODEBUERO001', 'admin'), 'Rolle aus der Einladung');
  await assertSucceeds(einloesen('neu-1', 'CODEBUERO001', 'buero'));
  await assertFails(einloesen('neu-2', 'CODEBUERO001', 'buero'), 'nur einmal');
  await assertSucceeds(einloesen('neu-ma', 'CODEMA000001', 'mitarbeiter', 'ma-9'));
  // Das eingeladene Büro-Konto (ohne Werkora-Rolle) arbeitet im gemeinsamen Bestand
  await assertSucceeds(getDoc(doc(bergerDb('neu-1'), 'bergerKi', 'gemeinsam')));
  await assertFails(getDoc(doc(bergerDb('neu-ma'), 'bergerKi', 'gemeinsam')));
});

await pruefe('R82: Admin ändert Rollen anderer, nie die eigene; Büro entfernt nur Mitarbeiter', async () => {
  await assertSucceeds(updateDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'neu-1'), { rolle: 'admin' }));
  await assertSucceeds(updateDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'neu-1'), { rolle: 'buero' }));
  await assertFails(updateDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'admin-1'), { rolle: 'buero' }), 'eigene Rolle');
  await assertFails(updateDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'neu-1'), { rolle: 'chef' }));
  await assertFails(updateDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'neu-1'), { uid: 'x' }));
  await assertFails(updateDoc(doc(bergerDb('buero-1'), 'bergerKiKonten', 'neu-1'), { rolle: 'admin' }), 'Büro vergibt keine Rollen');
  await assertFails(deleteDoc(doc(bergerDb('buero-1'), 'bergerKiKonten', 'neu-1')), 'Büro entfernt kein Büro');
  await assertSucceeds(deleteDoc(doc(bergerDb('buero-1'), 'bergerKiKonten', 'neu-ma')));
  await assertFails(deleteDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'admin-1')), 'sich selbst nicht');
});

await pruefe('R83: Verbindungen nur für Büro lesbar, nur Admin schreibt', async () => {
  const v = { kiApiUrl: 'https://ki.example', lexwareUrl: 'https://lex.example', lexwareSecret: 'geheim', googleClientId: 'abc' };
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKiEinstellungen', 'verbindungen'), v));
  await assertFails(setDoc(doc(bergerDb('buero-1'), 'bergerKiEinstellungen', 'verbindungen'), v));
  await assertSucceeds(getDoc(doc(bergerDb('neu-1'), 'bergerKiEinstellungen', 'verbindungen')));
  await assertFails(getDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKiEinstellungen', 'verbindungen')));
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiEinstellungen', 'verbindungen'), { ...v, fremd: 1 }));
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiEinstellungen', 'sonstwas'), { a: 1 }));
});

await pruefe('R84: Werkora-Login abschalten: nur Berger-KI-Konten zählen noch', async () => {
  await assertFails(setDoc(doc(bergerDb('buero-1'), 'bergerKiEinstellungen', 'zugang'), { werkoraLogin: false }), 'nur Admin');
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKiEinstellungen', 'zugang'), { werkoraLogin: false }));
  // admin-2 hat nur die Werkora-Rolle, kein eigenes Konto
  await assertFails(getDoc(doc(bergerDb('admin-2'), 'bergerKi', 'gemeinsam')));
  await assertFails(setDoc(doc(bergerDb('admin-2'), 'bergerKiKonten', 'admin-2'), konto('admin-2')), 'keine Übernahme mehr');
  // mitarbeiter-3 (nur Werkora) verliert den Baustellenzugang, mitarbeiter-2 (eigenes Konto) nicht
  await assertFails(getDoc(doc(bergerDb('mitarbeiter-3'), 'bergerKi', 'gemeinsam', 'baustellen', 'p1')));
  await assertSucceeds(getDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKi', 'gemeinsam', 'baustellen', 'p1')));
  // Eigene Konten arbeiten weiter
  await assertSucceeds(getDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam')));
  await assertSucceeds(getDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'projekte', 'p1')));
  // Wieder einschalten
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKiEinstellungen', 'zugang'), { werkoraLogin: true }));
  await assertSucceeds(getDoc(doc(bergerDb('admin-2'), 'bergerKi', 'gemeinsam')));
});

await pruefe('R85: Eingangsrechnungen und Website-Anfragen nur für Admin/Büro', async () => {
  const beleg = { id: 'b1', lieferant: 'Großhandel', netto: 100, datum: '2026-12-01' };
  await assertSucceeds(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'belege', 'b1'), beleg));
  await assertSucceeds(getDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'belege', 'b1')));
  await assertFails(getDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKi', 'gemeinsam', 'belege', 'b1')), 'Mitarbeiter sieht keine Belege');
  await assertFails(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'belege', 'b2'), beleg), 'id muss passen');
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'bergerKi', 'gemeinsam', 'anfragen', 'a1'), { id: 'a1', status: 'neu', name: 'Erika' });
  });
  await assertSucceeds(getDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'anfragen', 'a1')));
  await assertSucceeds(updateDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'anfragen', 'a1'), { status: 'uebernommen' }));
  await assertFails(getDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKi', 'gemeinsam', 'anfragen', 'a1')));
  await assertFails(getDoc(doc(testEnv.unauthenticatedContext().firestore(), 'bergerKi', 'gemeinsam', 'anfragen', 'a1')), 'nicht öffentlich');
  await assertSucceeds(deleteDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'belege', 'b1')));
});

await pruefe('R86: Terminvorschläge per Link: anlegen, lesen, genau einmal buchen', async () => {
  const tok = 'T'.repeat(32);
  const slots = [{ datum: '2027-01-04', von: '08:00', bis: '09:00' }, { datum: '2027-01-05', von: '15:00', bis: '16:00' }];
  const inhalt = (uid, tage = 14) => ({ token: tok, uid, status: 'offen', art: 'Besichtigung', slots, ablaufAm: Timestamp.fromMillis(Date.now() + tage * 86400000) });
  const kunde = testEnv.unauthenticatedContext().firestore();
  await assertFails(setDoc(doc(kunde, 'bergerKiTermine', tok), inhalt('admin-1')), 'ohne Login');
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-1'), 'bergerKiTermine', tok), inhalt('mitarbeiter-1')), 'Mitarbeiter');
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiTermine', tok), inhalt('admin-1', 40)), 'max. 31 Tage');
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiTermine', tok), { ...inhalt('admin-1'), slots: [] }), 'mind. 1 Vorschlag');
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiTermine', tok), { ...inhalt('admin-1'), status: 'gebucht' }));
  await assertSucceeds(setDoc(doc(bergerDb('buero-1'), 'bergerKiTermine', tok), inhalt('buero-1')));
  await assertSucceeds(getDoc(doc(kunde, 'bergerKiTermine', tok)));
  await assertFails(getDocs(collection(kunde, 'bergerKiTermine')), 'kein Auflisten');
  const ref = doc(kunde, 'bergerKiTermine', tok);
  await assertFails(updateDoc(ref, { status: 'gebucht', antwort: { wahl: 2, name: 'Erika' }, antwortAm: serverTimestamp() }), 'Wahl außerhalb');
  await assertFails(updateDoc(ref, { status: 'gebucht', antwort: { wahl: 0, name: '' }, antwortAm: serverTimestamp() }), 'Name fehlt');
  await assertFails(updateDoc(ref, { status: 'gebucht', antwort: { wahl: 0, name: 'Erika', extra: 1 }, antwortAm: serverTimestamp() }));
  await assertFails(updateDoc(ref, { status: 'gebucht', antwort: { wahl: 0, name: 'Erika' }, antwortAm: serverTimestamp(), slots: [] }), 'Vorschläge nicht änderbar');
  await assertSucceeds(updateDoc(ref, { status: 'gebucht', antwort: { wahl: 1, name: 'Erika Muster', telefon: '0171', notiz: 'bitte klingeln' }, antwortAm: serverTimestamp() }));
  await assertFails(updateDoc(ref, { status: 'abgelehnt', antwort: { notiz: 'doch nicht' }, antwortAm: serverTimestamp() }), 'nur einmal');
  await assertFails(deleteDoc(ref), 'Kunde löscht nicht');
  await assertSucceeds(deleteDoc(doc(bergerDb('admin-1'), 'bergerKiTermine', tok)));
});

await pruefe('R87: Terminvorschläge: „keiner passt“ ohne Wahl, abgelaufen unsichtbar', async () => {
  const tok = 'U'.repeat(32);
  const kunde = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKiTermine', tok), { token: tok, uid: 'admin-1', status: 'offen', slots: [{ datum: '2027-01-04', von: '08:00' }], ablaufAm: Timestamp.fromMillis(Date.now() + 86400000) }));
  await assertSucceeds(updateDoc(doc(kunde, 'bergerKiTermine', tok), { status: 'abgelehnt', antwort: { notiz: 'Nur abends' }, antwortAm: serverTimestamp() }));
  const alt = 'V'.repeat(32);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'bergerKiTermine', alt), { token: alt, uid: 'admin-1', status: 'offen', slots: [{ datum: '2027-01-04', von: '08:00' }], ablaufAm: Timestamp.fromMillis(Date.now() - 1000) });
  });
  await assertFails(getDoc(doc(kunde, 'bergerKiTermine', alt)));
  await assertFails(updateDoc(doc(kunde, 'bergerKiTermine', alt), { status: 'gebucht', antwort: { wahl: 0, name: 'X' }, antwortAm: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(bergerDb('buero-1'), 'bergerKiTermine', alt)));
});

await pruefe('R88: Lager, Werkzeug und Fahrzeuge nur für Admin/Büro', async () => {
  const artikel = { id: 'i1', art: 'lager', name: 'NYM-J 3x1,5', bestand: 100, einheit: 'm' };
  await assertSucceeds(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'inventar', 'i1'), artikel));
  await assertSucceeds(getDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'inventar', 'i1')));
  await assertFails(getDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKi', 'gemeinsam', 'inventar', 'i1')), 'Mitarbeiter sieht kein Inventar');
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKi', 'gemeinsam', 'inventar', 'i2'), { ...artikel, id: 'i2' }));
  await assertFails(getDoc(doc(testEnv.unauthenticatedContext().firestore(), 'bergerKi', 'gemeinsam', 'inventar', 'i1')), 'nicht öffentlich');
  await assertFails(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'inventar', 'i3'), artikel), 'id muss passen');
  await assertSucceeds(deleteDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'inventar', 'i1')));
});

await pruefe('R89: Push-Ablage und Google-Verbindungen in bergerKiIntern sind für alle Apps gesperrt (nur der Worker per Service-Account)', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'bergerKiIntern', '_schluessel'), { publicKey: 'x', privateJwk: '{}' });
    await setDoc(doc(ctx.firestore(), 'bergerKiIntern', 'gemeinsam', 'abos', 'a1'), { uid: 'buero-1', endpoint: 'https://fcm.googleapis.com/x' });
    await setDoc(doc(ctx.firestore(), 'bergerKiIntern', 'gemeinsam', 'google', 'buero-1'), { refresh: 'x', verschluesselt: true });
  });
  for (const db of [bergerDb('admin-1'), bergerDb('buero-1'), bergerDb('mitarbeiter-1'), testEnv.unauthenticatedContext().firestore()]) {
    await assertFails(getDoc(doc(db, 'bergerKiIntern', '_schluessel')), 'VAPID-Schlüssel');
    await assertFails(getDocs(collection(db, 'bergerKiIntern', 'gemeinsam', 'abos')), 'Abos auflisten');
    await assertFails(setDoc(doc(db, 'bergerKiIntern', 'gemeinsam', 'abos', 'a2'), { uid: 'x' }), 'Abo schreiben');
    // Dauerhafte Google-Verbindung (berger-ki/google.js): auch das eigene Konto liest sie nicht
    await assertFails(getDoc(doc(db, 'bergerKiIntern', 'gemeinsam', 'google', 'buero-1')), 'Google-Verbindung lesen');
    await assertFails(setDoc(doc(db, 'bergerKiIntern', 'gemeinsam', 'google', 'buero-1'), { refresh: 'y' }), 'Google-Verbindung schreiben');
  }
  // Link mit Melde-Adresse für den Push darf das Büro anlegen
  const tok = 'M'.repeat(32);
  await assertSucceeds(setDoc(doc(bergerDb('buero-1'), 'bergerKiTermine', tok), { token: tok, uid: 'buero-1', status: 'offen', slots: [{ datum: '2027-01-04', von: '08:00' }], ablaufAm: Timestamp.fromMillis(Date.now() + 86400000), meldeUrl: 'https://worker.example/berger-ki/api/push/kunde' }));
});

await pruefe('R90: Rechnung per Link: Büro legt an, Kunde liest nur, „bezahlt“ setzt nur der Worker', async () => {
  const tok = 'Z'.repeat(32);
  const inhalt = (uid, tage = 90) => ({ token: tok, uid, status: 'offen', beleg: { nummer: 'R-1', betrag: 119 }, zahlarten: { ueberweisung: true, karte: true }, ablaufAm: Timestamp.fromMillis(Date.now() + tage * 86400000) });
  const kunde = testEnv.unauthenticatedContext().firestore();
  await assertFails(setDoc(doc(kunde, 'bergerKiRechnungen', tok), inhalt('admin-1')), 'ohne Login');
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-1'), 'bergerKiRechnungen', tok), inhalt('mitarbeiter-1')), 'Mitarbeiter');
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiRechnungen', tok), inhalt('admin-1', 200)), 'max. 181 Tage');
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiRechnungen', tok), { ...inhalt('admin-1'), status: 'bezahlt', zahlung: { betrag: 119 } }), 'nicht schon bezahlt');
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiRechnungen', tok), inhalt('buero-1')), 'nur für sich selbst');
  await assertSucceeds(setDoc(doc(bergerDb('buero-1'), 'bergerKiRechnungen', tok), inhalt('buero-1')));
  await assertSucceeds(getDoc(doc(kunde, 'bergerKiRechnungen', tok)));
  await assertFails(getDocs(collection(kunde, 'bergerKiRechnungen')), 'kein Auflisten');
  await assertFails(updateDoc(doc(kunde, 'bergerKiRechnungen', tok), { status: 'bezahlt', zahlung: { betrag: 119 } }), 'Kunde setzt nicht bezahlt');
  await assertFails(updateDoc(doc(bergerDb('admin-1'), 'bergerKiRechnungen', tok), { status: 'bezahlt' }), 'Büro auch nicht');
  await assertFails(deleteDoc(doc(kunde, 'bergerKiRechnungen', tok)), 'Kunde löscht nicht');
  const alt = 'Y'.repeat(32);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'bergerKiRechnungen', alt), { ...inhalt('admin-1'), token: alt, ablaufAm: Timestamp.fromMillis(Date.now() - 1000) });
    await setDoc(doc(ctx.firestore(), 'bergerKiIntern', 'gemeinsam', 'zahlung', 'stripe'), { schluessel: 'rk_live_x' });
  });
  await assertFails(getDoc(doc(kunde, 'bergerKiRechnungen', alt)), 'abgelaufen unsichtbar');
  await assertSucceeds(getDoc(doc(bergerDb('buero-1'), 'bergerKiRechnungen', alt)));
  for (const db of [bergerDb('admin-1'), bergerDb('buero-1'), kunde]) await assertFails(getDoc(doc(db, 'bergerKiIntern', 'gemeinsam', 'zahlung', 'stripe')), 'Stripe-Schlüssel gesperrt');
  await assertSucceeds(deleteDoc(doc(bergerDb('admin-1'), 'bergerKiRechnungen', tok)));
});

await pruefe('R91: Kundenportal: Büro schreibt den Stand, Kunde liest, lädt PDFs und schreibt nur Nachrichten', async () => {
  const tok = 'P'.repeat(32);
  const ab = (t) => Timestamp.fromMillis(Date.now() + t * 86400000);
  const stand = (uid, t = 300, d = {}) => ({ token: tok, uid, kundeId: 'k1', status: 'aktiv', projekte: [], ablaufAm: ab(t), ...d });
  const nachricht = (d = {}) => ({ name: 'Erika', telefon: '', text: 'Bitte zurückrufen', projektId: '', am: serverTimestamp(), status: 'neu', ...d });
  const kunde = testEnv.unauthenticatedContext().firestore();
  const P = 'bergerKiPortale';
  await assertFails(setDoc(doc(kunde, P, tok), stand('admin-1')), 'ohne Login');
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-1'), P, tok), stand('mitarbeiter-1')), 'Mitarbeiter');
  await assertFails(setDoc(doc(bergerDb('admin-1'), P, tok), stand('admin-1', 400)), 'max. 366 Tage');
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), P, tok), stand('admin-1')));
  await assertSucceeds(setDoc(doc(bergerDb('buero-1'), P, tok), stand('admin-1', 300, { projekte: [{ id: 'p1' }] })), 'anderes Büro-Konto frischt auf');
  await assertFails(setDoc(doc(bergerDb('buero-1'), P, tok), stand('buero-1')), 'Inhaber wechseln verboten');
  await assertFails(setDoc(doc(bergerDb('admin-1'), P, tok), stand('admin-1', 300, { kundeId: 'k2' })), 'Kunde wechseln verboten');
  await assertSucceeds(getDoc(doc(kunde, P, tok)));
  await assertFails(getDocs(collection(kunde, P)), 'kein Auflisten');
  await assertFails(updateDoc(doc(kunde, P, tok), { offen: 0 }), 'Kunde ändert nichts');
  await assertSucceeds(setDoc(doc(bergerDb('buero-1'), P, tok, 'dateien', 'rechnung-R-1'), { name: 'R-1.pdf', inhalt: 'data:application/pdf;base64,AAAA' }));
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-1'), P, tok, 'dateien', 'x'), { name: 'x', inhalt: 'x' }), 'Mitarbeiter legt kein PDF ab');
  await assertSucceeds(getDoc(doc(kunde, P, tok, 'dateien', 'rechnung-R-1')));
  await assertFails(getDocs(collection(kunde, P, tok, 'dateien')), 'PDFs nicht auflisten');
  await assertFails(setDoc(doc(kunde, P, tok, 'dateien', 'x'), { name: 'x', inhalt: 'x' }), 'Kunde legt kein PDF ab');
  await assertSucceeds(setDoc(doc(kunde, P, tok, 'nachrichten', 'n1'), nachricht()));
  await assertFails(setDoc(doc(kunde, P, tok, 'nachrichten', 'n2'), nachricht({ status: 'erledigt' })), 'nur neu');
  await assertFails(setDoc(doc(kunde, P, tok, 'nachrichten', 'n3'), nachricht({ text: 'x'.repeat(2001) })), 'zu lang');
  await assertFails(setDoc(doc(kunde, P, tok, 'nachrichten', 'n4'), nachricht({ am: Timestamp.fromMillis(0) })), 'falsche Zeit');
  await assertFails(getDocs(collection(kunde, P, tok, 'nachrichten')), 'Kunde liest Nachrichten nicht');
  await assertFails(getDocs(collection(bergerDb('mitarbeiter-1'), P, tok, 'nachrichten')), 'Mitarbeiter liest Nachrichten nicht');
  await assertSucceeds(getDocs(collection(bergerDb('buero-1'), P, tok, 'nachrichten')));
  await assertSucceeds(updateDoc(doc(bergerDb('buero-1'), P, tok, 'nachrichten', 'n1'), { status: 'erledigt' }));
  await assertFails(updateDoc(doc(bergerDb('buero-1'), P, tok, 'nachrichten', 'n1'), { text: 'anders' }), 'Text bleibt');
  const alt = 'Q'.repeat(32);
  await testEnv.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), P, alt), stand('admin-1', -1, { token: alt })));
  await assertFails(getDoc(doc(kunde, P, alt)), 'abgelaufen unsichtbar');
  await assertFails(setDoc(doc(kunde, P, alt, 'nachrichten', 'n1'), nachricht()), 'abgelaufen keine Nachricht');
  await assertSucceeds(deleteDoc(doc(bergerDb('admin-1'), P, tok, 'nachrichten', 'n1')));
  await assertSucceeds(deleteDoc(doc(bergerDb('admin-1'), P, tok, 'dateien', 'rechnung-R-1')));
  await assertFails(deleteDoc(doc(kunde, P, tok)), 'Kunde löscht nicht');
  await assertSucceeds(deleteDoc(doc(bergerDb('admin-1'), P, tok)));
});

await pruefe('R92: Chat Baustelle <-> Büro: Team liest und schreibt nur zugeteilte Baustellen, Büro alles', async () => {
  const { query, where } = await import('firebase/firestore');
  const C = (db, id) => doc(db, 'bergerKi', 'gemeinsam', 'chat', id);
  const team = ['ma-2', 'ma-tech-1'];
  const chat = (id, d = {}) => ({ id, projektId: 'p1', uid: 'mitarbeiter-2', name: 'Max', rolle: 'mitarbeiter', mitarbeiterId: 'ma-2', mitarbeiterIds: team, text: 'Material fehlt', am: '2026-12-19T10:00:00.000Z', ...d });
  const ma = bergerDb('mitarbeiter-2');
  await assertSucceeds(setDoc(C(bergerDb('buero-1'), 'c0'), chat('c0', { uid: 'buero-1', name: 'Büro', rolle: 'buero', mitarbeiterId: '' })));
  await assertSucceeds(setDoc(C(ma, 'c1'), chat('c1')));
  await assertSucceeds(setDoc(C(ma, 'c2'), chat('c2', { text: '', foto: { url: 'https://x/y.jpg', pfad: 'bergerKi/gemeinsam/a/y.jpg', name: 'y.jpg' } })));
  await assertFails(setDoc(C(ma, 'c3'), chat('c3', { text: '' })), 'leer');
  await assertFails(setDoc(C(ma, 'c4'), chat('c4', { projektId: 'p9', mitarbeiterIds: ['ma-3', 'ma-2'] })), 'fremde Baustelle');
  await assertFails(setDoc(C(ma, 'c5'), chat('c5', { mitarbeiterIds: ['ma-2'] })), 'Team erfunden');
  await assertFails(setDoc(C(ma, 'c6'), chat('c6', { rolle: 'buero' })), 'als Büro');
  await assertFails(setDoc(C(ma, 'c7'), chat('c7', { mitarbeiterId: 'ma-tech-1' })), 'als Kollege');
  await assertFails(setDoc(C(ma, 'c8'), chat('c8', { uid: 'buero-1' })), 'fremde uid');
  await assertFails(setDoc(C(ma, 'c9'), chat('c9', { preis: 1 })), 'Zusatzfeld');
  await assertFails(setDoc(C(ma, 'c10'), chat('c11')), 'id passt nicht');
  await assertFails(setDoc(C(bergerDb('kunde-1'), 'c12'), chat('c12', { uid: 'kunde-1' })), 'Kunde');
  await assertSucceeds(getDocs(query(collection(ma, 'bergerKi', 'gemeinsam', 'chat'), where('mitarbeiterIds', 'array-contains', 'ma-2'))));
  await assertFails(getDocs(collection(ma, 'bergerKi', 'gemeinsam', 'chat')), 'alles auflisten');
  await testEnv.withSecurityRulesDisabled((ctx) => setDoc(C(ctx.firestore(), 'fremd'), chat('fremd', { projektId: 'p9', mitarbeiterId: 'ma-3', mitarbeiterIds: ['ma-3'], uid: 'mitarbeiter-3' })));
  await assertFails(getDoc(C(ma, 'fremd')), 'fremde Nachricht');
  await assertFails(updateDoc(C(ma, 'c1'), { text: 'anders' }), 'nicht ändern');
  await assertFails(deleteDoc(C(ma, 'c1')), 'nicht löschen');
  await assertFails(getDocs(collection(bergerDb('kunde-1'), 'bergerKi', 'gemeinsam', 'chat')), 'Kunde liest nicht');
  await assertSucceeds(getDocs(collection(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'chat')));
  await assertSucceeds(updateDoc(C(bergerDb('buero-1'), 'c1'), { mitarbeiterIds: ['ma-2', 'ma-3'] }));
  await assertSucceeds(deleteDoc(C(bergerDb('admin-1'), 'c2')));
});

await pruefe('R93: Fahrtenbuch: Fahrer sieht sein Fahrzeug, trägt eigene Fahrten ein; Änderungen nur Büro', async () => {
  const { query, where } = await import('firebase/firestore');
  const F = (db, id) => doc(db, 'bergerKi', 'gemeinsam', 'fahrten', id);
  const I = (db, id) => doc(db, 'bergerKi', 'gemeinsam', 'inventar', id);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(I(ctx.firestore(), 'fz1'), { id: 'fz1', art: 'fahrzeug', name: 'E-NV 1', fahrerId: 'ma-2', km: 1000 });
    await setDoc(I(ctx.firestore(), 'fz2'), { id: 'fz2', art: 'fahrzeug', name: 'E-NV 2', fahrerId: 'ma-3' });
    await setDoc(I(ctx.firestore(), 'l1'), { id: 'l1', art: 'lager', name: 'Kabel', ek: 1 });
    await setDoc(F(ctx.firestore(), 'fremd'), { id: 'fremd', fahrzeugId: 'fz2', mitarbeiterId: 'ma-3', datum: '2026-12-01', kmStart: 1, kmEnde: 2, km: 1 });
  });
  const fahrt = (id, d = {}) => ({
    id, fahrzeugId: 'fz1', fahrzeugName: 'E-NV 1', datum: '2026-12-19', abfahrt: '07:30', ankunft: '', kmStart: 1000, kmEnde: 1042, km: 42, art: 'geschaeftlich',
    start: 'Betrieb', ziel: 'Essen', zweck: 'Montage', partner: 'Müller', umweg: '', projektId: 'p1', fahrerId: 'ma-2', fahrerName: 'Max',
    quelle: 'mitarbeiter', uid: 'mitarbeiter-2', erstelltAm: '2026-12-19T18:00:00.000Z', mitarbeiterId: 'ma-2', ...d,
  });
  const ma = bergerDb('mitarbeiter-2');
  await assertSucceeds(getDocs(query(collection(ma, 'bergerKi', 'gemeinsam', 'inventar'), where('fahrerId', '==', 'ma-2'))));
  await assertFails(getDoc(I(ma, 'fz2')), 'fremdes Fahrzeug');
  await assertFails(getDoc(I(ma, 'l1')), 'Lager');
  await assertFails(getDocs(collection(ma, 'bergerKi', 'gemeinsam', 'inventar')), 'Inventar auflisten');
  await assertSucceeds(setDoc(F(ma, 'f1'), fahrt('f1')));
  await assertFails(setDoc(F(ma, 'f2'), fahrt('f2', { fahrzeugId: 'fz2' })), 'fremdes Fahrzeug');
  await assertFails(setDoc(F(ma, 'f3'), fahrt('f3', { mitarbeiterId: 'ma-3' })), 'als Kollege');
  await assertFails(setDoc(F(ma, 'f4'), fahrt('f4', { uid: 'buero-1' })), 'fremde uid');
  await assertFails(setDoc(F(ma, 'f5'), fahrt('f5', { km: 5 })), 'km falsch');
  await assertFails(setDoc(F(ma, 'f6'), fahrt('f6', { storniert: true })), 'Zusatzfeld');
  await assertFails(setDoc(F(ma, 'f7'), fahrt('f8')), 'id passt nicht');
  await assertFails(setDoc(F(bergerDb('kunde-1'), 'f9'), fahrt('f9', { uid: 'kunde-1' })), 'Kunde');
  await assertSucceeds(getDocs(query(collection(ma, 'bergerKi', 'gemeinsam', 'fahrten'), where('mitarbeiterId', '==', 'ma-2'))));
  await assertFails(getDocs(collection(ma, 'bergerKi', 'gemeinsam', 'fahrten')), 'alles auflisten');
  await assertFails(getDoc(F(ma, 'fremd')), 'fremde Fahrt');
  await assertFails(updateDoc(F(ma, 'f1'), { ziel: 'anders' }), 'nicht ändern');
  await assertFails(deleteDoc(F(ma, 'f1')), 'nicht löschen');
  await assertSucceeds(updateDoc(F(bergerDb('buero-1'), 'f1'), { storniert: true, stornoGrund: 'doppelt' }));
  await assertSucceeds(getDocs(collection(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'fahrten')));
  await assertFails(getDocs(collection(bergerDb('kunde-1'), 'bergerKi', 'gemeinsam', 'fahrten')), 'Kunde liest nicht');
});

await pruefe('R94: Urlaub: Mitarbeiter liest eigenen Urlaubsstand, beantragt und zieht offene Anträge zurück; Entscheidung nur Büro', async () => {
  const { query, where } = await import('firebase/firestore');
  const K = (db, id) => doc(db, 'bergerKi', 'gemeinsam', 'urlaubskonten', id);
  const A = (db, id) => doc(db, 'bergerKi', 'gemeinsam', 'urlaubsantraege', id);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(K(ctx.firestore(), 'ma-2'), { id: 'ma-2', mitarbeiterId: 'ma-2', urlaubstage: 30, urlaub: [] });
    await setDoc(K(ctx.firestore(), 'ma-3'), { id: 'ma-3', mitarbeiterId: 'ma-3', urlaubstage: 28, urlaub: [] });
    await setDoc(A(ctx.firestore(), 'fremd'), { id: 'fremd', mitarbeiterId: 'ma-3', status: 'offen' });
    await setDoc(A(ctx.firestore(), 'gen'), { id: 'gen', mitarbeiterId: 'ma-2', status: 'genehmigt' });
  });
  const antrag = (id, d = {}) => ({
    id, mitarbeiterId: 'ma-2', uid: 'mitarbeiter-2', name: 'Max', von: '2027-01-11', bis: '2027-01-15', halb: false, tage: 5,
    notiz: 'Familienfeier', status: 'offen', erstelltAm: '2026-12-21T10:00:00.000Z', ...d,
  });
  const ma = bergerDb('mitarbeiter-2');
  await assertSucceeds(getDoc(K(ma, 'ma-2')));
  await assertFails(getDoc(K(ma, 'ma-3')), 'fremdes Konto');
  await assertFails(setDoc(K(ma, 'ma-2'), { id: 'ma-2', mitarbeiterId: 'ma-2', urlaubstage: 99 }), 'Konto schreiben');
  await assertSucceeds(setDoc(A(ma, 'a1'), antrag('a1')));
  await assertFails(setDoc(A(ma, 'a2'), antrag('a2', { status: 'genehmigt' })), 'selbst genehmigt');
  await assertFails(setDoc(A(ma, 'a3'), antrag('a3', { mitarbeiterId: 'ma-3' })), 'als Kollege');
  await assertFails(setDoc(A(ma, 'a4'), antrag('a4', { bis: '2027-01-01' })), 'bis vor von');
  await assertFails(setDoc(A(ma, 'a5'), antrag('a5', { antwort: 'ok' })), 'Zusatzfeld');
  await assertFails(setDoc(A(ma, 'a6'), antrag('a6', { tage: 0 })), 'keine Tage');
  await assertSucceeds(getDocs(query(collection(ma, 'bergerKi', 'gemeinsam', 'urlaubsantraege'), where('mitarbeiterId', '==', 'ma-2'))));
  await assertFails(getDocs(collection(ma, 'bergerKi', 'gemeinsam', 'urlaubsantraege')), 'alles auflisten');
  await assertFails(getDoc(A(ma, 'fremd')), 'fremder Antrag');
  await assertFails(updateDoc(A(ma, 'a1'), { status: 'genehmigt' }), 'selbst genehmigen');
  await assertFails(updateDoc(A(ma, 'a1'), { status: 'zurueckgezogen', tage: 1 }), 'beim Zurückziehen ändern');
  await assertFails(updateDoc(A(ma, 'gen'), { status: 'zurueckgezogen' }), 'genehmigten zurückziehen');
  await assertSucceeds(updateDoc(A(ma, 'a1'), { status: 'zurueckgezogen', geaendertAm: '2026-12-21T11:00:00.000Z' }));
  await assertFails(deleteDoc(A(ma, 'a1')), 'nicht löschen');
  await assertSucceeds(updateDoc(A(bergerDb('buero-1'), 'fremd'), { status: 'genehmigt', antwort: 'Viel Spaß' }));
  await assertSucceeds(setDoc(K(bergerDb('buero-1'), 'ma-2'), { id: 'ma-2', mitarbeiterId: 'ma-2', urlaubstage: 30, urlaub: [] }));
  await assertFails(getDocs(collection(bergerDb('kunde-1'), 'bergerKi', 'gemeinsam', 'urlaubsantraege')), 'Kunde liest nicht');
  await assertFails(getDoc(K(bergerDb('kunde-1'), 'ma-2')), 'Kunde liest Konto nicht');
});

await pruefe('R95: Regiebericht: Mitarbeiter meldet ihn mit Kundenunterschrift zur eigenen Baustelle', async () => {
  const ma = bergerDb('mitarbeiter-2');
  const regie = (id, extra = {}) => meld(id, { art: 'regie', daten: { datum: '2026-12-21', arbeiten: 'Steckdosen getauscht', lohn: [{ name: 'Max', stunden: 2.5 }], material: [{ text: 'Steckdose', menge: 3, einheit: 'Stk.' }], unterschrift: { bild: 'data:image/png;base64,AAAA', name: 'Erika Muster', ort: 'Essen', zeitpunkt: '2026-12-21T10:00:00.000Z', datum: '2026-12-21' } }, ...extra });
  await assertSucceeds(setDoc(doc(ma, 'bergerKi', 'gemeinsam', 'meldungen', 'rg1'), regie('rg1')));
  await assertFails(setDoc(doc(ma, 'bergerKi', 'gemeinsam', 'meldungen', 'rg2'), regie('rg2', { projektId: 'p9' })), 'fremde Baustelle');
  await assertFails(setDoc(doc(ma, 'bergerKi', 'gemeinsam', 'meldungen', 'rg3'), regie('rg3', { mitarbeiterId: 'ma-3' })), 'fremder Name');
  await assertFails(setDoc(doc(ma, 'bergerKi', 'gemeinsam', 'meldungen', 'rg4'), regie('rg4', { art: 'rechnung' })), 'unbekannte Art');
  await assertFails(setDoc(doc(bergerDb('kunde-1'), 'bergerKi', 'gemeinsam', 'meldungen', 'rg5'), regie('rg5', { uid: 'kunde-1' })), 'Kunde');
});

await pruefe('R96: Angebot per Link: Kunde nimmt mit Auswahl der Bedarfs-/Alternativpositionen an', async () => {
  const tok = 'W'.repeat(32);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'bergerKiLinks', tok), { token: tok, uid: 'admin-1', status: 'offen', ablaufAm: Timestamp.fromMillis(Date.now() + 86400000) });
  });
  const ref = doc(testEnv.unauthenticatedContext().firestore(), 'bergerKiLinks', tok);
  const antwort = (d = {}) => ({ name: 'Erika', bild: 'data:image/png;base64,iVBORw0KGgo=', zeitpunkt: '2026-12-15T09:00:00.000Z', datum: '2026-12-15', ...d });
  await assertFails(updateDoc(ref, { status: 'angenommen', antwort: antwort({ wahl: 'p1' }), antwortAm: serverTimestamp() }), 'Wahl keine Liste');
  await assertFails(updateDoc(ref, { status: 'angenommen', antwort: antwort({ wahl: Array.from({ length: 101 }, (_, i) => `p${i}`) }), antwortAm: serverTimestamp() }), 'zu viele');
  await assertFails(updateDoc(ref, { status: 'abgelehnt', antwort: { grund: 'x', wahl: [] }, antwortAm: serverTimestamp() }), 'Ablehnen mit Wahl');
  await assertSucceeds(updateDoc(ref, { status: 'angenommen', antwort: antwort({ wahl: ['p3', 'p5'] }), antwortAm: serverTimestamp() }));
});

await pruefe('R97: Kassenbuch: Büro legt Buchungen an, ändern und löschen ist gesperrt', async () => {
  const B = (db, id) => doc(db, 'bergerKi', 'gemeinsam', 'kasse', id);
  const buchung = (id, d = {}) => ({ id, nr: 1, datum: '2026-12-21', art: 'einnahme', betrag: 119, steuersatz: 19, text: 'Bar kassiert', belegNr: 'Q-1', projektId: '', erfasstAm: '2026-12-21T10:00:00.000Z', erfasstVon: 'Büro', ...d });
  const buero = bergerDb('buero-1');
  await assertSucceeds(setDoc(B(buero, 'k1'), buchung('k1')));
  await assertSucceeds(setDoc(B(buero, 'k2'), buchung('k2', { nr: 2, art: 'zaehlung', betrag: 119, zaehlung: { 100: 1 }, soll: 119, ist: 119, differenz: 0 })));
  await assertSucceeds(setDoc(B(buero, 'k3'), buchung('k3', { nr: 3, art: 'differenz', betrag: -2.5 })));
  await assertSucceeds(getDocs(collection(buero, 'bergerKi', 'gemeinsam', 'kasse')));
  await assertFails(updateDoc(B(buero, 'k1'), { betrag: 1 }), 'ändern');
  await assertFails(setDoc(B(buero, 'k1'), buchung('k1', { betrag: 1 })), 'überschreiben');
  await assertFails(deleteDoc(B(buero, 'k1')), 'löschen');
  await assertFails(setDoc(B(buero, 'k4'), buchung('k4', { art: 'sonstwas' })), 'unbekannte Art');
  await assertFails(setDoc(B(buero, 'k5'), buchung('k5', { nr: 1.5 })), 'Nummer keine Ganzzahl');
  await assertFails(setDoc(B(buero, 'k6'), buchung('k6', { text: '' })), 'ohne Text');
  await assertFails(setDoc(B(buero, 'k7'), buchung('k7', { geheim: 1 })), 'Zusatzfeld');
  await assertFails(setDoc(B(buero, 'k8'), buchung('k9')), 'falsche ID');
  await assertFails(setDoc(B(bergerDb('mitarbeiter-2'), 'k10'), buchung('k10')), 'Mitarbeiter');
  await assertFails(getDoc(B(bergerDb('kunde-1'), 'k1')), 'Kunde liest nicht');
});

await pruefe('R128: Kassenbuch: Kassenbon (Foto) und Kostenart an der Buchung', async () => {
  const B = (db, id) => doc(db, 'bergerKi', 'gemeinsam', 'kasse', id);
  const buchung = (id, d = {}) => ({ id, nr: 1, datum: '2026-12-21', art: 'ausgabe', betrag: 23.8, steuersatz: 19, text: 'Baumarkt', belegNr: '', projektId: '', erfasstAm: '2026-12-21T10:00:00.000Z', erfasstVon: 'Büro', ...d });
  const buero = bergerDb('buero-1');
  const bon = { url: 'https://example.invalid/bon.jpg', pfad: 'berger-ki/kasse-x/bon.jpg', name: 'Kassenbon.jpg', mime: 'image/jpeg', sha256: 'a'.repeat(64) };
  await assertSucceeds(setDoc(B(buero, 'b1'), buchung('b1', { beleg: bon })));
  await assertFails(setDoc(B(buero, 'b2'), buchung('b2', { beleg: { ...bon, url: '' } })), 'ohne URL');
  await assertFails(setDoc(B(buero, 'b3'), buchung('b3', { beleg: { ...bon, geheim: 1 } })), 'Zusatzfeld im Bon');
  await assertFails(setDoc(B(buero, 'b4'), buchung('b4', { beleg: 'https://x' })), 'Bon kein Objekt');
  await assertFails(updateDoc(B(buero, 'b1'), { beleg: { url: 'https://anders' } }), 'Bon nachträglich ändern');
  await assertSucceeds(setDoc(B(buero, 'b5'), buchung('b5', { kostenart: 'fahrzeug', projektId: 'p1', beleg: bon })));
  await assertFails(setDoc(B(buero, 'b6'), buchung('b6', { kostenart: 'urlaub' })), 'unbekannte Kostenart');
});

await pruefe('R129: Eigene Seitenleiste: nur das eigene Dokument, nur Büro, feste Felder', async () => {
  const L = (db, id) => doc(db, 'bergerKi', 'gemeinsam', 'leisten', id);
  const leiste = (id, d = {}) => ({ id, an: ['tour'], aus: [], weg: ['vermietung'], gruppen: ['finanzen', 'auftraege'], seiten: { finanzen: ['kasse', 'eingang'] }, geaendertAm: '2026-12-30T10:00:00.000Z', ...d });
  const buero = bergerDb('buero-1');
  await assertSucceeds(setDoc(L(buero, 'buero-1'), leiste('buero-1')));
  await assertSucceeds(getDoc(L(buero, 'buero-1')));
  await assertSucceeds(setDoc(L(buero, 'buero-1'), { id: 'buero-1', standard: true, geaendertAm: '2026-12-30T11:00:00.000Z' }));
  await assertFails(setDoc(L(buero, 'admin-1'), leiste('admin-1')), 'fremdes Dokument schreiben');
  await assertSucceeds(setDoc(L(bergerDb('admin-1'), 'admin-1'), leiste('admin-1')));
  await assertFails(getDoc(L(buero, 'admin-1')), 'fremde Leiste lesen');
  await assertFails(setDoc(L(buero, 'buero-1'), leiste('buero-1', { rolle: 'admin' })), 'Zusatzfeld');
  await assertFails(setDoc(L(buero, 'buero-1'), leiste('buero-1', { weg: 'alles' })), 'weg keine Liste');
  await assertFails(setDoc(L(buero, 'buero-1'), leiste('anders')), 'falsche ID im Feld');
  await assertFails(setDoc(L(bergerDb('mitarbeiter-2'), 'mitarbeiter-2'), leiste('mitarbeiter-2')), 'Mitarbeiter nicht');
  await assertFails(getDoc(L(bergerDb('kunde-1'), 'buero-1')), 'Kunde liest nicht');
  await assertSucceeds(deleteDoc(L(buero, 'buero-1')));
});

await pruefe('R98: Subunternehmer: Büro verwaltet, Mitarbeiter und Kunden haben keinen Zugriff', async () => {
  const S = (db, id) => doc(db, 'bergerKi', 'gemeinsam', 'subunternehmer', id);
  const sub = { id: 's1', name: 'Fliesen Müller', freistellung: { nummer: 'FB-1', gueltigBis: '2027-06-30' }, nachweise: [] };
  const buero = bergerDb('buero-1');
  await assertSucceeds(setDoc(S(buero, 's1'), sub));
  await assertSucceeds(updateDoc(S(buero, 's1'), { gewerk: 'Fliesen' }));
  await assertSucceeds(getDocs(collection(buero, 'bergerKi', 'gemeinsam', 'subunternehmer')));
  await assertFails(setDoc(S(buero, 's2'), { ...sub, id: 's9' }), 'falsche ID');
  await assertFails(getDoc(S(bergerDb('mitarbeiter-2'), 's1')), 'Mitarbeiter liest nicht');
  await assertFails(getDoc(S(bergerDb('kunde-1'), 's1')), 'Kunde liest nicht');
  await assertSucceeds(deleteDoc(S(buero, 's1')));
});

await pruefe('R99: Bestellungen: Büro verwaltet, Mitarbeiter und Kunden haben keinen Zugriff', async () => {
  const B = (db, id) => doc(db, 'bergerKi', 'gemeinsam', 'bestellungen', id);
  const b = { id: 'b1', nummer: 'B-2026-001', status: 'bestellt', lieferant: 'Großhandel A', positionen: [{ id: 'p1', bezeichnung: 'Kabel', menge: 100, geliefert: 0 }], lieferungen: [] };
  const buero = bergerDb('buero-1');
  await assertSucceeds(setDoc(B(buero, 'b1'), b));
  await assertSucceeds(updateDoc(B(buero, 'b1'), { status: 'teil' }));
  await assertSucceeds(getDocs(collection(buero, 'bergerKi', 'gemeinsam', 'bestellungen')));
  await assertFails(setDoc(B(buero, 'b2'), { ...b, id: 'b9' }), 'falsche ID');
  await assertFails(getDoc(B(bergerDb('mitarbeiter-2'), 'b1')), 'Mitarbeiter liest nicht');
  await assertFails(getDoc(B(bergerDb('kunde-1'), 'b1')), 'Kunde liest nicht');
  await assertSucceeds(deleteDoc(B(buero, 'b1')));
});

await pruefe('R100: Aufgaben: Büro verwaltet, Mitarbeiter und Kunden haben keinen Zugriff', async () => {
  const A = (db, id) => doc(db, 'bergerKi', 'gemeinsam', 'aufgaben', id);
  const a = { id: 'a1', titel: 'Zählerantrag stellen', faellig: '2026-12-23', zustaendigUid: 'buero-1', erledigtAm: '' };
  const buero = bergerDb('buero-1');
  await assertSucceeds(setDoc(A(buero, 'a1'), a));
  await assertSucceeds(updateDoc(A(buero, 'a1'), { erledigtAm: '2026-12-23T10:00:00Z' }));
  await assertSucceeds(getDocs(collection(buero, 'bergerKi', 'gemeinsam', 'aufgaben')));
  await assertFails(setDoc(A(buero, 'a2'), { ...a, id: 'a9' }), 'falsche ID');
  await assertFails(getDoc(A(bergerDb('mitarbeiter-2'), 'a1')), 'Mitarbeiter liest nicht');
  await assertFails(getDoc(A(bergerDb('kunde-1'), 'a1')), 'Kunde liest nicht');
  await assertSucceeds(deleteDoc(A(buero, 'a1')));
});

await pruefe('R102: Arbeitsschutz: Mitarbeiter liest eigene Unterweisungen und bestätigt sie bzw. die Gefährdungsbeurteilung einmal je Fassung', async () => {
  const { query, where } = await import('firebase/firestore');
  const G = (db, s, id) => doc(db, 'bergerKi', 'gemeinsam', s, id);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const f = ctx.firestore();
    await setDoc(G(f, 'unterweisungen', 'u1'), { id: 'u1', titel: 'PSA', inhalt: 'x', version: 2, mitarbeiterIds: ['ma-2'] });
    await setDoc(G(f, 'unterweisungen', 'u2'), { id: 'u2', titel: 'Leitern', inhalt: 'x', version: 1, mitarbeiterIds: ['ma-3'] });
    await setDoc(G(f, 'baustellen', 'gb1'), { id: 'gb1', mitarbeiterIds: ['ma-2'], gefaehrdung: { version: 3, punkte: [] } });
    await setDoc(G(f, 'quittungen', 'u2_v1_ma-3'), { id: 'u2_v1_ma-3', bezug: 'unterweisung', bezugId: 'u2', version: 1, mitarbeiterId: 'ma-3', uid: 'x', am: 'z' });
  });
  const ma = bergerDb('mitarbeiter-2');
  const q = (bezugId, version, d = {}) => ({ id: `${bezugId}_v${version}_ma-2`, bezug: 'unterweisung', bezugId, version, mitarbeiterId: 'ma-2', uid: 'mitarbeiter-2', name: 'Max', am: '2026-12-22T10:00:00.000Z', ...d });
  await assertSucceeds(getDocs(query(collection(ma, 'bergerKi', 'gemeinsam', 'unterweisungen'), where('mitarbeiterIds', 'array-contains', 'ma-2'))));
  await assertFails(getDoc(G(ma, 'unterweisungen', 'u2')), 'fremde Unterweisung');
  await assertFails(setDoc(G(ma, 'unterweisungen', 'u3'), { id: 'u3', titel: 'x', mitarbeiterIds: ['ma-2'] }), 'selbst anlegen');
  await assertSucceeds(setDoc(G(ma, 'quittungen', 'u1_v2_ma-2'), q('u1', 2, { unterschrift: { bild: 'data:image/png;base64,AAAA', name: 'Max', ort: 'Essen' } })));
  await assertFails(setDoc(G(ma, 'quittungen', 'u1_v2_ma-2'), q('u1', 2, { name: 'Anders' })), 'überschreiben');
  await assertFails(deleteDoc(G(ma, 'quittungen', 'u1_v2_ma-2')), 'löschen');
  await assertFails(setDoc(G(ma, 'quittungen', 'u1_v1_ma-2'), q('u1', 1)), 'alte Fassung');
  await assertFails(setDoc(G(ma, 'quittungen', 'u2_v1_ma-2'), q('u2', 1)), 'nicht zugeteilt');
  await assertFails(setDoc(G(ma, 'quittungen', 'u1_v2_ma-3'), q('u1', 2, { id: 'u1_v2_ma-3', mitarbeiterId: 'ma-3' })), 'für Kollegen');
  await assertFails(setDoc(G(ma, 'quittungen', 'u1_v2_ma-2'), q('u1', 2, { unterschrift: { bild: 'javascript:x' } })), 'kein PNG');
  await assertSucceeds(setDoc(G(ma, 'quittungen', 'gb1_v3_ma-2'), q('gb1', 3, { bezug: 'gefaehrdung' })));
  await assertFails(setDoc(G(ma, 'quittungen', 'gb1_v2_ma-2'), q('gb1', 2, { bezug: 'gefaehrdung' })), 'alte Gefährdungsbeurteilung');
  await assertSucceeds(getDocs(query(collection(ma, 'bergerKi', 'gemeinsam', 'quittungen'), where('mitarbeiterId', '==', 'ma-2'))));
  await assertFails(getDoc(G(ma, 'quittungen', 'u2_v1_ma-3')), 'fremde Quittung');
  await assertSucceeds(getDocs(collection(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'quittungen')));
  await assertSucceeds(setDoc(G(bergerDb('buero-1'), 'unterweisungen', 'u9'), { id: 'u9', titel: 'x', mitarbeiterIds: [] }));
  await assertFails(getDocs(collection(bergerDb('kunde-1'), 'bergerKi', 'gemeinsam', 'quittungen')), 'Kunde liest nicht');
});

await pruefe('R101: Zeiten: Mitarbeiter stempelt mit Standort, nur bekannte Standort-Felder', async () => {
  const db = bergerDb('mitarbeiter-2');
  const ref = (id) => doc(db, 'bergerKi', 'gemeinsam', 'zeiten', id);
  const z = (id, d = {}) => ({ id, mitarbeiterId: 'ma-2', datum: '2026-12-22', woche: '2026-12-21', startzeit: '07:00', endzeit: '', pauseMinuten: 0, dauerMinuten: 0, projektId: 'p1', taetigkeit: '', beschreibung: '', quelle: 'stempel', laeuft: true, startAm: '2026-12-22T06:00:00Z', uid: 'mitarbeiter-2', erstelltAm: '2026-12-22T06:00:00Z', aktualisiertAm: '2026-12-22T06:00:00Z', ...d });
  await assertSucceeds(setDoc(ref('z1'), z('z1')), 'ohne Standort wie bisher');
  await assertSucceeds(setDoc(ref('z2'), z('z2', { ortStart: { lat: 51.45131, lng: 7.01412, genau: 19, am: '2026-12-22T06:00:00.000Z' } })));
  await assertSucceeds(setDoc(ref('z2'), z('z2', { ortStart: { lat: 51.45131, lng: 7.01412, genau: 19, am: 'x' }, ortEnde: { fehlt: 'verweigert', am: 'y' }, laeuft: false, dauerMinuten: 60 })));
  await assertFails(setDoc(ref('z3'), z('z3', { ortStart: { lat: 51, lng: 7, weg: [1, 2] } })), 'keine Wegaufzeichnung');
  await assertFails(setDoc(ref('z3'), z('z3', { ortStart: { lat: '51', lng: 7 } })), 'ungültig');
  await assertFails(setDoc(ref('z3'), z('z3', { ort: { lat: 51, lng: 7 } })), 'unbekanntes Feld');
});

await pruefe('R103: Kundenzufriedenheit per Link: Büro legt an, Kunde antwortet genau einmal mit 1–5 Sternen', async () => {
  const tok = 'Z'.repeat(32);
  const inhalt = (uid, tage = 60) => ({ token: tok, uid, status: 'offen', art: 'umfrage', betrieb: { firmenname: 'Test' }, kunde: { name: 'Erika' }, projekt: { titel: 'Wallbox' }, googleLink: '', ablaufAm: Timestamp.fromMillis(Date.now() + tage * 86400000) });
  const kunde = testEnv.unauthenticatedContext().firestore();
  const sterne = (d = {}) => ({ puenktlich: 5, sauber: 4, qualitaet: 5, preis: 3, text: 'Alles gut', name: 'Erika', ...d });
  await assertFails(setDoc(doc(kunde, 'bergerKiUmfragen', tok), inhalt('admin-1')), 'ohne Login');
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-1'), 'bergerKiUmfragen', tok), inhalt('mitarbeiter-1')), 'Mitarbeiter');
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiUmfragen', tok), inhalt('admin-1', 70)), 'max. 61 Tage');
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiUmfragen', tok), { ...inhalt('admin-1'), antwort: sterne() }), 'nicht vorausgefüllt');
  await assertSucceeds(setDoc(doc(bergerDb('buero-1'), 'bergerKiUmfragen', tok), inhalt('buero-1')));
  await assertSucceeds(getDoc(doc(kunde, 'bergerKiUmfragen', tok)));
  await assertFails(getDocs(collection(kunde, 'bergerKiUmfragen')), 'kein Auflisten');
  const ref = doc(kunde, 'bergerKiUmfragen', tok);
  await assertFails(updateDoc(ref, { status: 'beantwortet', antwort: sterne({ preis: 6 }), antwortAm: serverTimestamp() }), 'max. 5 Sterne');
  await assertFails(updateDoc(ref, { status: 'beantwortet', antwort: sterne({ sauber: 0 }), antwortAm: serverTimestamp() }), 'mind. 1 Stern');
  await assertFails(updateDoc(ref, { status: 'beantwortet', antwort: { puenktlich: 5, sauber: 5, qualitaet: 5 }, antwortAm: serverTimestamp() }), 'alle Kriterien');
  await assertFails(updateDoc(ref, { status: 'beantwortet', antwort: sterne({ extra: 1 }), antwortAm: serverTimestamp() }), 'unbekanntes Feld');
  await assertFails(updateDoc(ref, { status: 'beantwortet', antwort: sterne({ text: 'x'.repeat(2001) }), antwortAm: serverTimestamp() }), 'Text zu lang');
  await assertFails(updateDoc(ref, { status: 'beantwortet', antwort: sterne(), antwortAm: serverTimestamp(), googleLink: 'https://boese.invalid' }), 'Link nicht änderbar');
  await assertSucceeds(updateDoc(ref, { status: 'beantwortet', antwort: sterne({ empfehlen: true }), antwortAm: serverTimestamp() }));
  await assertFails(updateDoc(ref, { status: 'beantwortet', antwort: sterne({ preis: 5 }), antwortAm: serverTimestamp() }), 'nur einmal');
  await assertFails(deleteDoc(ref), 'Kunde löscht nicht');
  await assertSucceeds(getDoc(doc(bergerDb('admin-1'), 'bergerKiUmfragen', tok)));
  await assertSucceeds(deleteDoc(doc(bergerDb('admin-1'), 'bergerKiUmfragen', tok)));
});

// ---------------------------------------------------------------------------
// Crafturio Runde 25a: Mandantentrennung. Zwei synthetische Betriebe:
// A = Ursprungsbetrieb "gemeinsam" (admin-1, buero-1, Werkora-Konten),
// B = "b-testbetrieb02" (b-admin, b-buero, b-ma). Keine Produktivdaten.
// ---------------------------------------------------------------------------
const B = 'b-testbetrieb02';
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'bergerKiKonten', 'b-admin'), konto('b-admin', { betrieb: B, quelle: 'einladung' }));
  await setDoc(doc(db, 'bergerKiKonten', 'b-buero'), konto('b-buero', { betrieb: B, rolle: 'buero', quelle: 'einladung' }));
  await setDoc(doc(db, 'bergerKiKonten', 'b-ma'), konto('b-ma', { betrieb: B, rolle: 'mitarbeiter', mitarbeiterId: 'ma-b1', quelle: 'einladung' }));
  // Konto mit altem Betriebswert (eigene uid) zählt zum Ursprungsbetrieb
  await setDoc(doc(db, 'bergerKiKonten', 'alt-buero'), konto('alt-buero', { betrieb: 'alt-buero', rolle: 'buero', quelle: 'einladung' }));
  await setDoc(doc(db, 'bergerKi', 'gemeinsam', 'projekte', 'pa1'), { id: 'pa1', titel: 'Auftrag A' });
  await setDoc(doc(db, 'bergerKi', B, 'projekte', 'pb1'), { id: 'pb1', titel: 'Auftrag B' });
  await setDoc(doc(db, 'bergerKi', B), { firmenname: 'Testbetrieb B' });
  await setDoc(doc(db, 'bergerKi', 'gemeinsam', 'baustellen', 'pa1'), { id: 'pa1', mitarbeiterIds: ['ma-b1', 'ma-2'] });
  await setDoc(doc(db, 'bergerKi', B, 'baustellen', 'pb1'), { id: 'pb1', mitarbeiterIds: ['ma-b1'] });
  await setDoc(doc(db, 'bergerKiEinstellungen', 'verbindungen'), { kiApiUrl: 'https://ki.invalid', lexwareSecret: 'geheim-test' });
  const tokA = 'A'.repeat(40), tokB = 'B'.repeat(40), tokAlt = 'C'.repeat(40);
  await setDoc(doc(db, 'bergerKiLinks', tokA), { token: tokA, uid: 'admin-1', status: 'offen', betrieb: { firmenname: 'A' }, ablaufAm: Timestamp.fromMillis(Date.now() - 86400000) });
  await setDoc(doc(db, 'bergerKiLinks', tokB), { token: tokB, uid: 'b-admin', mandant: B, status: 'offen', betrieb: { firmenname: 'B' }, ablaufAm: Timestamp.fromMillis(Date.now() - 86400000) });
  await setDoc(doc(db, 'bergerKiPortale', tokAlt), { token: tokAlt, uid: 'admin-1', status: 'aktiv', kundeId: 'k1', ablaufAm: Timestamp.fromMillis(Date.now() + 30 * 86400000) });
});

await pruefe('R104: Mandantentrennung: Betrieb B sieht keine Daten von A und umgekehrt', async () => {
  await assertFails(getDoc(doc(bergerDb('b-admin'), 'bergerKi', 'gemeinsam', 'projekte', 'pa1')), 'B liest A nicht');
  await assertFails(getDocs(collection(bergerDb('b-buero'), 'bergerKi', 'gemeinsam', 'projekte')), 'B listet A nicht');
  await assertFails(setDoc(doc(bergerDb('b-admin'), 'bergerKi', 'gemeinsam', 'projekte', 'px'), { id: 'px' }), 'B schreibt nicht in A');
  await assertFails(getDoc(doc(bergerDb('b-admin'), 'bergerKi', 'gemeinsam')), 'B liest Firmendaten von A nicht');
  await assertSucceeds(getDoc(doc(bergerDb('b-admin'), 'bergerKi', B, 'projekte', 'pb1')));
  await assertSucceeds(setDoc(doc(bergerDb('b-buero'), 'bergerKi', B, 'projekte', 'pb2'), { id: 'pb2' }));
  await assertFails(getDoc(doc(bergerDb('admin-1'), 'bergerKi', B, 'projekte', 'pb1')), 'A liest B nicht');
  await assertFails(getDoc(doc(bergerDb('admin-2'), 'bergerKi', B, 'projekte', 'pb1')), 'Werkora-Admin liest B nicht');
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKi', B, 'projekte', 'pz'), { id: 'pz' }), 'A schreibt nicht in B');
  // Bestand bleibt für A unverändert erreichbar (auch mit altem Betriebswert)
  await assertSucceeds(getDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'projekte', 'pa1')));
  await assertSucceeds(getDoc(doc(bergerDb('admin-2'), 'bergerKi', 'gemeinsam', 'projekte', 'pa1')));
  await assertSucceeds(getDoc(doc(bergerDb('alt-buero'), 'bergerKi', 'gemeinsam', 'projekte', 'pa1')));
});

await pruefe('R105: Mandantentrennung Mitarbeiter: nur Baustellen und Meldungen im eigenen Betrieb', async () => {
  await assertSucceeds(getDoc(doc(bergerDb('b-ma'), 'bergerKi', B, 'baustellen', 'pb1')));
  await assertFails(getDoc(doc(bergerDb('b-ma'), 'bergerKi', 'gemeinsam', 'baustellen', 'pa1')), 'fremder Betrieb, obwohl die ID passt');
  const m = (pid) => ({ id: 'mb1', projektId: pid, mitarbeiterId: 'ma-b1', uid: 'b-ma', name: 'B-Monteur', art: 'notiz', daten: { text: 'x' }, am: '2026-12-28T10:00:00Z' });
  await assertSucceeds(setDoc(doc(bergerDb('b-ma'), 'bergerKi', B, 'meldungen', 'mb1'), m('pb1')));
  await assertFails(setDoc(doc(bergerDb('b-ma'), 'bergerKi', 'gemeinsam', 'meldungen', 'mb1'), m('pa1')), 'keine Meldung in A');
  await assertFails(getDoc(doc(bergerDb('b-ma'), 'bergerKi', B, 'projekte', 'pb1')), 'Mitarbeiter sieht keine Projekte');
});

await pruefe('R106: Konten und Einladungen nur im eigenen Betrieb', async () => {
  const { query, where, writeBatch } = await import('firebase/firestore');
  await assertFails(getDoc(doc(bergerDb('b-admin'), 'bergerKiKonten', 'admin-1')), 'B liest Konto von A nicht');
  await assertFails(getDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'b-admin')), 'A liest Konto von B nicht');
  await assertSucceeds(getDoc(doc(bergerDb('b-admin'), 'bergerKiKonten', 'b-ma')));
  await assertFails(getDocs(query(collection(bergerDb('b-admin'), 'bergerKiKonten'), where('betrieb', '==', 'gemeinsam'))), 'B listet A nicht');
  await assertSucceeds(getDocs(query(collection(bergerDb('b-admin'), 'bergerKiKonten'), where('betrieb', '==', B))));
  await assertFails(updateDoc(doc(bergerDb('b-admin'), 'bergerKiKonten', 'buero-1'), { rolle: 'mitarbeiter' }), 'B ändert keine Rollen in A');
  await assertFails(deleteDoc(doc(bergerDb('b-admin'), 'bergerKiKonten', 'neu-ma')), 'B löscht keine Konten in A');
  await assertSucceeds(updateDoc(doc(bergerDb('b-admin'), 'bergerKiKonten', 'b-buero'), { name: 'Büro B' }));
  const e = (code, betrieb, extra = {}) => ({ code, betrieb, rolle: 'mitarbeiter', mitarbeiterId: 'ma-b2', name: 'Neu B', erstelltVon: 'b-admin', erstelltAm: '2026-12-28', ablaufAm: ab(7), eingeloestVon: null, ...extra });
  await assertFails(setDoc(doc(bergerDb('b-admin'), 'bergerKiEinladungen', 'CODEBINA0001'), e('CODEBINA0001', 'gemeinsam')), 'B lädt nicht in A ein');
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiEinladungen', 'CODEAINB0001'), e('CODEAINB0001', B, { erstelltVon: 'admin-1' })), 'A lädt nicht in B ein');
  await assertSucceeds(setDoc(doc(bergerDb('b-admin'), 'bergerKiEinladungen', 'CODEBINB0001'), e('CODEBINB0001', B)));
  await assertFails(getDocs(query(collection(bergerDb('admin-1'), 'bergerKiEinladungen'), where('betrieb', '==', B))), 'A listet Einladungen von B nicht');
  await assertFails(deleteDoc(doc(bergerDb('admin-1'), 'bergerKiEinladungen', 'CODEBINB0001')), 'A löscht Einladung von B nicht');
  const einloesen = (uid, betrieb) => {
    const db = bergerDb(uid);
    const b = writeBatch(db);
    b.set(doc(db, 'bergerKiKonten', uid), konto(uid, { betrieb, rolle: 'mitarbeiter', mitarbeiterId: 'ma-b2', quelle: 'einladung', einladung: 'CODEBINB0001' }));
    b.update(doc(db, 'bergerKiEinladungen', 'CODEBINB0001'), { eingeloestVon: uid, eingeloestAm: '2026-12-28' });
    return b.commit();
  };
  await assertFails(einloesen('neu-b', 'gemeinsam'), 'Betrieb aus der Einladung, nicht frei wählbar');
  await assertSucceeds(einloesen('neu-b', B));
  await assertFails(getDoc(doc(bergerDb('neu-b'), 'bergerKi', B, 'baustellen', 'pb1')), 'neu eingelöst, aber dieser Baustelle nicht zugeteilt');
  await assertFails(setDoc(doc(bergerDb('b-admin'), 'bergerKiKonten', 'b-admin2'), konto('b-admin2', { betrieb: 'gemeinsam' })), 'kein Konto für andere anlegen');
});

await pruefe('R107: Globale Einstellungen (Lexware-Secret) nur für den Ursprungsbetrieb', async () => {
  await assertFails(getDoc(doc(bergerDb('b-admin'), 'bergerKiEinstellungen', 'verbindungen')), 'B liest das Secret nicht');
  await assertFails(setDoc(doc(bergerDb('b-admin'), 'bergerKiEinstellungen', 'verbindungen'), { kiApiUrl: 'https://boese.invalid' }), 'B überschreibt nicht');
  await assertFails(setDoc(doc(bergerDb('b-admin'), 'bergerKiEinstellungen', 'zugang'), { werkoraLogin: false }), 'B schaltet Werkora nicht ab');
  await assertSucceeds(getDoc(doc(bergerDb('admin-1'), 'bergerKiEinstellungen', 'verbindungen')));
});

await pruefe('R108: Öffentliche Links und Portale: Büro sieht und löscht nur die des eigenen Betriebs', async () => {
  const tokA = 'A'.repeat(40), tokB = 'B'.repeat(40), tokAlt = 'C'.repeat(40);
  await assertFails(getDoc(doc(bergerDb('b-admin'), 'bergerKiLinks', tokA)), 'abgelaufener Link von A für B gesperrt');
  await assertSucceeds(getDoc(doc(bergerDb('admin-1'), 'bergerKiLinks', tokA)), 'alter Link ohne Mandant gehört zu A');
  await assertSucceeds(getDoc(doc(bergerDb('b-admin'), 'bergerKiLinks', tokB)));
  await assertFails(getDoc(doc(bergerDb('admin-1'), 'bergerKiLinks', tokB)), 'A liest abgelaufenen Link von B nicht');
  await assertFails(deleteDoc(doc(bergerDb('b-admin'), 'bergerKiLinks', tokA)), 'B löscht Link von A nicht');
  const neu = (tok, uid, mandant) => ({ token: tok, uid, status: 'offen', betrieb: { firmenname: 'X' }, ...(mandant ? { mandant } : {}), ablaufAm: ab(10) });
  await assertFails(setDoc(doc(bergerDb('b-admin'), 'bergerKiLinks', 'D'.repeat(40)), neu('D'.repeat(40), 'b-admin', 'gemeinsam')), 'B legt keinen Link für A an');
  await assertFails(setDoc(doc(bergerDb('b-admin'), 'bergerKiLinks', 'E'.repeat(40)), neu('E'.repeat(40), 'b-admin', '')), 'B ohne Mandant = A, abgelehnt');
  await assertSucceeds(setDoc(doc(bergerDb('b-admin'), 'bergerKiLinks', 'F'.repeat(40)), neu('F'.repeat(40), 'b-admin', B)));
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKiLinks', 'G'.repeat(40)), neu('G'.repeat(40), 'admin-1', 'gemeinsam')));
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKiLinks', 'H'.repeat(40)), neu('H'.repeat(40), 'admin-1', '')), 'A wie bisher ohne Mandant');
  // Portal von A: B ändert und löscht nicht, A schon (auch wenn die App nun mandant ergänzt)
  const stand = (extra = {}) => ({ token: tokAlt, uid: 'admin-1', status: 'aktiv', kundeId: 'k1', ablaufAm: ab(30), ...extra });
  await assertFails(setDoc(doc(bergerDb('b-admin'), 'bergerKiPortale', tokAlt), stand({ uid: 'admin-1' })), 'B ändert Portal von A nicht');
  await assertFails(setDoc(doc(bergerDb('b-admin'), 'bergerKiPortale', tokAlt, 'dateien', 'd1'), { inhalt: 'x' }), 'B legt keine Dateien in A ab');
  await assertFails(deleteDoc(doc(bergerDb('b-admin'), 'bergerKiPortale', tokAlt)), 'B löscht Portal von A nicht');
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKiPortale', tokAlt), stand({ mandant: 'gemeinsam' })));
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKiPortale', tokAlt), stand({ mandant: B })), 'A verschiebt Portal nicht nach B');
});

// ---------------------------------------------------------------------------
// Crafturio Runde 25c: Rollen und Rechte. Synthetische Konten im
// Ursprungsbetrieb: dispo (Büro ohne Personalakte), lohnbuero (Büro mit
// Personalakte); buero-1/admin-1 ohne Rechteliste (Altbestand).
// ---------------------------------------------------------------------------
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'bergerKiKonten', 'dispo'), konto('dispo', { rolle: 'buero', quelle: 'einladung', profil: 'disposition', rechte: ['kunden', 'planung', 'lager', 'benutzer'] }));
  await setDoc(doc(db, 'bergerKiKonten', 'lohnbuero'), konto('lohnbuero', { rolle: 'buero', quelle: 'einladung', profil: 'personal', rechte: ['personal', 'planung', 'export', 'benutzer'] }));
  await setDoc(doc(db, 'bergerKi', 'gemeinsam', 'personal', 'ma-7'), { id: 'ma-7', steuerId: '12345678901', lohn: 18.5 });
  await setDoc(doc(db, 'bergerKi', 'gemeinsam', 'personal', 'ma-7b'), { id: 'ma-7b', iban: 'DE00 TEST' });
  await setDoc(doc(db, 'bergerKi', B, 'personal', 'ma-b1'), { id: 'ma-b1', svNummer: 'TEST' });
});

await pruefe('R109: Personalakte nur mit Recht "personal"; Altkonten ohne Rechteliste behalten den Zugriff', async () => {
  await assertFails(getDoc(doc(bergerDb('dispo'), 'bergerKi', 'gemeinsam', 'personal', 'ma-7')), 'Disposition liest die Personalakte nicht');
  await assertFails(getDocs(collection(bergerDb('dispo'), 'bergerKi', 'gemeinsam', 'personal')), 'Disposition listet nicht');
  await assertFails(setDoc(doc(bergerDb('dispo'), 'bergerKi', 'gemeinsam', 'personal', 'ma-7'), { id: 'ma-7', lohn: 30 }), 'Disposition schreibt nicht');
  await assertFails(deleteDoc(doc(bergerDb('dispo'), 'bergerKi', 'gemeinsam', 'personal', 'ma-7b')), 'Disposition löscht nicht');
  await assertSucceeds(getDoc(doc(bergerDb('lohnbuero'), 'bergerKi', 'gemeinsam', 'personal', 'ma-7')));
  await assertSucceeds(setDoc(doc(bergerDb('lohnbuero'), 'bergerKi', 'gemeinsam', 'personal', 'ma-7'), { id: 'ma-7', steuerId: '12345678901', lohn: 19, aktualisiertAm: '2026-12-28' }));
  await assertSucceeds(getDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'personal', 'ma-7')), 'Altkonto Büro');
  await assertSucceeds(getDocs(collection(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'personal')), 'Admin');
  await assertSucceeds(getDoc(doc(bergerDb('admin-2'), 'bergerKi', 'gemeinsam', 'personal', 'ma-7')), 'Werkora-Admin ohne Konto');
  await assertFails(getDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKi', 'gemeinsam', 'personal', 'ma-2')), 'Mitarbeiter nie');
  await assertFails(getDoc(doc(bergerDb('lohnbuero'), 'bergerKi', B, 'personal', 'ma-b1')), 'nie über Betriebsgrenzen');
  await assertFails(setDoc(doc(bergerDb('lohnbuero'), 'bergerKi', 'gemeinsam', 'personal', 'ma-8'), { id: 'ma-8', name: 'Kein Personalfeld' }), 'nur Felder der Personalakte');
  await assertFails(setDoc(doc(bergerDb('lohnbuero'), 'bergerKi', 'gemeinsam', 'personal', 'ma-8'), { id: 'ma-9', lohn: 1 }), 'ID muss passen');
});

await pruefe('R126: Krankmeldungen und Krank-Zeiten nur mit Recht "personal"; Mitarbeiter melden sich selbst', async () => {
  const { query, where } = await import('firebase/firestore');
  const KM = (db, id) => doc(db, 'bergerKi', 'gemeinsam', 'krankmeldungen', id);
  const meldung = (id, d = {}) => ({ id, mitarbeiterId: 'ma-2', uid: 'mitarbeiter-2', name: 'Max', von: '2027-01-11', bis: '2027-01-12', halb: false, tage: 2, notiz: '🤒 Krank', status: 'offen', erstelltAm: '2027-01-11T06:00:00.000Z', ...d });
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(KM(ctx.firestore(), 'km-fremd'), meldung('km-fremd', { mitarbeiterId: 'ma-3', uid: 'x' }));
  });
  const ma = bergerDb('mitarbeiter-2');
  await assertSucceeds(setDoc(KM(ma, 'km-1'), meldung('km-1')), 'Mitarbeiter meldet sich krank');
  await assertSucceeds(getDocs(query(collection(ma, 'bergerKi', 'gemeinsam', 'krankmeldungen'), where('mitarbeiterId', '==', 'ma-2'))), 'eigene Meldungen');
  await assertFails(getDoc(KM(ma, 'km-fremd')), 'fremde Meldung');
  await assertFails(getDocs(collection(ma, 'bergerKi', 'gemeinsam', 'krankmeldungen')), 'alle auflisten');
  await assertFails(setDoc(KM(ma, 'km-2'), meldung('km-2', { mitarbeiterId: 'ma-3' })), 'für Kollegen');
  await assertFails(setDoc(KM(ma, 'km-3'), meldung('km-3', { status: 'genehmigt' })), 'selbst zur Kenntnis');
  await assertFails(updateDoc(KM(ma, 'km-1'), { status: 'genehmigt' }), 'Mitarbeiter ändert nicht');
  await assertFails(getDoc(KM(bergerDb('dispo'), 'km-1')), 'Disposition liest keine Krankmeldung');
  await assertFails(getDocs(collection(bergerDb('dispo'), 'bergerKi', 'gemeinsam', 'krankmeldungen')), 'Disposition listet nicht');
  await assertFails(setDoc(KM(bergerDb('dispo'), 'km-4'), meldung('km-4')), 'Disposition schreibt nicht');
  await assertSucceeds(getDocs(collection(bergerDb('lohnbuero'), 'bergerKi', 'gemeinsam', 'krankmeldungen')), 'Personalbüro liest');
  await assertSucceeds(setDoc(KM(bergerDb('lohnbuero'), 'km-1'), meldung('km-1', { status: 'genehmigt', antwort: 'Gute Besserung', entschiedenVon: 'Büro', entschiedenAm: '2027-01-11' })), 'zur Kenntnis nehmen');
  await assertSucceeds(getDoc(KM(bergerDb('buero-1'), 'km-1')), 'Altkonto Büro ohne Rechteliste');
  await assertFails(getDoc(KM(bergerDb('kunde-1'), 'km-1')), 'Kunde nie');
  await assertFails(getDoc(doc(bergerDb('lohnbuero'), 'bergerKi', B, 'krankmeldungen', 'km-1')), 'nie über Betriebsgrenzen');
  await assertSucceeds(deleteDoc(KM(bergerDb('lohnbuero'), 'km-fremd')), 'Personalbüro löscht');
  // Krank-Zeiten: in der Personalakte erlaubt, im Mitarbeiter-Dokument nicht
  await assertSucceeds(setDoc(doc(bergerDb('lohnbuero'), 'bergerKi', 'gemeinsam', 'personal', 'ma-7'), { id: 'ma-7', krankzeiten: [{ id: 'k1', art: 'krank', von: '2027-01-11', bis: '2027-01-12' }] }));
  await assertFails(setDoc(doc(bergerDb('dispo'), 'bergerKi', 'gemeinsam', 'mitarbeiter', 'ma-7'), { id: 'ma-7', name: 'Max', krankzeiten: [] }), 'Krank-Zeiten nicht im Mitarbeiter-Dokument');
  await assertSucceeds(setDoc(doc(bergerDb('dispo'), 'bergerKi', 'gemeinsam', 'mitarbeiter', 'ma-7'), { id: 'ma-7', name: 'Max', abwesenheiten: [{ id: 'k1', art: 'abwesend', von: '2027-01-11', bis: '2027-01-12' }] }), 'neutral für die Planung');
});

await pruefe('R110: Mitarbeiter-Dokument ohne Felder der Personalakte; Planung bleibt für alle Büro-Konten', async () => {
  const m = { id: 'ma-7', name: 'Max', farbe: '#00CEC6', abwesenheiten: [] };
  await assertSucceeds(setDoc(doc(bergerDb('dispo'), 'bergerKi', 'gemeinsam', 'mitarbeiter', 'ma-7'), m));
  await assertSucceeds(getDoc(doc(bergerDb('dispo'), 'bergerKi', 'gemeinsam', 'mitarbeiter', 'ma-7')));
  await assertFails(setDoc(doc(bergerDb('dispo'), 'bergerKi', 'gemeinsam', 'mitarbeiter', 'ma-7'), { ...m, lohn: 18 }), 'Lohn nicht im Mitarbeiter-Dokument');
  await assertFails(setDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'mitarbeiter', 'ma-7'), { ...m, steuerId: '1' }), 'auch nicht für Admins');
  await assertFails(updateDoc(doc(bergerDb('lohnbuero'), 'bergerKi', 'gemeinsam', 'mitarbeiter', 'ma-7'), { mutterschutz: { aktiv: true } }), 'Gesundheitsdaten nicht im Mitarbeiter-Dokument');
});

await pruefe('R111: Rollenprofil und Rechte setzt nur ein Admin, nur im eigenen Betrieb, nie für sich selbst', async () => {
  await assertSucceeds(updateDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'dispo'), { rechte: ['kunden', 'planung'], profil: 'disposition' }));
  await assertFails(updateDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'dispo'), { rechte: ['kunden', 'allesErlaubt'] }), 'nur bekannte Rechte');
  await assertFails(updateDoc(doc(bergerDb('dispo'), 'bergerKiKonten', 'dispo'), { rechte: ['personal'] }), 'nicht selbst erweitern');
  await assertFails(updateDoc(doc(bergerDb('lohnbuero'), 'bergerKiKonten', 'dispo'), { rechte: ['personal'] }), 'Büro setzt keine Rechte');
  await assertFails(updateDoc(doc(bergerDb('b-admin'), 'bergerKiKonten', 'dispo'), { rechte: ['personal'] }), 'fremder Betrieb');
  const { deleteField } = await import('firebase/firestore');
  await assertFails(updateDoc(doc(bergerDb('dispo'), 'bergerKiKonten', 'dispo'), { rechte: deleteField() }), 'Rechteliste nicht selbst entfernen');
});

await pruefe('R112: Einladung mit Rollenprofil: Konto übernimmt Profil und Rechte unverändert', async () => {
  const { writeBatch } = await import('firebase/firestore');
  const e = { code: 'CODEPROFIL01', betrieb: 'gemeinsam', rolle: 'buero', mitarbeiterId: '', name: 'Dispo neu', erstelltVon: 'admin-1', erstelltAm: '2026-12-28', ablaufAm: ab(7), eingeloestVon: null, profil: 'disposition', rechte: ['kunden', 'planung'] };
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKiEinladungen', 'CODEPROFIL01'), e));
  const einloesen = (rechte) => {
    const db = bergerDb('neu-dispo');
    const b = writeBatch(db);
    b.set(doc(db, 'bergerKiKonten', 'neu-dispo'), konto('neu-dispo', { rolle: 'buero', quelle: 'einladung', einladung: 'CODEPROFIL01', profil: 'disposition', ...(rechte ? { rechte } : {}) }));
    b.update(doc(db, 'bergerKiEinladungen', 'CODEPROFIL01'), { eingeloestVon: 'neu-dispo', eingeloestAm: '2026-12-28' });
    return b.commit();
  };
  await assertFails(einloesen(null), 'ohne Rechteliste wären es alle Rechte');
  await assertFails(einloesen(['kunden', 'planung', 'personal']), 'keine zusätzlichen Rechte');
  await assertSucceeds(einloesen(['kunden', 'planung']));
  await assertFails(getDoc(doc(bergerDb('neu-dispo'), 'bergerKi', 'gemeinsam', 'personal', 'ma-7')), 'neues Konto ohne Personalakte');
  await assertSucceeds(getDoc(doc(bergerDb('neu-dispo'), 'bergerKi', 'gemeinsam', 'projekte', 'pa1')), 'Büro-Daten wie gewohnt');
});

// ---------------------------------------------------------------------------
// Crafturio Runde 25d: Zwei-Faktor-Pflicht und Zugriffsprotokoll
// ---------------------------------------------------------------------------
const mitFaktor = (uid) => testEnv.authenticatedContext(uid, { firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' } }).firestore();
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'bergerKiKonten', 'mfa-buero'), konto('mfa-buero', { rolle: 'buero', quelle: 'einladung', mfaPflicht: true }));
  await setDoc(doc(db, 'bergerKiKonten', 'mfa-admin'), konto('mfa-admin', { rolle: 'admin', quelle: 'einladung' }));
  await setDoc(doc(db, 'bergerKiKonten', 'mfa-ma'), konto('mfa-ma', { rolle: 'mitarbeiter', quelle: 'einladung', mitarbeiterId: 'ma-mfa', mfaPflicht: true }));
  await setDoc(doc(db, 'bergerKi', 'gemeinsam', 'baustellen', 'bs-mfa'), { id: 'bs-mfa', mitarbeiterIds: ['ma-mfa'] });
  await setDoc(doc(db, 'bergerKi', 'gemeinsam', 'protokoll', 'alt'), { uid: 'admin-1', art: 'anmeldung', am: new Date('2025-01-01T08:00:00Z') });
  await setDoc(doc(db, 'bergerKi', 'gemeinsam', 'protokoll', 'neu'), { uid: 'admin-1', art: 'anmeldung', am: new Date() });
});

const { query: q113, where: w113 } = await import('firebase/firestore');
await pruefe('R113: 2FA-Pflicht: ohne zweiten Faktor keine Betriebsdaten, nur das eigene Konto', async () => {
  await assertFails(getDoc(doc(bergerDb('mfa-buero'), 'bergerKi', 'gemeinsam', 'projekte', 'pa1')), 'nur Passwort');
  await assertFails(setDoc(doc(bergerDb('mfa-buero'), 'bergerKi', 'gemeinsam', 'kunden', 'k-mfa'), { id: 'k-mfa' }), 'nur Passwort schreibt nicht');
  await assertFails(getDocs(q113(collection(bergerDb('mfa-buero'), 'bergerKiKonten'), w113('betrieb', '==', 'gemeinsam'))), 'Kontenliste nicht');
  await assertSucceeds(getDoc(doc(bergerDb('mfa-buero'), 'bergerKiKonten', 'mfa-buero')), 'eigenes Konto lesbar');
  await assertSucceeds(getDoc(doc(mitFaktor('mfa-buero'), 'bergerKi', 'gemeinsam', 'projekte', 'pa1')), 'mit zweitem Faktor');
  await assertFails(getDoc(doc(bergerDb('mfa-ma'), 'bergerKi', 'gemeinsam', 'baustellen', 'bs-mfa')), 'Mitarbeiter nur Passwort');
  await assertSucceeds(getDoc(doc(mitFaktor('mfa-ma'), 'bergerKi', 'gemeinsam', 'baustellen', 'bs-mfa')), 'Mitarbeiter mit zweitem Faktor');
  await assertSucceeds(getDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'projekte', 'pa1')), 'ohne Pflicht wie bisher');
});

await pruefe('R114: 2FA-Pflicht setzen: Admin für andere, selbst nur mit zweitem Faktor', async () => {
  await assertSucceeds(updateDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'mfa-admin'), { mfaPflicht: true }), 'Admin setzt für anderes Konto');
  await assertFails(updateDoc(doc(bergerDb('admin-1'), 'bergerKiKonten', 'mfa-admin'), { mfaPflicht: 'ja' }), 'nur true/false');
  await assertFails(updateDoc(doc(bergerDb('mfa-buero'), 'bergerKiKonten', 'mfa-buero'), { mfaPflicht: false }), 'nur Passwort: nicht selbst abschalten');
  await assertFails(updateDoc(doc(mitFaktor('mfa-buero'), 'bergerKiKonten', 'mfa-buero'), { mfaPflicht: false, rolle: 'admin' }), 'nicht nebenbei die Rolle');
  await assertSucceeds(updateDoc(doc(mitFaktor('mfa-buero'), 'bergerKiKonten', 'mfa-buero'), { mfaPflicht: false }), 'mit zweitem Faktor selbst abschalten');
  await assertSucceeds(updateDoc(doc(mitFaktor('mfa-buero'), 'bergerKiKonten', 'mfa-buero'), { mfaPflicht: true }), 'und wieder ein');
  await assertFails(updateDoc(doc(bergerDb('mfa-admin'), 'bergerKiKonten', 'mfa-buero'), { mfaPflicht: false }), 'Admin mit Pflicht ohne zweiten Faktor ist kein Admin');
  await assertFails(updateDoc(doc(bergerDb('b-admin'), 'bergerKiKonten', 'mfa-buero'), { mfaPflicht: false }), 'fremder Betrieb');
});

await pruefe('R115: Zugriffsprotokoll: anhängen mit Serverzeit, nur Admins lesen, nie ändern', async () => {
  const { serverTimestamp } = await import('firebase/firestore');
  const eintrag = (uid, extra = {}) => ({ uid, name: uid, art: 'anmeldung', am: serverTimestamp(), geraet: 'Chrome · Windows', ziel: '', ...extra });
  await assertSucceeds(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'protokoll', 'p1'), eintrag('buero-1')));
  await assertSucceeds(setDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKi', 'gemeinsam', 'protokoll', 'p2'), eintrag('mitarbeiter-2')), 'Mitarbeiter-App protokolliert');
  await assertFails(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'protokoll', 'p3'), eintrag('admin-1')), 'nicht im Namen anderer');
  await assertFails(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'protokoll', 'p3'), eintrag('buero-1', { am: new Date('2026-01-01') })), 'keine selbst gewählte Zeit');
  await assertFails(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'protokoll', 'p3'), eintrag('buero-1', { art: 'irgendwas' })), 'nur bekannte Arten');
  await assertFails(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'protokoll', 'p1'), eintrag('buero-1', { art: 'abmeldung' })), 'nicht überschreiben');
  await assertFails(deleteDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'protokoll', 'p1')), 'Büro löscht nicht');
  await assertFails(getDocs(collection(bergerDb('buero-1'), 'bergerKi', 'gemeinsam', 'protokoll')), 'Büro liest nicht');
  await assertSucceeds(getDocs(collection(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'protokoll')), 'Admin liest');
  await assertFails(getDocs(collection(bergerDb('b-admin'), 'bergerKi', 'gemeinsam', 'protokoll')), 'fremder Betrieb liest nicht');
  await assertFails(setDoc(doc(bergerDb('mfa-buero'), 'bergerKi', 'gemeinsam', 'protokoll', 'p4'), eintrag('mfa-buero')), '2FA-Pflicht ohne Faktor');
});

await pruefe('R116: Zugriffsprotokoll löschen nur nach 400 Tagen und nur durch Admins', async () => {
  await assertFails(deleteDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'protokoll', 'neu')), 'frischer Eintrag bleibt');
  await assertFails(updateDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'protokoll', 'alt'), { art: 'export' }), 'nie ändern');
  await assertSucceeds(deleteDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'protokoll', 'alt')), 'alter Eintrag darf weg');
});

await pruefe('R117: KI-Budget (kiGrenze) im Betriebsdokument setzt nur ein Admin', async () => {
  await assertSucceeds(setDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam'), { kiGrenze: { tokenProMonat: 2000000 } }, { merge: true }), 'Admin setzt Budget');
  await assertFails(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam'), { kiGrenze: { tokenProMonat: 9000000 } }, { merge: true }), 'Büro hebt Budget nicht an');
  await assertSucceeds(setDoc(doc(bergerDb('buero-1'), 'bergerKi', 'gemeinsam'), { firmenname: 'Test GmbH' }, { merge: true }), 'Büro ändert andere Betriebsdaten wie bisher');
  await assertFails(setDoc(doc(bergerDb('b-admin'), 'bergerKi', 'gemeinsam'), { kiGrenze: { tokenProMonat: 1 } }, { merge: true }), 'fremder Betrieb nicht');
});

// Runde 26a: Festschreibung der Rechnungen
const FS_SUMME = 'a'.repeat(64);
const festEintrag = (uid, nummer, projektId, extra = {}) => ({ id: nummer.replace(/\//g, '_'), nummer, art: 'rechnung', projektId, kundeId: 'k1', datum: '2026-12-28', inhalt: `{"nummer":"${nummer}"}`, pruefsumme: FS_SUMME, nachgetragen: false, version: 1, uid, am: serverTimestamp(), ...extra });
const reBeleg = (nummer, extra = {}) => ({ nummer, datum: '2026-12-28', positionen: [{ text: 'Steckdose', menge: 2, preis: 30 }], steuersatz: 19, kleinunternehmer: false, steuerart: '', abschlaege: [], betreff: 'Bad', ...extra });
const festSchreiben = (db, uid, projekt, nummern) => {
  const b = writeBatch(db);
  b.set(doc(db, 'bergerKi', 'gemeinsam', 'projekte', projekt.id), projekt);
  for (const n of nummern) b.set(doc(db, 'bergerKi', 'gemeinsam', 'festschreibung', n.replace(/\//g, '_')), festEintrag(uid, n, projekt.id));
  return b.commit();
};

await pruefe('R118: Festschreibungs-Journal: nur anlegen mit Serverzeit und eigenem Konto, nie ändern oder löschen', async () => {
  const db = bergerDb('buero-1');
  const F = (id) => doc(db, 'bergerKi', 'gemeinsam', 'festschreibung', id);
  await assertSucceeds(setDoc(F('RE-J-0001'), festEintrag('buero-1', 'RE-J-0001', 'pj')), 'Büro legt an');
  await assertSucceeds(getDoc(F('RE-J-0001')), 'Büro liest');
  await assertFails(setDoc(F('RE-J-0001'), festEintrag('buero-1', 'RE-J-0001', 'pj', { inhalt: 'anders' })), 'nicht überschreiben');
  await assertFails(updateDoc(F('RE-J-0001'), { pruefsumme: 'b'.repeat(64) }), 'nicht ändern');
  await assertFails(deleteDoc(F('RE-J-0001')), 'Büro löscht nicht');
  await assertFails(deleteDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'festschreibung', 'RE-J-0001')), 'auch Admin löscht nicht');
  await assertFails(setDoc(F('RE-J-0002'), festEintrag('admin-1', 'RE-J-0002', 'pj')), 'nicht im Namen anderer');
  await assertFails(setDoc(F('RE-J-0002'), festEintrag('buero-1', 'RE-J-0002', 'pj', { am: new Date('2026-01-01') })), 'keine selbst gewählte Zeit');
  await assertFails(setDoc(F('RE-J-0002'), festEintrag('buero-1', 'RE-J-0003', 'pj')), 'ID muss zur Nummer passen');
  await assertFails(setDoc(F('RE-J-0002'), festEintrag('buero-1', 'RE-J-0002', 'pj', { pruefsumme: 'kurz' })), 'Prüfsumme 64 Hex-Zeichen');
  await assertFails(setDoc(F('RE-J-0002'), festEintrag('buero-1', 'RE-J-0002', 'pj', { extra: 1 })), 'keine Zusatzfelder');
  await assertSucceeds(setDoc(F('RE_J_0004'), festEintrag('buero-1', 'RE/J/0004', 'pj')), 'Schrägstrich wird zu _');
  await assertFails(getDoc(doc(bergerDb('b-admin'), 'bergerKi', 'gemeinsam', 'festschreibung', 'RE-J-0001')), 'fremder Betrieb liest nicht');
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKi', 'gemeinsam', 'festschreibung', 'RE-J-0005'), festEintrag('mitarbeiter-2', 'RE-J-0005', 'pj')), 'Mitarbeiter nicht');
});

await pruefe('R119: Neue Rechnung im Projekt nur mit Journal-Eintrag zu diesem Projekt', async () => {
  const db = bergerDb('buero-1');
  const P = (id) => doc(db, 'bergerKi', 'gemeinsam', 'projekte', id);
  await assertSucceeds(setDoc(P('pf1'), { id: 'pf1', titel: 'Bad' }), 'Projekt ohne Rechnung wie bisher');
  await assertFails(setDoc(P('pf1'), { id: 'pf1', titel: 'Bad', rechnung: reBeleg('RE-F-0001') }), 'Rechnung ohne Journal');
  await assertSucceeds(festSchreiben(db, 'buero-1', { id: 'pf1', titel: 'Bad', rechnung: reBeleg('RE-F-0001') }, ['RE-F-0001']), 'Rechnung mit Journal in einem Schritt');
  await assertFails(setDoc(P('pf2'), { id: 'pf2', titel: 'Bad (Kopie)', rechnung: reBeleg('RE-F-0001') }), 'Kopie mit fremder Rechnungsnummer');
  await assertFails(setDoc(P('pf3'), { id: 'pf3', rechnung: reBeleg('RE-J-0001') }), 'Journal-Eintrag gehört zu anderem Projekt');
  await assertSucceeds(festSchreiben(db, 'buero-1', { id: 'pf4', titel: 'Neu mit Rechnung', rechnung: reBeleg('RE-F-0002') }, ['RE-F-0002']), 'neues Projekt mit Rechnung (Sammelrechnung, Import)');
});

await pruefe('R120: Festgeschriebene Rechnung: Kernfelder gesperrt, Zahlung/Versand frei, ersetzen nur per Storno', async () => {
  const db = bergerDb('buero-1');
  const P = doc(db, 'bergerKi', 'gemeinsam', 'projekte', 'pf1');
  const re = reBeleg('RE-F-0001');
  await assertSucceeds(updateDoc(P, { rechnung: { ...re, bezahlt: true, bezahltAm: '2026-12-29', versendetAm: '2026-12-28', mahnungen: [] } }), 'Zahlung, Versand, Mahnung');
  await assertSucceeds(updateDoc(P, { titel: 'Bad EG', notiz: 'x' }), 'Projektdaten');
  for (const [feld, wert] of [['positionen', [{ text: 'Steckdose', menge: 3, preis: 30 }]], ['datum', '2026-12-01'], ['steuersatz', 7], ['leistungVon', '2026-01-01'], ['betreff', 'Anders']]) {
    await assertFails(updateDoc(P, { rechnung: { ...re, [feld]: wert } }), `${feld} gesperrt`);
  }
  await assertFails(updateDoc(P, { rechnung: null }), 'nicht einfach entfernen');
  await assertFails(updateDoc(P, { rechnung: reBeleg('RE-F-0009') }), 'nicht durch andere ersetzen');
  await assertFails(deleteDoc(P), 'Projekt mit Rechnung nicht löschen');
  const storno = { storno: true, ...reBeleg('RE-F-0003'), bezug: { nummer: 'RE-F-0001' } };
  await assertFails(updateDoc(P, { rechnung: null, archiv: [{ rechnung: re, storno }] }), 'Storno ohne Journal');
  await assertFails(festSchreiben(db, 'buero-1', { id: 'pf1', rechnung: null, archiv: [{ rechnung: { ...re, positionen: [] }, storno }] }, ['RE-F-0003']), 'Archiv mit veränderter Rechnung');
  await assertSucceeds(festSchreiben(db, 'buero-1', { id: 'pf1', titel: 'Bad', rechnung: null, archiv: [{ rechnung: { ...re, bezahlt: true }, storno }] }, ['RE-F-0003']), 'Storno mit Journal');
  await assertFails(updateDoc(P, { archiv: [] }), 'Archiv schrumpft nicht');
  await assertFails(deleteDoc(P), 'Projekt mit Archiv nicht löschen');
  await assertSucceeds(festSchreiben(db, 'buero-1', { id: 'pf1', titel: 'Bad', rechnung: reBeleg('RE-F-0004'), archiv: [{ rechnung: re, storno }] }, ['RE-F-0004']), 'neue Rechnung nach Storno');
});

await pruefe('R121: Abschläge und Gutschriften wachsen nur, neue mit Journal-Eintrag', async () => {
  const db = bergerDb('buero-1');
  const P = doc(db, 'bergerKi', 'gemeinsam', 'projekte', 'pf5');
  await assertSucceeds(setDoc(P, { id: 'pf5', titel: 'Neubau' }));
  await assertFails(updateDoc(P, { abschlaege: [reBeleg('AB-F-0001')] }), 'Abschlag ohne Journal');
  await assertSucceeds(festSchreiben(db, 'buero-1', { id: 'pf5', titel: 'Neubau', abschlaege: [reBeleg('AB-F-0001')] }, ['AB-F-0001']), 'Abschlag mit Journal');
  await assertFails(updateDoc(P, { abschlaege: [] }), 'Abschlag nicht entfernen');
  await assertFails(deleteDoc(P), 'Projekt mit Abschlag nicht löschen');
  await assertFails(updateDoc(P, { gutschriften: [reBeleg('GS-F-0001')] }), 'Gutschrift ohne Journal');
  await assertSucceeds(festSchreiben(db, 'buero-1', { id: 'pf5', titel: 'Neubau', abschlaege: [reBeleg('AB-F-0001')], gutschriften: [reBeleg('GS-F-0001')] }, ['GS-F-0001']), 'Gutschrift mit Journal');
  await assertSucceeds(updateDoc(P, { abschlaege: [{ ...reBeleg('AB-F-0001'), bezahlt: true }] }), 'Abschlag als bezahlt markieren');
});

const jEintrag = (uid, id, extra = {}) => ({ id, ereignis: 'versendet', nummer: 'RE-J-0001', belegArt: 'rechnung', projektId: 'pj', kundeId: 'k1', betrag: null, text: 'per E-Mail', name: 'Büro', uid, am: serverTimestamp(), ...extra });

await pruefe('R122: Belegjournal: nur anlegen mit eigenem Konto und Serverzeit, nicht ändern, löschen erst nach Frist', async () => {
  const db = bergerDb('buero-1');
  const J = (id) => doc(db, 'bergerKi', 'gemeinsam', 'journal', id);
  await assertSucceeds(setDoc(J('j1'), jEintrag('buero-1', 'j1')), 'Büro legt an');
  await assertSucceeds(getDoc(J('j1')), 'Büro liest');
  await assertFails(updateDoc(J('j1'), { text: 'anders' }), 'nicht ändern');
  await assertFails(setDoc(J('j1'), jEintrag('buero-1', 'j1', { text: 'neu' })), 'nicht überschreiben');
  await assertFails(deleteDoc(J('j1')), 'Büro löscht nicht');
  await assertFails(deleteDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'journal', 'j1')), 'Admin löscht nicht vor Ablauf der Frist');
  await assertFails(setDoc(J('j2'), jEintrag('admin-1', 'j2')), 'nicht im Namen anderer');
  await assertFails(setDoc(J('j2'), jEintrag('buero-1', 'j2', { am: new Date('2026-01-01') })), 'keine selbst gewählte Zeit');
  await assertFails(setDoc(J('j2'), jEintrag('buero-1', 'j2', { ereignis: 'veraendert' })), 'nur bekannte Ereignisse');
  await assertFails(setDoc(J('j2'), jEintrag('buero-1', 'j2', { extra: 1 })), 'keine Zusatzfelder');
  await assertFails(setDoc(J('j2'), jEintrag('buero-1', 'j3')), 'ID passt zum Dokument');
  await assertFails(setDoc(J('j2'), jEintrag('buero-1', 'j2', { text: 'x'.repeat(201) })), 'Text höchstens 200 Zeichen');
  await assertSucceeds(setDoc(J('j4'), jEintrag('buero-1', 'j4', { ereignis: 'teilzahlung', betrag: 120.5 })), 'Teilzahlung mit Betrag');
  await assertFails(getDoc(doc(bergerDb('b-admin'), 'bergerKi', 'gemeinsam', 'journal', 'j1')), 'fremder Betrieb liest nicht');
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKi', 'gemeinsam', 'journal', 'j5'), jEintrag('mitarbeiter-2', 'j5')), 'Mitarbeiter nicht');
});

await pruefe('R123: Belegjournal in derselben Transaktion wie die Rechnung', async () => {
  const db = bergerDb('buero-1');
  const b = writeBatch(db);
  b.set(doc(db, 'bergerKi', 'gemeinsam', 'projekte', 'pj9'), { id: 'pj9', titel: 'Küche', rechnung: reBeleg('RE-J-0009') });
  b.set(doc(db, 'bergerKi', 'gemeinsam', 'festschreibung', 'RE-J-0009'), festEintrag('buero-1', 'RE-J-0009', 'pj9'));
  b.set(doc(db, 'bergerKi', 'gemeinsam', 'journal', 'j9'), jEintrag('buero-1', 'j9', { ereignis: 'erstellt', nummer: 'RE-J-0009', projektId: 'pj9' }));
  await assertSucceeds(b.commit(), 'Projekt, Festschreibung und Journal zusammen');
});

await pruefe('R127: Normales Speichern: Beleg und Journal in einem Schreibvorgang (alles oder nichts)', async () => {
  const db = bergerDb('buero-1');
  const P = doc(db, 'bergerKi', 'gemeinsam', 'projekte', 'pj10');
  await assertSucceeds(setDoc(P, { id: 'pj10', titel: 'Bad' }));
  const ok = writeBatch(db);
  ok.set(P, { id: 'pj10', titel: 'Bad', angebot: { nummer: 'AN-J-0010', versendetAm: '2026-12-30' } });
  ok.set(doc(db, 'bergerKi', 'gemeinsam', 'journal', 'j10'), jEintrag('buero-1', 'j10', { nummer: 'AN-J-0010', belegArt: 'angebot', projektId: 'pj10' }));
  await assertSucceeds(ok.commit(), 'Projekt und Journal zusammen');
  // Ungültiger Journal-Eintrag: auch die Projektänderung wird nicht gespeichert
  const schlecht = writeBatch(db);
  schlecht.set(P, { id: 'pj10', titel: 'Bad geändert' });
  schlecht.set(doc(db, 'bergerKi', 'gemeinsam', 'journal', 'j11'), jEintrag('buero-1', 'j11', { ereignis: 'veraendert' }));
  await assertFails(schlecht.commit(), 'Stapel mit ungültigem Eintrag');
  const nachher = await getDoc(P);
  if (nachher.data().titel !== 'Bad') throw new Error('Projekt wurde trotz abgelehntem Stapel geändert');
});

await pruefe('R124: KI-Protokoll (Runde 32): nur Metadaten, nur Büro/Admin, nie ändern, löschen nur Admin', async () => {
  const db = bergerDb('buero-1');
  const K = (id) => doc(db, 'bergerKi', 'gemeinsam', 'kiprotokoll', id);
  const e = (id, extra = {}) => ({ id, am: '2026-12-28T10:00:00Z', aktion: 'Angebot kalkulieren', pfad: '/api/kalkulation', quellen: ['Beschreibung', '2 Fotos'], erfolg: true, dauerMs: 1200, rolle: 'buero', entwurf: true, ...extra });
  await assertSucceeds(setDoc(K('k1'), e('k1')), 'Büro legt an');
  await assertSucceeds(getDoc(K('k1')), 'Büro liest');
  await assertFails(updateDoc(K('k1'), { erfolg: false }), 'nicht ändern');
  await assertFails(setDoc(K('k2'), e('k2', { beschreibung: 'Frau Müller, Bad' })), 'keine Inhalte/Zusatzfelder');
  await assertFails(setDoc(K('k3'), e('k4')), 'ID passt zum Dokument');
  await assertFails(deleteDoc(K('k1')), 'Büro löscht nicht');
  await assertSucceeds(deleteDoc(doc(bergerDb('admin-1'), 'bergerKi', 'gemeinsam', 'kiprotokoll', 'k1')), 'Admin löscht (Aufbewahrung)');
  await assertFails(setDoc(doc(bergerDb('mitarbeiter-2'), 'bergerKi', 'gemeinsam', 'kiprotokoll', 'k5'), e('k5')), 'Mitarbeiter nicht');
  await assertFails(getDoc(doc(bergerDb('b-admin'), 'bergerKi', 'gemeinsam', 'kiprotokoll', 'k1')), 'fremder Betrieb liest nicht');
});

await pruefe('R125: Plattformverwaltung (Runde 35): nur Plattform-Admins, Betrieb meldet sich nur selbst an', async () => {
  await testEnv.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'plattformAdmins', 'padmin'), { seit: '2026-12-28' }));
  const B = (uid, id) => doc(bergerDb(uid), 'plattform', 'daten', 'betriebe', id);
  const m = (id, extra = {}) => ({ id, firmenname: 'Neu GmbH', email: 'a@b.de', tarif: 'solo', status: 'registriert', registriertAm: '2026-12-28', zahlung: 'keine', verlauf: [{ am: '2026-12-28', aktion: 'registriert' }], ...extra });
  await assertSucceeds(setDoc(B('neu-1', 'neu-1'), m('neu-1')), 'eigene Anmeldung');
  await assertSucceeds(getDoc(B('neu-1', 'neu-1')), 'eigenen Eintrag lesen');
  await assertFails(setDoc(B('neu-2', 'neu-x'), m('neu-x')), 'kein fremder Eintrag');
  await assertFails(setDoc(B('neu-3', 'neu-3'), m('neu-3', { status: 'aktiv' })), 'nicht selbst aktivieren');
  await assertFails(updateDoc(B('neu-1', 'neu-1'), { tarif: 'enterprise' }), 'nicht selbst ändern');
  await assertFails(getDocs(collection(bergerDb('neu-1'), 'plattform', 'daten', 'betriebe')), 'keine Liste');
  await assertSucceeds(getDocs(collection(bergerDb('padmin'), 'plattform', 'daten', 'betriebe')), 'Admin liest Liste');
  await assertSucceeds(setDoc(doc(bergerDb('padmin'), 'plattform', 'daten', 'einstellungen', 'tarife'), { werte: {} }), 'Admin pflegt Tarife');
  await assertFails(getDoc(doc(bergerDb('admin-1'), 'plattform', 'daten', 'einstellungen', 'tarife')), 'Betriebs-Admin liest keine Plattformdaten');
  await assertFails(setDoc(doc(bergerDb('padmin'), 'plattform', 'daten', 'geheim', 'x'), { a: 1 }), 'unbekannte Sammlung');
  await assertFails(getDoc(doc(bergerDb('padmin'), 'bergerKi', 'gemeinsam', 'kiprotokoll', 'k1')), 'Plattform-Admin liest keine Betriebsdaten');
  await assertFails(setDoc(doc(bergerDb('neu-1'), 'plattformAdmins', 'neu-1'), { seit: 'x' }), 'kein Selbst-Ernennen');
});

console.log(`\n--- Ergebnis: ${bestanden} bestanden, ${fehlgeschlagen} fehlgeschlagen ---`);
await testEnv.cleanup();
process.exit(fehlgeschlagen > 0 ? 1 : 0);
