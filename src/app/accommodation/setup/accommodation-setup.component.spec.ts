import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BehaviorSubject, of, throwError } from 'rxjs';

import { SlidePanelComponent } from '../../shared/slide-panel/slide-panel.component';
import { AccommodationSetupComponent, suggestPassTypeCode, summarizeTentTypes, commonCapacity, demandTotals } from './accommodation-setup.component';
import { AccomodationService } from '../../accomodation/accomodation.service';
import { EventService } from '../../core/event.service';
import { NotificationService } from '../../core/notification.service';
import { AuthService } from '../../core/auth.service';
import { EventItem, EventDetail, PassType } from '../../models/event.model';
import { Tent } from '../../models/tent.model';
import { AppSelectComponent } from '../../shared/app-select/app-select.component';
import { AppOptionComponent } from '../../shared/app-select/app-option.component';

describe('suggestPassTypeCode()', () => {
  it('takes the first two letters of the first word for a multi-word name', () => {
    expect(suggestPassTypeCode('Solo Tent')).toBe('SO');
  });

  it('handles a single-word name by taking its first two letters', () => {
    expect(suggestPassTypeCode('Glamping')).toBe('GL');
  });

  it('ignores parenthetical text, still using the first real word', () => {
    expect(suggestPassTypeCode('PYOT (Pitch Your Own Tent)')).toBe('PY');
  });

  it('returns an empty string for an empty name', () => {
    expect(suggestPassTypeCode('')).toBe('');
  });
});

