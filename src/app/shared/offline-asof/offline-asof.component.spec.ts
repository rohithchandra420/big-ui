import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconModule } from '@angular/material/icon';
import { OfflineAsofComponent, OfflineNoneComponent, asOfMode } from './offline-asof.component';

describe('OfflineAsofComponent (PWA Phase 3, P3-2)', () => {
  let fixture: ComponentFixture<OfflineAsofComponent>;
  const text = () => (fixture.nativeElement as HTMLElement).textContent || '';
  const today = new Date(); today.setHours(10, 42, 0, 0);

  beforeEach(() => {
    TestBed.configureTestingModule({ declarations: [OfflineAsofComponent, OfflineNoneComponent], imports: [MatIconModule] });
    fixture = TestBed.createComponent(OfflineAsofComponent);
  });

  const show = (mode: any, asOf: Date = today) => {
    fixture.componentRef.setInput('mode', mode);
    fixture.componentRef.setInput('asOf', asOf);
    fixture.detectChanges();
  };

  it('shows nothing for live data', () => {
    show(null);
    expect(fixture.nativeElement.querySelector('.asof')).toBeNull();
  });

  it('offline: red bar with the time', () => {
    show('offline');
    expect(fixture.nativeElement.querySelector('.asof.offline')).toBeTruthy();
    expect(text()).toContain('Offline copy · as of 10:42');
    expect(text()).toContain('Changes need a connection');
  });

  it('updating and couldn\'t update: yellow bar', () => {
    show('updating');
    expect(text()).toContain('Showing the copy from 10:42');
    show('failed');
    expect(text()).toContain("Couldn't update — showing 10:42");
  });

  it('an older copy shows its date too', () => {
    show('offline', new Date('2026-11-20T05:12:00'));
    expect(text()).toContain('20 Nov, 05:12');
  });

  it('asOfMode picks the bar', () => {
    expect(asOfMode(null, false)).toBeNull();
    expect(asOfMode({ fromCache: false }, true)).toBeNull();
    expect(asOfMode({ fromCache: true }, true)).toBe('offline');
    expect(asOfMode({ fromCache: true, updating: true }, false)).toBe('updating');
    expect(asOfMode({ fromCache: true, updateFailed: true }, false)).toBe('failed');
  });

  it('the "Not available offline yet" panel', () => {
    const f = TestBed.createComponent(OfflineNoneComponent);
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Not available offline yet');
  });
});
