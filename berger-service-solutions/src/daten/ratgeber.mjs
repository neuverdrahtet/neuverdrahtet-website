// Ratgeber-Artikel: Antworten auf häufige Kundenfragen (SEO und KI-Assistenten).
// Grundsatz: nur belastbare, allgemein gültige Aussagen mit Quelle bzw. klarer
// Einordnung; keine Rechtsberatung, keine Preis- oder Ergebnisversprechen.
// `stand` = Datum der letzten fachlichen Prüfung des Textes.

export const RATGEBER = [
  {
    slug: 'ratgeber-dguv-v3-pruefristen',
    titel: 'DGUV V3: Welche Prüffristen gelten?',
    title: 'DGUV V3 Prüffristen: Übersicht für Betriebe',
    description: 'Prüffristen nach DGUV Vorschrift 3: Richtwerte für ortsfeste Anlagen, ortsveränderliche Geräte und FI-Schutzschalter – und wer die Fristen festlegt.',
    kurz: 'Richtwerte für ortsfeste Anlagen, ortsveränderliche Geräte und FI-Schutzschalter – und warum am Ende die Gefährdungsbeurteilung entscheidet.',
    stand: '2026-12-08',
    leistungen: ['dguv-v3-pruefung', 'elektropruefung-din-vde'],
    intro: [
      'Wer Mitarbeiter beschäftigt, muss dafür sorgen, dass elektrische Anlagen und Geräte im Betrieb sicher sind. Die Unfallverhütungsvorschrift DGUV Vorschrift 3 verlangt deshalb regelmäßige Prüfungen. Eine feste, für alle Betriebe gleiche Frist schreibt sie aber nicht vor.',
      'Die Fristen legt der Arbeitgeber in seiner Gefährdungsbeurteilung fest (Betriebssicherheitsverordnung). Als Orientierung dienen die Richtwerte aus den Durchführungsanweisungen zur DGUV Vorschrift 3. Diese Richtwerte fassen wir hier zusammen.',
    ],
    abschnitte: [
      {
        h2: 'Ortsfeste Anlagen und Betriebsmittel',
        p: ['Zu den ortsfesten Anlagen gehören die fest installierte Elektrik eines Gebäudes, also Verteilungen, Leitungen, Steckdosen und fest angeschlossene Maschinen.'],
        tabelle: {
          kopf: ['Anlage', 'Richtwert', 'Prüfer'],
          zeilen: [
            ['Elektrische Anlagen und ortsfeste Betriebsmittel', '4 Jahre', 'Elektrofachkraft'],
            ['Anlagen in „Betriebsstätten, Räumen und Anlagen besonderer Art“ (z. B. Baderäume, Baustellen, feuchte Bereiche nach DIN VDE 0100 Gruppe 700)', '1 Jahr', 'Elektrofachkraft'],
            ['Schutzmaßnahmen mit Fehlerstrom-Schutzeinrichtungen in nichtstationären Anlagen', '1 Monat', 'Elektrofachkraft oder elektrotechnisch unterwiesene Person mit geeigneten Messgeräten'],
            ['FI-/RCD-Schutzschalter in stationären Anlagen (Prüftaste)', '6 Monate', 'Benutzer'],
            ['FI-/RCD-Schutzschalter in nichtstationären Anlagen (Prüftaste)', 'arbeitstäglich', 'Benutzer'],
          ],
        },
      },
      {
        h2: 'Ortsveränderliche Geräte',
        p: [
          'Ortsveränderlich sind Geräte, die während des Betriebs bewegt werden oder leicht an einen anderen Ort gebracht werden können, zum Beispiel Verlängerungsleitungen, Mehrfachsteckdosen, Kaffeemaschinen, Werkzeuge oder Laptops mit Netzteil.',
          'Der Richtwert liegt bei 6 Monaten, auf Baustellen bei 3 Monaten. Liegt die Fehlerquote bei den Prüfungen unter 2 Prozent, kann die Frist verlängert werden. Als Höchstwerte nennen die Durchführungsanweisungen:',
        ],
        liste: ['Baustellen, Fertigungsstätten, Werkstätten und ähnliche Bedingungen: höchstens 1 Jahr', 'Büros und ähnliche Bedingungen: höchstens 2 Jahre'],
        nach: 'Ein Büro mit wenig beanspruchten Geräten kommt deshalb oft mit einem längeren Intervall aus als eine Werkstatt, in der Werkzeuge täglich bewegt werden und Leitungen schneller verschleißen.',
      },
      {
        h2: 'Wer darf prüfen?',
        p: [
          'Prüfen darf eine Elektrofachkraft. Bei Verwendung geeigneter Mess- und Prüfgeräte darf auch eine elektrotechnisch unterwiesene Person prüfen, wenn eine Elektrofachkraft die Leitung und Aufsicht hat.',
          'Jede Prüfung wird dokumentiert: welches Gerät oder welcher Anlagenteil, welche Messwerte, welches Ergebnis. Bestandene Geräte erhalten in der Regel eine Prüfplakette mit dem nächsten Prüftermin.',
        ],
      },
      {
        h2: 'So gehen Sie praktisch vor',
        liste: [
          'Geräte und Anlagenteile erfassen: Wie viele Geräte gibt es, wo stehen sie, wie stark werden sie beansprucht?',
          'Fristen in der Gefährdungsbeurteilung festlegen und begründen. Die Richtwerte oben sind dafür ein Ausgangspunkt.',
          'Prüfung beauftragen und Protokolle aufbewahren. Die Unterlagen sind bei Rückfragen der Berufsgenossenschaft oder Versicherung wichtig.',
          'Mängel beheben lassen und den nächsten Termin vormerken.',
        ],
      },
    ],
    faq: [
      ['Gilt die DGUV V3 auch für kleine Betriebe?', 'Ja. Sobald Beschäftigte elektrische Anlagen oder Geräte nutzen, gilt die Prüfpflicht unabhängig von der Betriebsgröße. Nur die Fristen können je nach Beanspruchung unterschiedlich ausfallen.'],
      ['Muss ein neues Gerät sofort geprüft werden?', 'Neue Geräte gelten als geprüft, wenn der Hersteller bestätigt, dass sie den elektrotechnischen Regeln entsprechen. Ab der Inbetriebnahme läuft dann die im Betrieb festgelegte Frist.'],
      ['Sind die Fristen gesetzlich festgeschrieben?', 'Nein. Die Zahlen sind Richtwerte aus den Durchführungsanweisungen. Verbindlich ist die Frist, die der Arbeitgeber in der Gefährdungsbeurteilung festlegt und begründet.'],
    ],
    quellen: ['DGUV Vorschrift 3 „Elektrische Anlagen und Betriebsmittel“ mit Durchführungsanweisungen (Tabellen 1A und 1B)', 'Betriebssicherheitsverordnung (BetrSichV) § 3 und § 14', 'DIN VDE 0105-100 und DIN VDE 0701-0702'],
  },
  {
    slug: 'ratgeber-elektropruefung-vermieter',
    titel: 'Elektroprüfung für Vermieter: Pflicht oder Empfehlung?',
    title: 'Elektroprüfung für Vermieter: Pflicht oder Empfehlung?',
    description: 'Müssen Vermieter die Elektrik ihrer Mietwohnung regelmäßig prüfen lassen? Was der BGH sagt, wann eine Prüfung sinnvoll ist und was sie Ihnen bringt.',
    kurz: 'Was die Rechtsprechung zur Prüfpflicht sagt, wann eine Prüfung trotzdem sinnvoll ist und was Sie als Vermieter davon haben.',
    stand: '2026-12-08',
    leistungen: ['elektropruefung-din-vde', 'elektrosanierung', 'renovierung-mieterwechsel'],
    intro: [
      'Viele Vermieter fragen sich, ob sie die Elektroinstallation ihrer Mietwohnung regelmäßig prüfen lassen müssen. Die kurze Antwort: Eine allgemeine gesetzliche Pflicht zu wiederkehrenden Prüfungen gibt es für private Vermieter nicht. Trotzdem gibt es gute Gründe und klare Anlässe für eine Prüfung.',
    ],
    abschnitte: [
      {
        h2: 'Was die Rechtsprechung sagt',
        p: [
          'Der Bundesgerichtshof hat 2008 entschieden, dass ein Vermieter ohne konkreten Anlass nicht verpflichtet ist, die Elektroleitungen und -geräte einer Mietwohnung regelmäßig durch einen Fachmann überprüfen zu lassen (Urteil vom 15.10.2008, Az. VIII ZR 321/07).',
          'Das heißt aber nicht, dass Vermieter sich um die Elektrik nicht kümmern müssen. Sie müssen die Wohnung in einem sicheren, vertragsgemäßen Zustand halten. Gibt es Hinweise auf Mängel, etwa auslösende Sicherungen, verschmorte Steckdosen oder Beschwerden von Mietern, muss der Vermieter handeln.',
        ],
      },
      {
        h2: 'Wann eine Prüfung sinnvoll ist',
        liste: [
          'beim Mieterwechsel, solange die Wohnung leer ist und ohne Terminabsprache geprüft werden kann',
          'bei älteren Installationen, etwa ohne FI-Schutzschalter oder mit alten Leitungen',
          'nach Hinweisen von Mietern auf Störungen oder Schäden',
          'vor und nach Renovierungen oder Umbauten',
          'bei Gemeinschaftsflächen wie Treppenhaus, Keller und Waschküche, die der Vermieter selbst verantwortet',
          'wenn Räume gewerblich vermietet werden: Dann muss der gewerbliche Mieter als Arbeitgeber seine Geräte nach DGUV V3 prüfen lassen, die Gebäudeinstallation betrifft aber weiterhin den Eigentümer',
        ],
      },
      {
        h2: 'Was eine Prüfung umfasst',
        p: [
          'Bei einer Wiederholungsprüfung nach DIN VDE 0105-100 sieht sich eine Elektrofachkraft die Anlage an und misst unter anderem Isolationswiderstand, Schutzleiter und die Auslösung der FI-Schutzschalter. Das Ergebnis wird in einem Prüfprotokoll festgehalten, Mängel werden benannt.',
          'Für Sie als Vermieter ist dieses Protokoll ein Nachweis, dass Sie sich um die Sicherheit gekümmert haben. Viele Versicherer und Hausverwaltungen fragen bei Schäden genau danach.',
        ],
      },
      {
        h2: 'Unsere Empfehlung',
        p: ['Planen Sie die Prüfung beim Mieterwechsel ein. Dann lassen sich Mängel direkt beheben, bevor der neue Mieter einzieht, und Prüfung, Reparatur und Renovierung können in einem Ablauf erledigt werden.'],
      },
    ],
    faq: [
      ['Muss ich als Vermieter eine Elektroprüfung machen lassen?', 'Eine allgemeine Pflicht zu regelmäßigen Prüfungen ohne Anlass gibt es für private Vermieter nach der Rechtsprechung des BGH nicht. Bei Hinweisen auf Mängel müssen Sie aber handeln.'],
      ['Wer zahlt die Elektroprüfung?', 'Ob Kosten einer regelmäßigen Prüfung als Betriebskosten umgelegt werden können, hängt vom Mietvertrag und der Rechtsprechung ab. Lassen Sie das im Einzelfall prüfen, zum Beispiel bei Ihrem Haus- und Grundbesitzerverein.'],
      ['Wie lange dauert eine Prüfung in einer Wohnung?', 'Das hängt von Größe und Zustand der Anlage ab. Eine durchschnittliche Wohnung ist meist an einem Termin erledigt.'],
    ],
    quellen: ['BGH, Urteil vom 15.10.2008, VIII ZR 321/07', 'DIN VDE 0105-100 (Betrieb von elektrischen Anlagen, Wiederholungsprüfungen)'],
    hinweis: 'Dieser Artikel gibt einen allgemeinen Überblick und ersetzt keine Rechtsberatung.',
  },
  {
    slug: 'ratgeber-wohnungsuebergabe-checkliste',
    titel: 'Wohnungsübergabe beim Mieterwechsel: Checkliste für Vermieter',
    title: 'Wohnungsübergabe beim Mieterwechsel: Checkliste',
    description: 'Checkliste für die Wohnungsübergabe beim Mieterwechsel: Protokoll, Zählerstände, Schlüssel, Rauchmelder, Elektrik und Renovierung – Schritt für Schritt.',
    kurz: 'Protokoll, Zählerstände, Schlüssel, Rauchmelder und Elektrik – was Sie bei Auszug und Einzug prüfen und festhalten sollten.',
    stand: '2026-12-08',
    leistungen: ['wohnungsuebergabe-mieterwechsel', 'renovierung-mieterwechsel', 'elektropruefung-din-vde'],
    intro: [
      'Zwischen Auszug und Einzug entscheidet sich, wie lange eine Wohnung leer steht und ob es später Streit gibt. Mit einer festen Reihenfolge behalten Sie den Überblick. Diese Checkliste fasst zusammen, was sich in der Praxis bewährt hat.',
    ],
    abschnitte: [
      {
        h2: 'Vor dem Auszug',
        liste: [
          'Vorabbegehung mit dem ausziehenden Mieter vereinbaren: Was muss vor der Rückgabe noch erledigt werden?',
          'Mietvertrag prüfen: Was ist zu Schönheitsreparaturen und Rückbau vereinbart? Die Rechtslage dazu ist kompliziert. Lassen Sie unklare Klauseln im Zweifel prüfen.',
          'Termin für die Übergabe festlegen, am besten bei Tageslicht.',
        ],
      },
      {
        h2: 'Bei der Übergabe',
        liste: [
          'Übergabeprotokoll Raum für Raum ausfüllen und von beiden Seiten unterschreiben lassen.',
          'Schäden mit Datum fotografieren und im Protokoll beschreiben.',
          'Zählerstände für Strom, Gas, Wasser und Heizung ablesen und fotografieren.',
          'Alle Schlüssel zählen und im Protokoll vermerken, auch Keller-, Briefkasten- und Garagenschlüssel.',
          'Rauchwarnmelder prüfen: In Nordrhein-Westfalen müssen Schlafräume, Kinderzimmer und Flure, die zu Aufenthaltsräumen führen, einen Rauchwarnmelder haben.',
          'Neue Anschrift des ausziehenden Mieters notieren, zum Beispiel für die Nebenkostenabrechnung.',
        ],
      },
      {
        h2: 'Zwischen Auszug und Einzug',
        liste: [
          'Elektrik prüfen lassen, solange die Wohnung leer ist. Steckdosen, Schalter und FI-Schutzschalter lassen sich so ohne Möbel und ohne Terminabsprache prüfen.',
          'Reparaturen und Renovierung in sinnvoller Reihenfolge planen: erst Räumung und Rückbau, dann Elektro und Trockenbau, danach Maler und zum Schluss der Boden.',
          'Grundreinigung nach den Arbeiten einplanen.',
          'Fotos vom fertigen Zustand für das Einzugsprotokoll machen.',
        ],
      },
      {
        h2: 'Beim Einzug',
        liste: [
          'Einzugsprotokoll mit dem neuen Mieter erstellen, mit Fotos und Zählerständen.',
          'Schlüsselübergabe quittieren lassen.',
          'Hinweise zu Heizung, Lüftung und Rauchwarnmeldern geben.',
        ],
      },
      {
        h2: 'Alles aus einer Hand',
        p: ['Übergabe, Elektroprüfung, Renovierung und Reinigung übernehmen wir in einem Ablauf. Ist die Wohnung noch nicht leer, räumen wir sie auf Wunsch vorher als Zusatzleistung. So haben Sie einen Ansprechpartner und einen Termin weniger zu koordinieren.'],
      },
    ],
    faq: [
      ['Muss das Übergabeprotokoll unterschrieben werden?', 'Gesetzlich vorgeschrieben ist es nicht. Ein von beiden Seiten unterschriebenes Protokoll ist aber das wichtigste Beweismittel, wenn es später Streit über Schäden oder die Kaution gibt.'],
      ['Wer ist in NRW für Rauchwarnmelder zuständig?', 'Für den Einbau sind die Eigentümer verantwortlich. Die Sicherstellung der Betriebsbereitschaft liegt nach der Landesbauordnung grundsätzlich bei den unmittelbaren Besitzern, also meist den Mietern, es sei denn, der Eigentümer übernimmt diese Aufgabe selbst.'],
    ],
    quellen: ['Landesbauordnung NRW (BauO NRW 2018) § 47 Abs. 3 zu Rauchwarnmeldern'],
    hinweis: 'Dieser Artikel gibt einen allgemeinen Überblick und ersetzt keine Rechtsberatung.',
  },
  {
    slug: 'ratgeber-vinyl-laminat-parkett',
    titel: 'Vinyl, Laminat oder Parkett? Bodenbeläge im Vergleich',
    title: 'Vinyl, Laminat oder Parkett? Bodenbeläge im Vergleich',
    description: 'Vinyl, Laminat oder Parkett: Unterschiede bei Feuchtigkeit, Haltbarkeit, Pflege, Fußbodenheizung und Renovierbarkeit – mit Empfehlung je Raum.',
    kurz: 'Unterschiede bei Feuchtigkeit, Haltbarkeit, Pflege und Fußbodenheizung – und welcher Boden in welchen Raum passt.',
    stand: '2026-12-08',
    leistungen: ['bodenlegearbeiten', 'vinyl-designboden-verlegen', 'laminat-verlegen', 'parkett-verlegen'],
    intro: [
      'Der richtige Bodenbelag hängt davon ab, wie ein Raum genutzt wird. Ein Flur mit Straßenschuhen braucht etwas anderes als ein Schlafzimmer, ein Bad etwas anderes als ein Wohnzimmer. Hier vergleichen wir die drei häufigsten Beläge.',
    ],
    abschnitte: [
      {
        h2: 'Die Beläge im Überblick',
        tabelle: {
          kopf: ['', 'Vinyl / Designboden', 'Laminat', 'Parkett'],
          zeilen: [
            ['Aufbau', 'Kunststoffbelag, als Klick- oder Klebevariante', 'Holzwerkstoffplatte mit bedruckter, harter Deckschicht', 'Echtholz-Nutzschicht auf einem Trägermaterial'],
            ['Feuchtigkeit', 'Je nach Produkt für Bad und Küche geeignet', 'Empfindlich an Fugen, meist nicht für Nassräume', 'Empfindlich, nicht für Nassräume'],
            ['Gehgefühl', 'Fußwarm, leise', 'Härter, ohne Dämmung hallig', 'Warm und natürlich'],
            ['Renovierbarkeit', 'Nicht abschleifbar, Austausch einzelner Dielen möglich', 'Nicht abschleifbar', 'Je nach Nutzschicht ein- oder mehrmals abschleifbar'],
            ['Fußbodenheizung', 'Häufig geeignet', 'Häufig geeignet', 'Häufig geeignet'],
          ],
        },
        nach: 'Ob ein Boden für Fußbodenheizung oder Feuchträume geeignet ist, steht in den Herstellerangaben des jeweiligen Produkts. Daran richten wir uns bei der Verlegung.',
      },
      {
        h2: 'Welcher Boden für welchen Raum?',
        liste: [
          'Bad und Küche: Vinyl mit Freigabe des Herstellers für Feuchträume, alternativ Fliesen',
          'Flur und Eingangsbereich: strapazierfähiges Vinyl oder Laminat mit hoher Nutzungsklasse',
          'Wohn- und Schlafzimmer: Parkett für ein natürliches Raumgefühl, Vinyl für ein leises, fußwarmes Gehgefühl',
          'Mietwohnung: robustes Vinyl oder Laminat, das bei Bedarf schnell ausgetauscht werden kann',
        ],
      },
      {
        h2: 'Was oft unterschätzt wird: der Untergrund',
        p: [
          'Jeder Boden ist nur so gut wie sein Untergrund. Unebenheiten, Restfeuchte im Estrich oder fehlende Trittschalldämmung zeigen sich später als knarzende Dielen, offene Fugen oder hohle Stellen.',
          'Deshalb prüfen wir vor jeder Verlegung Ebenheit und Feuchtigkeit des Untergrunds und gleichen ihn bei Bedarf aus. Das gehört in jedes Angebot.',
        ],
      },
    ],
    faq: [
      ['Kann man Vinyl auf alte Fliesen legen?', 'Oft ja, wenn die Fliesen fest sitzen und der Untergrund eben ist. Breite Fugen müssen je nach Produkt vorher gespachtelt werden. Das prüfen wir vor Ort.'],
      ['Was ist langlebiger, Laminat oder Vinyl?', 'Beide halten bei richtiger Auswahl und Verlegung viele Jahre. Entscheidend sind die Nutzungsklasse und die Qualität der Deckschicht, nicht allein die Belagsart.'],
    ],
    quellen: ['Herstellerangaben der jeweiligen Produkte (Feuchtraum- und Fußbodenheizungseignung)'],
  },
];
