# Crafturio – Google dauerhaft verbinden (Einrichtung)

Ohne diese Einrichtung fragt Google jede Stunde neu nach („Mit Google
verbinden“). Mit ihr bestätigt jedes Büro-Konto einmal, danach bleiben Gmail
und Kalender verbunden – auch nach einem Neustart und auf weiteren Geräten.

## 1. Google Cloud Console (Projekt mit der bestehenden OAuth-Client-ID)

1. **APIs & Dienste → Anmeldedaten**: den bestehenden OAuth-Client vom Typ
   „Webanwendung“ öffnen, den die App schon nutzt (Google-Client-ID unter
   Benutzer & Rollen → Verbindungen bzw. in Werkora).
   - „Autorisierte JavaScript-Quellen“: `https://neuverdrahtet.com` (und
     `https://www.neuverdrahtet.com`, falls genutzt) – ist meist schon da.
   - Eine Weiterleitungs-URI ist nicht nötig (die App nutzt das
     Google-Fenster mit `postmessage`).
   - **Clientschlüssel (Client Secret)** kopieren.
2. **OAuth-Zustimmungsbildschirm**:
   - Google-Workspace-Konto: Nutzertyp **Intern** – dann gilt die Freigabe
     ohne Ablauf und ohne Prüfung durch Google.
   - Privates Gmail-Konto: Steht die App auf „Testen“, **löscht Google die
     Dauer-Freigabe nach 7 Tagen**. Für dauerhaft muss sie auf „In
     Produktion“ stehen; für `gmail.modify` verlangt Google dann eine
     Überprüfung der App. Das kann nur der Inhaber des Google-Projekts
     beantragen.
   - Bereiche: `gmail.send`, `gmail.modify`, `calendar.events`.

## 2. Cloudflare Worker (neuverdrahtet-Worker)

Im Ordner `cloudflare-worker/`:

```
wrangler secret put BERGER_KI_GOOGLE_CLIENT_SECRET      # Clientschlüssel aus Schritt 1
wrangler secret put BERGER_KI_GOOGLE_TOKEN_SCHLUESSEL   # zufällige 32 Byte, z. B. aus: openssl rand -base64 32
```

Und als normale Variable (Dashboard → Worker → Einstellungen → Variablen,
oder `[vars]` in `wrangler.toml`):

```
BERGER_KI_GOOGLE_CLIENT_ID = "<Client-ID aus Schritt 1>.apps.googleusercontent.com"
```

Den Verschlüsselungsschlüssel nicht mehr ändern, solange Verbindungen
bestehen – sonst muss sich jedes Konto neu verbinden.

## 3. In der App

Einstellungen → E-Mail (Firmendaten): **„Dauerhaft mit Google verbinden“**
erscheint, sobald der Server eingerichtet ist. Einmal tippen und bei Google
bestätigen. Danach steht dort „✓ Dauerhaft mit Google verbunden“.

Sagt Google „keine Dauer-Freigabe“: Unter myaccount.google.com → Sicherheit →
Drittanbieter-Zugriff den Zugriff für die App entfernen und erneut
dauerhaft verbinden (Google schickt die Dauer-Freigabe nur bei der ersten
Zustimmung).

## Was wo liegt

- Dauer-Freigabe: nur beim Server, verschlüsselt, `bergerKiIntern/<betrieb>/google/<uid>`
  (für keine App lesbar).
- Stunden-Freigabe: im Browser (wie bisher), beim Abmelden gelöscht.
- Trennen in der App: widerruft bei Google und löscht beim Server.

Stand der Prüfung: Server-Tests mit nachgestelltem Google (B15), Regeltest
R89, Unit-Tests der App. **Mit einem echten Google-Konto noch nicht
geprüft** – das geht erst nach Schritt 1 und 2.
