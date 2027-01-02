# fields-measure

Στρέμμα: εφαρμογή για μέτρηση χωραφιών.

![Μέτρηση στον χάρτη](docs/screenshot.png)

- `stremma.apk`: η εφαρμογή για Android 8 και νεότερα. Παράγεται από το χτίσιμο και δεν είναι στο git.
- `www/`: όλος ο κώδικας (χάρτης, υπολογισμοί, οθόνες). Τρέχει και σαν web app (PWA) από οποιοδήποτε https hosting, π.χ. σε iPhone. Με GitHub Pages (main, / root) ανοίγει στο https://tommyxri1830.github.io/fields-measure/. Σε κάθε αλλαγή του `www/` αύξησε τον αριθμό στο `sw.js`, αλλιώς τα κινητά κρατούν την παλιά έκδοση.
- `android/`: το κέλυφος Android. Χτίσιμο: `KEYSTORE_PASS=… bash android/build.sh`.
- `android/stremma.keystore`: το κλειδί υπογραφής, που δεν είναι στο git. Βάλε το δικό σου αντίγραφο εκεί πριν το χτίσιμο. Χωρίς αυτό δεν γίνεται ενημέρωση πάνω στην εγκατεστημένη εφαρμογή. Μην το δημοσιεύσεις.

Χάρτες: Esri World Imagery, OpenStreetMap. Αναζήτηση: Nominatim. Για δημόσια ή εμπορική διάθεση χρειάζεται έλεγχος των όρων τους ή δικός σου πάροχος χαρτών.
Ποικιλίες ελιάς και αμπέλου: οι πηγές γράφονται στην αρχή του `www/varieties.js`. Τα στοιχεία από τη Wikipedia είναι CC BY-SA 4.0.
Βιβλιοθήκες: Leaflet (BSD-2), GeographicLib (MIT).
