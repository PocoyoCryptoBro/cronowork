import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const native = Capacitor.isNativePlatform();

/** Vibración háptica: 'in' entrada, 'pause' pausa/reanudar, 'out' salida, 'error' */
export async function haptic(kind: 'in' | 'pause' | 'out' | 'error' | 'tap') {
  try {
    if (native) {
      if (kind === 'in' || kind === 'out') await Haptics.notification({ type: NotificationType.Success });
      else if (kind === 'error') await Haptics.notification({ type: NotificationType.Error });
      else if (kind === 'pause') await Haptics.impact({ style: ImpactStyle.Medium });
      else await Haptics.impact({ style: ImpactStyle.Light });
    } else if ('vibrate' in navigator) {
      const pattern = kind === 'in' ? [60, 40, 60] : kind === 'out' ? [120] : kind === 'error' ? [40, 40, 40, 40, 40] : [30];
      navigator.vibrate(pattern);
    }
  } catch {
    /* el dispositivo no vibra */
  }
}

let notifPermission: boolean | null = null;

export async function ensureNotificationPermission(): Promise<boolean> {
  if (notifPermission !== null) return notifPermission;
  try {
    if (native) {
      let st = await LocalNotifications.checkPermissions();
      if (st.display !== 'granted') st = await LocalNotifications.requestPermissions();
      notifPermission = st.display === 'granted';
      if (notifPermission) {
        await LocalNotifications.createChannel({
          id: 'turnos',
          name: 'Turnos',
          description: 'Avisos de turnos nuevos o modificados',
          importance: 4,
          vibration: true,
        });
      }
    } else if ('Notification' in window) {
      if (Notification.permission === 'default') await Notification.requestPermission();
      notifPermission = Notification.permission === 'granted';
    } else {
      notifPermission = false;
    }
  } catch {
    notifPermission = false;
  }
  return notifPermission;
}

let notifId = Math.floor(Date.now() / 1000) % 100000;

export async function notify(title: string, body: string) {
  const ok = await ensureNotificationPermission();
  if (!ok) return;
  try {
    if (native) {
      await LocalNotifications.schedule({
        notifications: [{ id: ++notifId, title, body, channelId: 'turnos' }],
      });
    } else if (document.visibilityState !== 'visible') {
      new Notification(title, { body, icon: './icon.svg' });
    }
  } catch {
    /* ignorar */
  }
}

/** Exporta un CSV: en Android lo guarda y abre el menú Compartir; en web lo descarga */
export async function exportCsv(filename: string, content: string) {
  const withBom = '﻿' + content; // BOM para que Excel respete tildes y ñ
  if (native) {
    const res = await Filesystem.writeFile({
      path: filename,
      data: withBom,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({ title: filename, text: 'Exportación de CronoWork', url: res.uri, dialogTitle: 'Compartir CSV' });
    return;
  }
  const blob = new Blob([withBom], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
