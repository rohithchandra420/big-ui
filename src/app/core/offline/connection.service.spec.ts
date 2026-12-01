import { NgZone } from '@angular/core';
import { fakeAsync, tick } from '@angular/core/testing';
import { ConnectionService, SLOW_REQUEST_MS, WEAK_IDLE_RESET_MS } from './connection.service';

describe('ConnectionService', () => {
  let svc: ConnectionService;

  const zone = { run: (f: () => any) => f(), runOutsideAngular: (f: () => any) => f() } as unknown as NgZone;
  const goOffline = () => window.dispatchEvent(new Event('offline'));
  const goOnline = () => window.dispatchEvent(new Event('online'));

  beforeEach(() => {
    svc = new ConnectionService(zone);
  });

  afterEach(() => svc.ngOnDestroy());

  it('starts online and follows the browser going offline / online', () => {
    expect(svc.state).toBe('online');
    goOffline();
    expect(svc.state).toBe('offline');
    goOnline();
    expect(svc.state).toBe('online');
  });

  it('a request with no answer makes it weak', () => {
    svc.reportRequest(300, true);
    expect(svc.state).toBe('weak');
  });

  it('a slow request makes it weak; two fast ones make it good again', () => {
    svc.reportRequest(SLOW_REQUEST_MS + 1, false);
    expect(svc.state).toBe('weak');
    svc.reportRequest(200, false);
    expect(svc.state).toBe('weak');
    svc.reportRequest(200, false);
    expect(svc.state).toBe('online');
  });

  it('ignores the length of untimed requests (downloads / uploads)', () => {
    svc.reportRequest(SLOW_REQUEST_MS * 3, false, false);
    expect(svc.state).toBe('online');
  });

  it('offline wins over weak, and coming back clears weak', () => {
    svc.reportRequest(100, true);
    goOffline();
    expect(svc.state).toBe('offline');
    goOnline();
    expect(svc.state).toBe('online');
  });

  it('stops listening once destroyed', () => {
    svc.ngOnDestroy();
    goOffline();
    expect(svc.state).toBe('online');
    goOnline();
  });

  it('stops showing weak after a quiet minute', fakeAsync(() => {
    svc.reportRequest(100, true);
    tick(WEAK_IDLE_RESET_MS - 1);
    expect(svc.state).toBe('weak');
    tick(1);
    expect(svc.state).toBe('online');
  }));
});
