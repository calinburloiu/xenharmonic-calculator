import type { CapacitorConfig } from '@capacitor/cli';

export default {
  appId: 'org.calinburloiu.xenharmoniccalculator',
  appName: 'Xenharmonic Calculator',
  webDir: 'dist/native',
  zoomEnabled: true, // otherwise text can't be enlarged (GEN-1)
} satisfies CapacitorConfig;
