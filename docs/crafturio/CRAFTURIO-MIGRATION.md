# Crafturio – Migrationen

## 25a Mandantentrennung

- **Datenmigration: keine.** Alle vorhandenen Konten, Einladungen, Links
  und Bestände gelten weiter als Ursprungsbetrieb `gemeinsam`.
- **Neu geschriebene Links** bekommen das Feld `mandant`. Das stört alte
  Kundenseiten nicht.
- **Rückfall:** die vorige `firestore.rules` erneut veröffentlichen. Die
  App-Änderung ist rückwärtskompatibel, weil das Feld `mandant` bei den
  alten Regeln nicht geprüft wird.
- **Einführung:** Regeln und App zusammen ausliefern. Wer eine alte App im
  Cache hat, legt Links ohne `mandant` an. Im Ursprungsbetrieb ist das
  erlaubt.
