import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { NetStatusComponent } from './net-status.component';
import { ConnectionService, ConnectionState } from '../../core/offline/connection.service';
import { OfflineQueueService } from '../../core/offline/offline-queue.service';
import { OfflineNoticesService } from '../../core/offline/offline-notices.service';
import { QueuedOp } from '../../core/offline/offline-store.service';

describe('NetStatusComponent', () => {
  let fixture: ComponentFixture<NetStatusComponent>;
  let state$: BehaviorSubject<ConnectionState>;
  let pending$: BehaviorSubject<QueuedOp[]>;
  let failed$: BehaviorSubject<QueuedOp[]>;
  let notices: jasmine.SpyObj<OfflineNoticesService>;
  const pill = () => fixture.nativeElement.querySelector('button.net') as HTMLButtonElement;
  const ops = (n: number) => Array.from({ length: n }, (_, i) => ({ opId: 'o' + i } as QueuedOp));

  beforeEach(() => {
    state$ = new BehaviorSubject<ConnectionState>('online');
    pending$ = new BehaviorSubject<QueuedOp[]>([]);
    failed$ = new BehaviorSubject<QueuedOp[]>([]);
    notices = jasmine.createSpyObj('OfflineNoticesService', ['reopenAll']);
    TestBed.configureTestingModule({
      declarations: [NetStatusComponent],
      providers: [
        { provide: ConnectionService, useValue: { state$ } },
        { provide: OfflineQueueService, useValue: { pending$, failed$ } },
        { provide: OfflineNoticesService, useValue: notices }
      ]
    });
    fixture = TestBed.createComponent(NetStatusComponent);
    fixture.detectChanges();
  });

  it('shows Online / Slow / Offline with the matching colour class', () => {
    expect(pill().textContent).toContain('Online');
    expect(pill().classList).toContain('online');
    state$.next('weak'); fixture.detectChanges();
    expect(pill().textContent).toContain('Slow');
    expect(pill().classList).toContain('weak');
    state$.next('offline'); fixture.detectChanges();
    expect(pill().textContent).toContain('Offline');
    expect(pill().classList).toContain('offline');
  });

  it('shows the waiting count, and the refused count in red', () => {
    pending$.next(ops(3)); failed$.next(ops(1)); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.net-n:not(.bad)').textContent).toBe('3');
    expect(fixture.nativeElement.querySelector('.net-n.bad').textContent).toBe('1');
    expect(pill().getAttribute('aria-label')).toBe('Connection: Online · 3 waiting to send · 1 couldn\'t be sent — tap to show');
  });

  it('shows no counts when nothing is waiting', () => {
    expect(fixture.nativeElement.querySelector('.net-n')).toBeNull();
  });

  it('tapping it opens the closed notes again', () => {
    pill().click();
    expect(notices.reopenAll).toHaveBeenCalled();
  });
});
