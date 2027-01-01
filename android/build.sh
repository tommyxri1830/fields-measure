#!/bin/bash
# Χτίζει το stremma.apk. Ubuntu: apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java default-jdk-headless
set -euo pipefail
cd "$(dirname "$0")"; B=$(mktemp -d); trap 'rm -rf "$B"' EXIT
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
mkdir -p "$B/c" "$B/assets"; cp -r ../www "$B/assets/"; rm -f "$B/assets/www/sw.js"
javac -Xlint:-options -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR" -d "$B/c" src/gr/stremma/app/*.java
dalvik-exchange --dex --min-sdk-version=26 --output="$B/classes.dex" "$B/c"
aapt package -f -M AndroidManifest.xml -S res -A "$B/assets" -I "$JAR" -F "$B/a.apk"
(cd "$B" && aapt add a.apk classes.dex >/dev/null)
zipalign -f 4 "$B/a.apk" "$B/b.apk"
# Το ίδιο κλειδί χρειάζεται για κάθε ενημέρωση. Το κλειδί και ο κωδικός του μένουν εκτός git.
: "${KEYSTORE_PASS:?Όρισε το KEYSTORE_PASS (κωδικός του stremma.keystore)}"; export KEYSTORE_PASS
if [ ! -f stremma.keystore ]; then
  echo "Δεν υπάρχει stremma.keystore: φτιάχνεται νέο κλειδί, που δεν μπορεί να ενημερώσει ήδη εγκατεστημένη εφαρμογή." >&2
  keytool -genkeypair -keystore stremma.keystore -storepass:env KEYSTORE_PASS -alias k -keyalg RSA -keysize 3072 -validity 10000 -dname CN=Stremma
fi
apksigner sign --ks stremma.keystore --ks-pass env:KEYSTORE_PASS --out ../stremma.apk "$B/b.apk"
rm -f ../stremma.apk.idsig; apksigner verify -v --min-sdk-version 26 ../stremma.apk | head -5; ls -l ../stremma.apk
