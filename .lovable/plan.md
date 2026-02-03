

# Plisio als Alternative zu Tatum - Vollständige Analyse

## Zusammenfassung

Plisio ist grundsätzlich **geeignet** als Ersatz für Tatum, allerdings mit einem **fundamental anderen Architektur-Ansatz**. Die Migration erfordert strukturelle Änderungen an deinem aktuellen System.

---

## Aktuelle Tatum-Architektur (Self-Custody)

Dein aktuelles System basiert auf einem **Self-Custody-Modell**:

```text
+------------------+     +-------------------+     +------------------+
|     Frontend     | --> | Edge Functions    | --> | Tatum API        |
|  (CryptoDeposit) |     | (Deno/Supabase)   |     | (Wallet-Gen)     |
+------------------+     +-------------------+     +------------------+
                               |
                               v
                   +------------------------+
                   | Supabase DB            |
                   | - deposit_addresses    |
                   | - admin_fee_addresses  |
                   | - withdrawal_requests  |
                   +------------------------+
```

**Kernmerkmale deines aktuellen Systems:**

| Funktion | Tatum-Ansatz |
|----------|--------------|
| Adress-Generierung | Generiert echte Wallets mit Private Keys (BIP39 Mnemonic) |
| Key-Speicherung | AES-GCM verschlüsselt in `deposit_addresses.private_key_encrypted` |
| Deposit-Erkennung | Polling via Cron (alle 2 Min.) - `monitor-deposits` |
| Konsolidierung | Sweep-Funktion transferiert zu Pool-Adresse (stündlich) |
| Auszahlungen | Direktes Signieren mit Private Key und Broadcast via Tatum |
| Pool-Management | Eigene `admin_fee_addresses` mit echten BTC/LTC auf Blockchain |

---

## Plisio-Architektur (Custodial/White-Label)

Plisio bietet ein **Custodial White-Label-Modell**:

```text
+------------------+     +-------------------+     +------------------+
|     Frontend     | --> | Edge Functions    | --> | Plisio API       |
|  (CryptoDeposit) |     | (Deno/Supabase)   |     | (White-Label)    |
+------------------+     +-------------------+     +------------------+
                               |                          |
                               v                          v
                   +------------------------+    +------------------+
                   | Supabase DB            |    | Plisio Wallet    |
                   | - deposit_addresses    |    | (Custodial)      |
                   | (vereinfacht)          |    +------------------+
                   +------------------------+
```

**Plisio-Funktionsweise:**

| Funktion | Plisio-Ansatz |
|----------|---------------|
| Adress-Generierung | Generiert Adressen ohne Private Keys - Plisio hält die Keys |
| Key-Speicherung | NICHT nötig - Plisio verwaltet alles |
| Deposit-Erkennung | **Webhooks/Callbacks** - Plisio sendet POST an deine URL |
| Konsolidierung | NICHT nötig - Geld landet direkt im Plisio-Konto |
| Auszahlungen | API-Call an Plisio - sie führen die TX aus |
| Pool-Management | Plisio-Dashboard zeigt Balance pro Währung |

---

## Detaillierter Vergleich

### Vorteile von Plisio

1. **Kein Rate-Limit-Problem** - Keine Credit-basierten Limits wie bei Tatum
2. **Keine Private Key Verwaltung** - Weniger Sicherheitsrisiko für dich
3. **Automatische Konsolidierung** - Kein `sweep-deposits` Cron nötig
4. **Webhook-basiert** - Schnellere Deposit-Erkennung (sofort statt alle 2 Min.)
5. **Einfacheres Setup** - Nur ein API-Key nötig

### Nachteile von Plisio

1. **Custodial** - Du hast KEINE Kontrolle über die Private Keys
2. **Abhängigkeit** - Wenn Plisio offline ist oder Konto sperrt, kein Zugriff auf Funds
3. **White-Label Pflicht** - Deposit-Adressen erfordern White-Label Plan
4. **Weniger Flexibilität** - Kein direkter Zugriff auf UTXOs/Blockchain-Daten

---

## Technische Migration

### Betroffene Edge Functions