describe('summarizeTentTypes()', () => {
  const soloType: PassType = { _id: 'pt-solo', event: 'event1', name: 'Solo Tent', category: 'stay_pass', code: 'SO' };
  const sharedType: PassType = { _id: 'pt-shared', event: 'event1', name: 'Shared Tent', category: 'stay_pass', code: 'SH' };

  const tent = (overrides: Partial<Tent> & { passTypeId: string }): Tent => ({
    _id: 'x', tent_no: 'X1', capcity: 2, occupants: [null, null],
    passType: overrides.passTypeId, ...overrides,
  } as any);

  it('returns a zeroed row for a pass type with no units yet', () => {
    const result = summarizeTentTypes([], [soloType]);
    expect(result).toEqual([{
      passTypeId: 'pt-solo', name: 'Solo Tent', code: 'SO',
      totalUnits: 0, totalCapacity: 0, occupiedSlots: 0, vacantSlots: 0,
      whollyVacantUnits: 0, fullUnits: 0,
      partiallyFilledMaleUnits: 0, partiallyFilledFemaleUnits: 0, partiallyFilledMixedUnits: 0,
      fullMaleUnits: 0, fullFemaleUnits: 0, fullMixedUnits: 0,
      passCount: 0, bedsNeeded: 0, bedsShort: 0, unitCapacity: 1, unitsToSetUp: 0,
    }]);
  });

  describe('demand from Stay Passes', () => {
    it('shows beds still to set up and about how many units, at the size most units have', () => {
      const pt: PassType = { ...soloType, passCount: 10, bedsNeeded: 14 };
      const tents = [
        tent({ passTypeId: 'pt-solo', capcity: 2, occupants: [null, null] }),
        tent({ passTypeId: 'pt-solo', capcity: 2, occupants: [null, null] }),
        tent({ passTypeId: 'pt-solo', capcity: 4, occupants: [null, null, null, null] }),
      ];
      const [r] = summarizeTentTypes(tents, [pt]);
      expect(r.passCount).toBe(10);
      expect(r.bedsNeeded).toBe(14);
      expect(r.totalCapacity).toBe(8);
      expect(r.bedsShort).toBe(6);
      expect(r.unitCapacity).toBe(2);
      expect(r.unitsToSetUp).toBe(3);
    });

    it('uses the pass type beds per pass when no units exist yet, rounding units up', () => {
      const [r] = summarizeTentTypes([], [{ ...soloType, beds: 3, passCount: 3, bedsNeeded: 7 }]);
      expect(r.bedsShort).toBe(7);
      expect(r.unitCapacity).toBe(3);
      expect(r.unitsToSetUp).toBe(3);
    });

    it('never goes below zero when more beds are set up than needed', () => {
      const [r] = summarizeTentTypes([tent({ passTypeId: 'pt-solo', capcity: 4, occupants: [null, null, null, null] })], [{ ...soloType, passCount: 1, bedsNeeded: 2 }]);
      expect(r.bedsShort).toBe(0);
      expect(r.unitsToSetUp).toBe(0);
    });

    it('commonCapacity() picks the most common size, the larger one on a tie, null for none', () => {
      const t = (c: number) => ({ capcity: c } as Tent);
      expect(commonCapacity([t(2), t(4), t(2)])).toBe(2);
      expect(commonCapacity([t(2), t(4)])).toBe(4);
      expect(commonCapacity([])).toBeNull();
    });

    it('demandTotals() adds up every type', () => {
      const rows = summarizeTentTypes([], [{ ...soloType, passCount: 2, bedsNeeded: 4 }, { ...sharedType, passCount: 1, bedsNeeded: 3 }]);
      expect(demandTotals(rows)).toEqual({ passCount: 3, bedsNeeded: 7, bedsSetUp: 0, bedsShort: 7 });
    });
  });

  it('counts wholly-vacant and full units correctly, including the full unit\'s gender bucket', () => {
    const tents = [
      tent({ passTypeId: 'pt-solo', capcity: 2, occupants: [null, null] }),           // wholly vacant
      tent({ passTypeId: 'pt-solo', capcity: 2, occupants: [{ gender: 'Male' } as any, null] }), // partial, male
      tent({ passTypeId: 'pt-solo', capcity: 2, occupants: [{ gender: 'Male' } as any, { gender: 'Male' } as any] }), // full, male
    ];
    const [result] = summarizeTentTypes(tents, [soloType]);
    expect(result.totalUnits).toBe(3);
    expect(result.whollyVacantUnits).toBe(1);
    expect(result.fullUnits).toBe(1);
    expect(result.fullMaleUnits).toBe(1);
    expect(result.totalCapacity).toBe(6);
    expect(result.occupiedSlots).toBe(3);
    expect(result.vacantSlots).toBe(3);
  });

  it('buckets a partially-filled unit by gender when every occupant so far matches, even a single one', () => {
    const tents = [
      tent({ passTypeId: 'pt-solo', capcity: 3, occupants: [{ gender: 'Male' } as any, null, null] }),
      tent({ passTypeId: 'pt-solo', capcity: 3, occupants: [{ gender: 'Female' } as any, { gender: 'Female' } as any, null] }),
    ];
    const [result] = summarizeTentTypes(tents, [soloType]);
    expect(result.partiallyFilledMaleUnits).toBe(1);
    expect(result.partiallyFilledFemaleUnits).toBe(1);
  });

  it('buckets a partially-filled unit as Mixed instead of Male/Female once genders differ', () => {
    const tents = [tent({ passTypeId: 'pt-solo', capcity: 3, occupants: [{ gender: 'Male' } as any, { gender: 'Female' } as any, null] })];
    const [result] = summarizeTentTypes(tents, [soloType]);
    expect(result.partiallyFilledMaleUnits).toBe(0);
    expect(result.partiallyFilledFemaleUnits).toBe(0);
    expect(result.partiallyFilledMixedUnits).toBe(1);
  });

  it('buckets a full unit by gender, matching the same rule as partial units', () => {
    const tents = [tent({ passTypeId: 'pt-solo', capcity: 2, occupants: [{ gender: 'Female' } as any, { gender: 'Female' } as any] })];
    const [result] = summarizeTentTypes(tents, [soloType]);
    expect(result.fullFemaleUnits).toBe(1);
    expect(result.fullMixedUnits).toBe(0);
  });

  it('buckets a full unit as Mixed once genders differ', () => {
    const tents = [tent({ passTypeId: 'pt-solo', capcity: 2, occupants: [{ gender: 'Male' } as any, { gender: 'Female' } as any] })];
    const [result] = summarizeTentTypes(tents, [soloType]);
    expect(result.fullMixedUnits).toBe(1);
    expect(result.fullMaleUnits).toBe(0);
    expect(result.fullFemaleUnits).toBe(0);
  });

  it('buckets a capacity-1 full unit by its lone occupant\'s gender', () => {
    const tents = [tent({ passTypeId: 'pt-solo', capcity: 1, occupants: [{ gender: 'Male' } as any] })];
    const [result] = summarizeTentTypes(tents, [soloType]);
    expect(result.fullUnits).toBe(1);
    expect(result.fullMaleUnits).toBe(1);
  });

  it('keeps each pass type\'s tents separate', () => {
    const tents = [
      tent({ passTypeId: 'pt-solo', _id: 's1' } as any),
      tent({ passTypeId: 'pt-shared', _id: 'h1' } as any),
      tent({ passTypeId: 'pt-shared', _id: 'h2' } as any),
    ];
    const result = summarizeTentTypes(tents, [soloType, sharedType]);
    expect(result.find(r => r.passTypeId === 'pt-solo')?.totalUnits).toBe(1);
    expect(result.find(r => r.passTypeId === 'pt-shared')?.totalUnits).toBe(2);
  });

  it('resolves passType whether it\'s a raw id string or a populated object', () => {
    const tents = [
      tent({ passTypeId: 'pt-solo' }),
      { ...tent({ passTypeId: 'unused' }), passType: { _id: 'pt-solo', name: 'Solo Tent', category: 'stay_pass' } } as any,
    ];
    const [result] = summarizeTentTypes(tents, [soloType]);
    expect(result.totalUnits).toBe(2);
  });
});

