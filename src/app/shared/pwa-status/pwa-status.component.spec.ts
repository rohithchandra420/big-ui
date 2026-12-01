import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { PwaStatusComponent } from './pwa-status.component';
import { PwaService } from '../../core/pwa.service';
import { PushService } from '../../core/push.service';
import { AuthService } from '../../core/auth.service';
import { MatIconModule } from '@angular/material/icon';
import { ConnectionService, ConnectionState } from '../../core/offline/connection.service';
import { OfflineQueueService } from '../../core/offline/offline-queue.service';
import { QueuedOp } from '../../core/offline/offline-store.service';
import { OfflineNoticesService } from '../../core/offline/offline-notices.service';

describe('PwaStatusComponent', () => {
  let fixture: ComponentFixture<PwaStatusComponent>;
  let pwa: any;
  let push: any;
  let user$: BehaviorSubject<any>;
  let state$: BehaviorSubject<ConnectionState>;
  let queue: any;
  const text = () => (fixture.nativeElement as HTMLElement).textContent || '';
  const button = (label: string) => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'))
    .find(b => b.textContent?.trim() === label || b.getAttribute('aria-label') === label) as HTMLButtonElement | undefined;

  beforeEach(() => {
    pwa = {
      online$: new BehaviorSubject(true),
      updateReady$: new BehaviorSubject(false),
      canInstall$: new BehaviorSubject(false),
      showIosHint$: new BehaviorSubject(false),
      reload: jasmine.createSpy('reload'),
      install: jasmine.createSpy('install'),
      dismissInstall: jasmine.createSpy('dismissInstall'),
      dismissIosHint: jasmine.createSpy('dismissIosHint'),
    };
    push = {
      state$: new BehaviorSubject('off'),
      config$: new BehaviorSubject({ enabled: true }),
      load: jasmine.createSpy('load').and.resolveTo(null),
      enable: jasmine.createSpy('enable').and.resolveTo('on'),
      promptDismissed: jasmine.createSpy('promptDismissed').and.returnValue(false),
      dismissPrompt: jasmine.createSpy('dismissPrompt'),
    };
    user$ = new BehaviorSubject<any>(null);
    state$ = new BehaviorSubject<ConnectionState>('online');
    queue = {
      pending$: new BehaviorSubject<QueuedOp[]>([]),
      failed$: new BehaviorSubject<QueuedOp[]>([]),
      sending$: new BehaviorSubject<boolean>(false),
      sendNow: jasmine.createSpy('sendNow').and.resolveTo(),
      dismissFailed: jasmine.createSpy('dismissFailed').and.resolveTo(),
    };
    TestBed.configureTestingModule({
      declarations: [PwaStatusComponent],
      providers: [
        { provide: PwaService, useValue: pwa },
        { provide: PushService, useValue: push },
        { provide: AuthService, useValue: { user: user$ } },
        { provide: ConnectionService, useValue: { state$ } },
        { provide: OfflineQueueService, useValue: queue },
      ],
      imports: [MatIconModule]
    });
    fixture = TestBed.createComponent(PwaStatusComponent);
    fixture.detectChanges();
  });

  it('shows nothing when online, up to date and not installable', () => {
    expect(fixture.nativeElement.querySelectorAll('.pwa-note').length).toBe(0);
  });

  it('shows the Offline notice while offline', () => {
    state$.next('offline'); fixture.detectChanges();
    expect(text()).toContain('Offline.');
    expect(text()).toContain('sent when you\'re back online');
  });

  describe('PWA Phase 3 notices', () => {
    const op = (over: Partial<QueuedOp> = {}): QueuedOp => ({
      opId: 'op-' + Math.random(), userId: 'u1', kind: 'k', label: 'Door: Sample Person — Pottery 10:00',
      method: 'POST', url: '/x', body: null, createdAt: '2026-12-01T10:42:00.000Z', attempts: 0, state: 'pending', ...over
    });

    it('shows Slow connection when the connection is weak', () => {
      state$.next('weak'); fixture.detectChanges();
      expect(text()).toContain('Slow connection.');
    });

    it('shows changes waiting with Send now', () => {
      queue.pending$.next([op(), op()]); fixture.detectChanges();
      expect(text()).toContain('2 changes waiting to send.');
      button('Send now')!.click();
      expect(queue.sendNow).toHaveBeenCalled();
    });

    it('shows Sending… while sending', () => {
      queue.pending$.next([op()]); queue.sending$.next(true); fixture.detectChanges();
      expect(text()).toContain('Sending 1 change');
      expect(button('Send now')).toBeUndefined();
    });

    it('offline: the count goes into the Offline note, no separate waiting note', () => {
      queue.pending$.next([op(), op(), op()]);
      state$.next('offline'); fixture.detectChanges();
      expect(text()).toContain('3 changes saved on this phone');
      expect(text()).not.toContain('waiting to send');
    });

    it('lists refused changes with the reason, and Dismiss removes one', () => {
      queue.failed$.next([op({ opId: 'a', state: 'failed', error: 'The session is full.' })]); fixture.detectChanges();
      expect(text()).toContain('1 change couldn\'t be sent');
      expect(text()).toContain('The session is full.');
      button('Dismiss')!.click();
      expect(queue.dismissFailed).toHaveBeenCalledWith('a');
    });

    it('shows only the first refused change when there are more than 2, until Show all', () => {
      queue.failed$.next([1, 2, 3].map(i => op({ opId: 'f' + i, state: 'failed', error: 'Reason ' + i }))); fixture.detectChanges();
      expect(text()).toContain('Reason 1');
      expect(text()).not.toContain('Reason 3');
      button('Show all 3')!.click(); fixture.detectChanges();
      expect(text()).toContain('Reason 3');
    });
  });

  it('offers Reload when a new version is ready', () => {
    pwa.updateReady$.next(true); fixture.detectChanges();
    expect(text()).toContain('New version available');
    button('Reload')!.click();
    expect(pwa.reload).toHaveBeenCalled();
  });

  it('offers Install, and remembers "don\'t show again"', () => {
    pwa.canInstall$.next(true); fixture.detectChanges();
    button('Install')!.click();
    expect(pwa.install).toHaveBeenCalled();
    button("Don't show again")!.click();
    expect(pwa.dismissInstall).toHaveBeenCalled();
  });

  it('shows the iPhone "Add to Home Screen" hint, which can be dismissed', () => {
    pwa.showIosHint$.next(true); fixture.detectChanges();
    expect(text()).toContain('Add to Home Screen');
    button("Don't show again")!.click();
    expect(pwa.dismissIosHint).toHaveBeenCalled();
  });

  describe('one-time "Turn on notifications" prompt', () => {
    const signIn = () => { user$.next({ name: 'Maya' }); fixture.detectChanges(); };

    it('is hidden when signed out', () => {
      expect(text()).not.toContain('Get BiG notifications');
    });

    it('shows once signed in, loads the push settings, and turning on dismisses it for good', async () => {
      signIn();
      expect(push.load).toHaveBeenCalled();
      expect(text()).toContain('Get BiG notifications');
      await fixture.componentInstance.turnOnPush();
      fixture.detectChanges();
      expect(push.enable).toHaveBeenCalled();
      expect(push.dismissPrompt).toHaveBeenCalled();
      expect(text()).not.toContain('Get BiG notifications');
    });

    it('stays hidden after it was dismissed before', () => {
      push.promptDismissed.and.returnValue(true);
      fixture = TestBed.createComponent(PwaStatusComponent);
      fixture.detectChanges();
      signIn();
      expect(text()).not.toContain('Get BiG notifications');
    });

    it('is hidden when the device already has notifications on, or cannot have them', () => {
      signIn();
      push.state$.next('on'); fixture.detectChanges();
      expect(text()).not.toContain('Get BiG notifications');
      push.state$.next('ios-needs-install'); fixture.detectChanges();
      expect(text()).not.toContain('Get BiG notifications');
    });

    it('is hidden when the server has push turned off', () => {
      signIn();
      push.config$.next({ enabled: false }); fixture.detectChanges();
      expect(text()).not.toContain('Get BiG notifications');
    });
  });

  describe('✕ close (PWA Phase 3)', () => {
    const notes = () => fixture.nativeElement.querySelectorAll('.pwa-note').length;

    it('closes the Offline note until the connection changes again', () => {
      state$.next('offline'); fixture.detectChanges();
      button('Close')!.click(); fixture.detectChanges();
      expect(text()).not.toContain('Offline.');
      state$.next('online'); state$.next('offline'); fixture.detectChanges();
      expect(text()).toContain('Offline.');
    });

    it('closes the Slow note', () => {
      state$.next('weak'); fixture.detectChanges();
      button('Close')!.click(); fixture.detectChanges();
      expect(notes()).toBe(0);
    });

    it('a closed "waiting" note comes back when a new change is saved', () => {
      const op = (id: string) => ({ opId: id, createdAt: '2026-12-01T10:42:00.000Z', state: 'pending' } as QueuedOp);
      queue.pending$.next([op('a')]); fixture.detectChanges();
      button('Close')!.click(); fixture.detectChanges();
      expect(text()).not.toContain('waiting to send');
      queue.pending$.next([op('a'), op('b')]); fixture.detectChanges();
      expect(text()).toContain('2 changes waiting to send.');
    });

    it('closes "New version available" for this visit', () => {
      pwa.updateReady$.next(true); fixture.detectChanges();
      button('Close')!.click(); fixture.detectChanges();
      expect(text()).not.toContain('New version available');
    });

    it('the status pill brings closed notes back', () => {
      state$.next('offline'); fixture.detectChanges();
      button('Close')!.click(); fixture.detectChanges();
      TestBed.inject(OfflineNoticesService).reopenAll(); fixture.detectChanges();
      expect(text()).toContain('Offline.');
    });
  });
});
