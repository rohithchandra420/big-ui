import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BehaviorSubject, Observable, map, of } from 'rxjs';

import { ProfileComponent } from './profile.component';
import { ProfileService } from './profile.service';
import { AuthService } from '../core/auth.service';
import { NotificationService } from '../core/notification.service';
import { DepartmentService } from '../core/department.service';
import { AvatarService } from '../core/avatar.service';
import { ConfirmationService } from '../shared/confirm-dialog/confirmation.service';
import { EventService } from '../core/event.service';
import { OfflineCacheService } from '../core/offline/offline-cache.service';
import { ConnectionService } from '../core/offline/connection.service';

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

describe('ProfileComponent (redesign)', () => {
  let fixture: ComponentFixture<ProfileComponent>;
  let component: ProfileComponent;
  let profileSpy: jasmine.SpyObj<ProfileService>;
  let connection: { state$: BehaviorSubject<string>; state: string };

  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);
  const profile = {
    _id: 'u1', name: 'Orin Vale', email: 'orin@example.com', phone: '+919000000002', gender: 'Male',
    role: { name: 'VOL' }, departments: [{ department: { _id: 'd1', name: 'Box Office', key: 'box-office' } }],
    permissions: [], dateOfJoining: '2026-12-02T05:30:00.000Z', reportedAt: '2026-12-03T08:50:00.000Z',
    createdAt: '2026-11-10T10:00:00.000Z', foodPreference: 'non-veg', locationSharing: false, avatarVersion: 0,
  };

  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent || '';

  beforeEach(async () => {
    profileSpy = jasmine.createSpyObj('ProfileService', ['getProfileDetails', 'getMealQr', 'getMyStay', 'getMyBand', 'resetMealQr', 'setLocationSharing']);
    profileSpy.getProfileDetails.and.returnValue(of(profile as any));
    profileSpy.getMealQr.and.returnValue(of({ image: 'data:image/png;base64,AAAA' }));
    profileSpy.getMyStay.and.returnValue(of({ stays: [{ _id: 's1', from: dayKey(today), to: dayKey(tomorrow), unit: 'T-12', type: 'Dome', icon: 'camping', area: null, movedInAt: null, movedOutAt: null }] }));
    profileSpy.getMyBand.and.returnValue(of({ linked: true, linkedAt: '2026-12-03T09:00:00.000Z' }));
    connection = { state$: new BehaviorSubject<string>('online'), state: 'online' };
    const cacheStub = { cachedGet: (_k: string, req$: Observable<any>) => req$.pipe(map(data => ({ data, asOf: new Date(), fromCache: false }))) };
    const authStub = {
      user: new BehaviorSubject<any>({ _id: 'u1', name: 'Orin Vale', role: 'VOL' }),
      getEffectivePermissionMap: () => ({ 'box-office': 'write' }),
    };
    const deptStub = { getMyAttendance: () => of([{ date: dayKey(today) + 'T00:00:00.000Z', department: { _id: 'd1', name: 'Box Office' }, morning: true, afternoon: false, night: false }]) };
    await TestBed.configureTestingModule({
      declarations: [ProfileComponent],
      providers: [
        { provide: ProfileService, useValue: profileSpy },
        { provide: AuthService, useValue: authStub },
        { provide: NotificationService, useValue: jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']) },
        { provide: DepartmentService, useValue: deptStub },
        { provide: AvatarService, useValue: { effectiveVersion: () => 0 } },
        { provide: ConfirmationService, useValue: { confirm: () => of(false) } },
        { provide: EventService, useValue: { activeEvent: new BehaviorSubject<any>({ _id: 'e1' }) } },
        { provide: OfflineCacheService, useValue: cacheStub },
        { provide: ConnectionService, useValue: connection },
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(ProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows the four facts: reported, today, stay and staff band', () => {
    const facts = Array.from(el().querySelectorAll('.pf-fact')).map(f => f.textContent || '');
    expect(facts.length).toBe(4);
    expect(facts[0]).toContain('Reported');
    expect(facts[0]).not.toContain('Not yet');
    expect(facts[1]).toContain('Morning');
    expect(facts[2]).toContain('T-12 · Dome');
    expect(facts[3]).toContain('Linked');
    expect(profileSpy.getMyBand).toHaveBeenCalledWith('e1');
  });

  it('lists details, joining and access, with email read-only', () => {
    expect(text()).toContain('orin@example.com');
    expect(text()).toContain('+919000000002');
    expect(text()).toContain('Non-veg');
    expect(text()).toContain('Box Office');
    expect(text()).toContain('Member since');
    expect(el().querySelector('.pf-perm')?.textContent).toContain('write');
    expect(el().querySelector('input[type="email"]')).toBeNull();
  });

  it('opens the Edit panel with the saved values', () => {
    (el().querySelector('.ph-actions .pill-btn.primary') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.editOpen).toBeTrue();
    expect(component.editValues).toEqual({ name: 'Orin Vale', phone: '+919000000002', gender: 'Male', foodPreference: 'non-veg' });
  });

  it('shows saved changes without reloading', () => {
    component.onSaved({ name: 'Orin K. Vale', phone: '' });
    fixture.detectChanges();
    expect(el().querySelector('.pf-name h2')?.textContent).toContain('Orin K. Vale');
    expect(text()).toContain('Not given');
    expect(component.editValues?.name).toBe('Orin K. Vale');
  });

  it('turns Edit and Change password off with no connection', () => {
    connection.state = 'offline';
    connection.state$.next('offline');
    fixture.detectChanges();
    const buttons = Array.from(el().querySelectorAll('.ph-actions button')) as HTMLButtonElement[];
    expect(buttons.length).toBe(2);
    expect(buttons.every(b => b.disabled)).toBeTrue();
  });

  it('says Not linked / Not yet when there is no band and no arrival', () => {
    profileSpy.getMyBand.and.returnValue(of({ linked: false, linkedAt: null }));
    profileSpy.getProfileDetails.and.returnValue(of({ ...profile, reportedAt: null } as any));
    component.loadProfile();
    (component as any).loadForEvent('e1');
    fixture.detectChanges();
    const facts = Array.from(el().querySelectorAll('.pf-fact')).map(f => f.textContent || '');
    expect(facts[0]).toContain('Not yet');
    expect(facts[3]).toContain('Not linked');
  });
});