describe('AccommodationSetupComponent', () => {
  let component: AccommodationSetupComponent;
  let fixture: ComponentFixture<AccommodationSetupComponent>;
  let accomodationServiceSpy: jasmine.SpyObj<AccomodationService>;
  let activeEventSubject: BehaviorSubject<EventItem | null>;
  let eventServiceStub: { activeEvent: BehaviorSubject<EventItem | null>; currentActiveEvent: EventItem | null; getEventDetail: jasmine.Spy; updatePassType: jasmine.Spy };
  let notificationSpy: jasmine.SpyObj<NotificationService>;
  let authStub: { currentUser: any; canWriteTenting: jasmine.Spy };

  const mockEvent = { _id: 'event1', name: 'Test Event' } as EventItem;
  let codedPassType: PassType;
  let codelessPassType: PassType;
  let festivalPassType: PassType;
  let mockDetail: EventDetail;

  beforeEach(async () => {
    // Fresh objects every test — submit() intentionally mutates
    // passType.code locally on a successful save (real app behaviour, for an
    // immediate UI reflection), so a shared/reused fixture object here would
    // leak mutations from one test into the next.
    codedPassType = { _id: 'pt1', event: 'event1', name: 'Shared Tent', category: 'stay_pass', code: 'SH' };
    codelessPassType = { _id: 'pt2', event: 'event1', name: 'Solo Tent', category: 'stay_pass' };
    festivalPassType = { _id: 'pt3', event: 'event1', name: 'Festival Ticket', category: 'festival_pass' };
    mockDetail = {
      _id: 'event1', name: 'Test Event', description: '', status: 'active',
      passTypes: [codedPassType, codelessPassType, festivalPassType],
      tents: []
    } as any;

    accomodationServiceSpy = jasmine.createSpyObj('AccomodationService', ['createTents', 'getAllTents', 'getTentPassTypes']);
    accomodationServiceSpy.getAllTents.and.returnValue(of([]));
    // The server sends only the Tent-category pass types.
    accomodationServiceSpy.getTentPassTypes.and.returnValue(of([codedPassType, codelessPassType]));
    authStub = { currentUser: { role: 'ADMIN' }, canWriteTenting: jasmine.createSpy('canWriteTenting').and.returnValue(true) };
    activeEventSubject = new BehaviorSubject<EventItem | null>(mockEvent);
    eventServiceStub = {
      activeEvent: activeEventSubject,
      get currentActiveEvent() { return activeEventSubject.value; },
      getEventDetail: jasmine.createSpy('getEventDetail').and.returnValue(of(mockDetail)),
      updatePassType: jasmine.createSpy('updatePassType'),
    } as any;
    notificationSpy = jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']);

    await TestBed.configureTestingModule({
      declarations: [AccommodationSetupComponent, AppSelectComponent, AppOptionComponent, SlidePanelComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: AccomodationService, useValue: accomodationServiceSpy },
        { provide: EventService, useValue: eventServiceStub },
        { provide: NotificationService, useValue: notificationSpy },
        { provide: AuthService, useValue: authStub },
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(AccommodationSetupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads only Stay Pass types for the active event', () => {
    expect(accomodationServiceSpy.getTentPassTypes).toHaveBeenCalledWith('event1');
    expect(eventServiceStub.getEventDetail).not.toHaveBeenCalled();   // that one is DEV/DIR/ADMIN only
    expect(component.tentPassTypes).toEqual([codedPassType, codelessPassType]);
  });

  describe('by Tenting tier', () => {
    it('Read: no Add units button; a card opens its details only, and submit does nothing', () => {
      authStub.currentUser = { role: 'VOL' };
      authStub.canWriteTenting.and.returnValue(false);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('.acs-add')).toBeNull();
      component.openFor('pt1');
      fixture.detectChanges();
      expect(el.querySelector('.acs-panel')).not.toBeNull();
      expect(el.querySelector('.acs-new')).toBeNull();
      expect(el.querySelector('app-select')).toBeNull();
      component.form.setValue({ passTypeId: 'pt1', capacity: 2, quantity: 1, code: '' });
      component.submit();
      expect(accomodationServiceSpy.createTents).not.toHaveBeenCalled();
    });

    it('Write (not DEV/DIR/ADMIN): creates units, but can\'t add a missing pass type code', () => {
      authStub.currentUser = { role: 'VOL' };
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.acs-add')).not.toBeNull();
      component.openFor('pt2');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.acs-new')).not.toBeNull();
      expect(component.canSetCode).toBeFalse();
      component.form.setValue({ passTypeId: 'pt2', capacity: 2, quantity: 1, code: 'SO' });
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('has no code yet. Ask a Director or Admin');
      component.submit();
      expect(eventServiceStub.updatePassType).not.toHaveBeenCalled();
      expect(accomodationServiceSpy.createTents).not.toHaveBeenCalled();
    });
  });

  describe('Add units panel (2026-12-06)', () => {
    const el = () => fixture.nativeElement as HTMLElement;

    it('the header button opens an empty panel that asks for a type first', () => {
      (el().querySelector('.acs-add') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(component.panelOpen).toBeTrue();
      expect(component.form.value.passTypeId).toBe('');
      expect(el().querySelector('.acs-pick')?.textContent).toContain('Pick a Stay Pass type');
      expect(el().querySelector('.acs-new')).toBeNull();
    });

    it('a card opens the panel with only its type picked, and shows that type\'s numbers', () => {
      (el().querySelector('.summary-card') as HTMLElement).click();
      fixture.detectChanges();
      expect(component.panelOpen).toBeTrue();
      expect(component.form.getRawValue()).toEqual({ passTypeId: 'pt1', capacity: null, quantity: null, code: '' });
      expect(component.selectedSummary?.passTypeId).toBe('pt1');
      const panel = el().querySelector('.acs-panel')!;
      expect(panel.textContent).toContain('About this type');
      expect(panel.querySelectorAll('.summary-group').length).toBeGreaterThan(0);
      expect(panel.querySelector('#acs-beds')).not.toBeNull();
    });

    it('a code-less type opened from its card gets the code suggestion', () => {
      component.openFor('pt2');
      expect(component.form.value.code).toBe('SO');
    });

    it('stays open after a create and lists the new units', () => {
      accomodationServiceSpy.createTents.and.returnValue(of([{ _id: 't1', tent_no: 'SH1' }, { _id: 't2', tent_no: 'SH2' }] as any));
      component.openFor('pt1');
      component.form.patchValue({ capacity: 2, quantity: 2 });
      component.submit();
      fixture.detectChanges();
      expect(component.panelOpen).toBeTrue();
      expect(el().querySelector('.created-summary')?.textContent).toContain('SH1');
    });

    it('says Beds, not Capacity', () => {
      component.openFor('pt1');
      fixture.detectChanges();
      expect(el().textContent).toContain('Beds per unit');
      expect(el().textContent).toContain('Beds vacant/total');
      expect(el().textContent).not.toContain('Capacity');
    });
  });

  it('flags noActiveEvent when the active event changes to none, and clears the pass type list', () => {
    accomodationServiceSpy.getTentPassTypes.calls.reset();
    activeEventSubject.next(null);
    expect(component.noActiveEvent).toBeTrue();
    expect(component.tentPassTypes).toEqual([]);
    expect(accomodationServiceSpy.getTentPassTypes).not.toHaveBeenCalled();
  });

  it('reacts to the active event resolving after startup (the race this subscription exists for)', () => {
    activeEventSubject.next(null); // simulates ngOnInit running before EventService's own load resolves
    expect(component.noActiveEvent).toBeTrue();

    accomodationServiceSpy.getTentPassTypes.calls.reset();
    activeEventSubject.next(mockEvent); // resolves a moment later
    expect(component.noActiveEvent).toBeFalse();
    expect(accomodationServiceSpy.getTentPassTypes).toHaveBeenCalledWith('event1');
  });

  it('needsCode is false for a pass type that already has one', () => {
    component.form.get('passTypeId')!.setValue('pt1');
    expect(component.needsCode).toBeFalse();
  });

  it('needsCode is true for a code-less pass type, and onPassTypeChange() pre-fills a suggestion', () => {
    component.form.get('passTypeId')!.setValue('pt2');
    expect(component.needsCode).toBeTrue();
    component.onPassTypeChange();
    expect(component.form.value.code).toBe('SO');
  });

  it('submit() creates tents directly when the pass type already has a code', () => {
    component.form.setValue({ passTypeId: 'pt1', capacity: 2, quantity: 3, code: '' });
    const created: Tent[] = [
      { _id: 't1', tent_no: 'SH1', capcity: 2, passType: 'pt1' } as any,
      { _id: 't2', tent_no: 'SH2', capcity: 2, passType: 'pt1' } as any,
      { _id: 't3', tent_no: 'SH3', capcity: 2, passType: 'pt1' } as any,
    ];
    accomodationServiceSpy.createTents.and.returnValue(of(created));

    component.submit();

    expect(eventServiceStub.updatePassType).not.toHaveBeenCalled();
    expect(accomodationServiceSpy.createTents).toHaveBeenCalledWith({
      eventId: 'event1', passTypeId: 'pt1', capacity: 2, quantity: 3
    });
    expect(component.lastCreated).toEqual(created);
    expect(notificationSpy.openSucessSnackBar).toHaveBeenCalledWith('Created 3 unit(s): SH1 – SH3');
  });

  it('submit() saves the code first, then creates tents, for a code-less pass type', () => {
    component.form.setValue({ passTypeId: 'pt2', capacity: 1, quantity: 1, code: 'so' });
    eventServiceStub.updatePassType.and.returnValue(of({ ...codelessPassType, code: 'SO' }));
    accomodationServiceSpy.createTents.and.returnValue(of([{ _id: 't1', tent_no: 'SO1', capcity: 1, passType: 'pt2' } as any]));

    component.submit();

    expect(eventServiceStub.updatePassType).toHaveBeenCalledWith('event1', 'pt2', { code: 'so' });
    expect(accomodationServiceSpy.createTents).toHaveBeenCalledWith({
      eventId: 'event1', passTypeId: 'pt2', capacity: 1, quantity: 1
    });
  });

  it('submit() blocks with an error if a code-less pass type is submitted with an empty code', () => {
    component.form.setValue({ passTypeId: 'pt2', capacity: 1, quantity: 1, code: '' });

    component.submit();

    expect(eventServiceStub.updatePassType).not.toHaveBeenCalled();
    expect(accomodationServiceSpy.createTents).not.toHaveBeenCalled();
    expect(notificationSpy.openErrorSnackBar).toHaveBeenCalledWith('"Solo Tent" needs a code before you can create units against it');
  });

  it('submit() surfaces an error and does not create tents if saving the code fails', () => {
    component.form.setValue({ passTypeId: 'pt2', capacity: 1, quantity: 1, code: 'so' });
    eventServiceStub.updatePassType.and.returnValue(throwError(() => ({ error: { message: 'A pass type with this code already exists for this event' } })));

    component.submit();

    expect(accomodationServiceSpy.createTents).not.toHaveBeenCalled();
    expect(notificationSpy.openErrorSnackBar).toHaveBeenCalledWith('A pass type with this code already exists for this event');
  });

  it('submit() shows an error toast on createTents failure', () => {
    component.form.setValue({ passTypeId: 'pt1', capacity: 2, quantity: 3, code: '' });
    accomodationServiceSpy.createTents.and.returnValue(throwError(() => ({ error: { message: 'Server error' } })));

    component.submit();

    expect(notificationSpy.openErrorSnackBar).toHaveBeenCalledWith('Server error');
    expect(component.creating).toBeFalse();
  });

  it('submit() does nothing if the form is invalid', () => {
    component.form.setValue({ passTypeId: '', capacity: null, quantity: null, code: '' });
    component.submit();
    expect(accomodationServiceSpy.createTents).not.toHaveBeenCalled();
  });

  describe('summary cards', () => {
    it('fetches and computes summaries on load', () => {
      const tents: Tent[] = [{ _id: 't1', tent_no: 'SH1', capcity: 2, passType: 'pt1', occupants: [null, null] } as any];
      accomodationServiceSpy.getAllTents.and.returnValue(of(tents));

      component.loadTentPassTypes('event1');

      expect(accomodationServiceSpy.getAllTents).toHaveBeenCalledWith('event1');
      expect(component.summaries.find(s => s.passTypeId === 'pt1')?.whollyVacantUnits).toBe(1);
    });

    it('refreshes summaries after a successful create', () => {
      component.form.setValue({ passTypeId: 'pt1', capacity: 2, quantity: 1, code: '' });
      accomodationServiceSpy.createTents.and.returnValue(of([{ _id: 't1', tent_no: 'SH4', capcity: 2, passType: 'pt1' } as any]));
      accomodationServiceSpy.getAllTents.calls.reset();

      component.submit();

      expect(accomodationServiceSpy.getAllTents).toHaveBeenCalledWith('event1');
    });

    it('clears summaries when the active event goes away', () => {
      component.summaries = [{ passTypeId: 'pt1' } as any];
      activeEventSubject.next(null);
      expect(component.summaries).toEqual([]);
      expect(component.totals).toBeNull();
    });

    it('shows the demand line and the beds each card to set up', () => {
      accomodationServiceSpy.getTentPassTypes.and.returnValue(of([{ ...codedPassType, passCount: 3, bedsNeeded: 5 }]));
      accomodationServiceSpy.getAllTents.and.returnValue(of([{ _id: 't1', tent_no: 'SH1', capcity: 2, passType: 'pt1', occupants: [null, null] } as any]));
      component.loadTentPassTypes('event1');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(component.totals).toEqual({ passCount: 3, bedsNeeded: 5, bedsSetUp: 2, bedsShort: 3 });
      expect(el.querySelector('.acs-total')?.classList).toContain('acs-short');
      expect(el.querySelector('.acs-total-main')?.textContent).toContain('3 beds still to set up');
      expect(el.querySelector('.acs-todo')?.textContent).toContain('about 2 units of 2 beds');
    });

    it('says enough when every Stay Pass has a bed set up', () => {
      accomodationServiceSpy.getTentPassTypes.and.returnValue(of([{ ...codedPassType, passCount: 1, bedsNeeded: 2 }]));
      accomodationServiceSpy.getAllTents.and.returnValue(of([{ _id: 't1', tent_no: 'SH1', capcity: 2, passType: 'pt1', occupants: [null, null] } as any]));
      component.loadTentPassTypes('event1');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.acs-total')?.classList).not.toContain('acs-short');
      expect(el.querySelector('.acs-todo')?.textContent).toContain('Enough beds set up');
    });
  });
});
