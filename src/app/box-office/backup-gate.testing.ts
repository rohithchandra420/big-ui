import { BehaviorSubject } from 'rxjs';
import { BackupGateService } from './backup-gate.service';

/**
 * PWA Phase 4: a BackupGateService stand-in for specs of pages that show the
 * backup gate (Registration, Booking Found, the attendee list). Not a backup
 * phone, no backup phones on, nothing saved.
 */
export function backupGateStub(overrides: Record<string, unknown> = {}) {
  return {
    state$: new BehaviorSubject<any>(null),
    bands$: new BehaviorSubject<any>(null),
    changed$: new BehaviorSubject<number>(0),
    isBackup: false,
    bandRows: null,
    device: 'test-device-0001',
    load: () => undefined,
    refreshCopies: () => undefined,
    saveOffline: async () => undefined,
    ...overrides
  };
}

export const BACKUP_GATE_STUB_PROVIDER = { provide: BackupGateService, useFactory: () => backupGateStub() };
