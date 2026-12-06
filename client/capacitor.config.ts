import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cronowork.app',
  appName: 'CronoWork',
  webDir: 'dist',
  server: {
    // 'http' permite llamar tanto a http://192.168.1.X:3000 como a https://dominio
    // sin bloqueos de "mixed content" dentro del WebView.
    androidScheme: 'http',
    cleartext: true,
    allowNavigation: ['*'],
  },
  android: {
    allowMixedContent: true,
  },
  plugins: {
    LocalNotifications: {
      iconColor: '#1d5ef1',
    },
  },
};

export default config;