| Funktion | Aktion |
|----------|--------|
| `generate-deposit-address` | **Umschreiben** - Plisio `/deposit/new` API statt Wallet-Gen |
| `monitor-deposits` | **Ersetzen** durch Webhook-Handler |
| `sweep-deposits` | **Entfernen** - nicht mehr nötig |
| `process-tatum-withdrawal` | **Umschreiben** - Plisio `/operations/withdraw` API |
| `manual-admin-withdrawal` | **Umschreiben** - Plisio Withdrawal API |
| `withdraw-admin-fees` | **Anpassen** - Plisio API verwenden |

### Datenbank-Änderungen

```text
deposit_addresses:
  - ENTFERNEN: private_key_encrypted (nicht mehr nötig)
  - ENTFERNEN: swept_at, sweep_tx_hash, swept_amount (kein Sweep)
  - HINZUFUGEN: plisio_uid (Plisio User-ID Mapping)

admin_fee_addresses:
  - ENTFERNEN: private_key_encrypted
  - ANPASSEN: balance wird aus Plisio API geholt
```

### Neue Webhook Edge Function

```text
supabase/functions/plisio-webhook/index.ts
  - Empfängt POST Callbacks von Plisio
  - Verifiziert verify_hash (HMAC SHA1)
  - Aktualisiert deposit_addresses Status
  - Schreibt user balance gut
```

---

## Plisio API Übersicht

### Deposit erstellen (White-Label)

```text
GET https://plisio.net/api/v1/shops/deposit/new
  ?api_key=SECRET_KEY
  &psys_cid=BTC  (oder LTC)
  &uid=USER-12345  (deine interne User-ID)

Response:
{
  "status": "success",
  "data": {
    "uid": "USER-12345",
    "hash": "bc1q...",  // <-- Die Deposit-Adresse
    "psys_cid": "BTC"
  }
}
```

### Withdrawal (Auszahlung)

```text
GET https://api.plisio.net/api/v1/operations/withdraw
  ?currency=BTC
  &type=cash_out
  &to=ZIEL_ADRESSE
  &amount=0.002
  &api_key=SECRET_KEY

Response:
{
  "status": "success",
  "data": {
    "status": "completed",
    "tx_url": "https://...",
    "amount": "0.00200000"
  }
}
```

### Callback (Webhook bei Einzahlung)

Plisio sendet automatisch einen POST an deine Status-URL:

```text
{
  "ipn_type": "pay_in",
  "status": "completed",
  "deposit_uid": "USER-12345",
  "amount": "0.05",
  "currency": "BTC",
  "confirmations": "3",
  "wallet_hash": "bc1q...",
  "verify_hash": "f935032c5f..."  // HMAC Signatur
}
```

---

## Geschätzter Aufwand

| Phase | Beschreibung | Aufwand |
|-------|--------------|---------|
| 1 | Plisio Account erstellen + White-Label aktivieren | 30 Min |
| 2 | Webhook Edge Function erstellen | 2-3 Std |
| 3 | `generate-deposit-address` umschreiben | 1-2 Std |
| 4 | `process-tatum-withdrawal` umschreiben | 1-2 Std |
| 5 | Frontend CryptoDepositNew anpassen | 1 Std |
| 6 | Alte Sweep-Logik entfernen | 30 Min |
| 7 | Datenbank-Migration | 30 Min |
| 8 | Testing aller Flows | 2-3 Std |
| **Gesamt** | | **8-12 Stunden** |

---

## Empfehlung

**Plisio ist eine gute Alternative**, wenn:
- Du keine Kontrolle über Private Keys brauchst
- Du Plisio als vertrauenswürdigen Custodian akzeptierst
- Du das Webhook-System implementieren kannst

**Bleibe bei Tatum**, wenn:
- Du Self-Custody bevorzugst (eigene Keys)
- Du nur Credits nachkaufen musst (Upgrade auf bezahlten Plan)
- Du volle Kontrolle über Pool-Management behalten willst

---

## Nächste Schritte (falls gewünscht)

1. Plisio Account erstellen und White-Label aktivieren
2. `PLISIO_API_KEY` als Secret in Supabase hinterlegen
3. Webhook Edge Function `plisio-webhook` erstellen
4. `generate-deposit-address` auf Plisio API umstellen
5. `process-tatum-withdrawal` auf Plisio umstellen
6. Testing mit kleinen Beträgen

Möchtest du, dass ich mit der Migration zu Plisio beginne?

