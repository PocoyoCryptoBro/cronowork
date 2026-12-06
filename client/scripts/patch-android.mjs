// Ajusta android/app/src/main/AndroidManifest.xml después de `npx cap add android`:
//  - usesCleartextTraffic="true"  -> permite http://IP-local:puerto y Tailscale sin HTTPS
//  - POST_NOTIFICATIONS            -> notificaciones en Android 13+
//  - VIBRATE                       -> vibración háptica
import fs from 'node:fs';
import path from 'node:path';

const file = path.resolve('android/app/src/main/AndroidManifest.xml');
if (!fs.existsSync(file)) {
  console.error('No existe', file, '-> ejecuta antes: npx cap add android');
  process.exit(1);
}

let xml = fs.readFileSync(file, 'utf8');

if (!xml.includes('android:usesCleartextTraffic')) {
  xml = xml.replace('<application', '<application\n        android:usesCleartextTraffic="true"');
}

const perms = ['android.permission.POST_NOTIFICATIONS', 'android.permission.VIBRATE', 'android.permission.INTERNET'];
for (const p of perms) {
  if (!xml.includes(`"${p}"`)) {
    xml = xml.replace('</manifest>', `    <uses-permission android:name="${p}" />\n</manifest>`);
  }
}

fs.writeFileSync(file, xml);
console.log('AndroidManifest.xml actualizado (cleartext + permisos).');
