import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { LocationService, VENUE_MAP_COPY_PREFIXES } from './location.service';
import { EVENT_COPY_PREFIXES, OfflineCacheService } from '../core/offline/offline-cache.service';
import { map } from 'rxjs';
import { environment } from '../../environments/environment';

describe('LocationService', () => {
  let service: LocationService;
  let http: HttpTestingController;
  const url = environment.URL;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule], providers: [{ provide: OfflineCacheService, useValue: {} }] });
    service = TestBed.inject(LocationService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('lists an event\'s locations', async () => {
    const p = service.list('ev1');
    http.expectOne(`${url}/locations?event=ev1`).flush({ locations: [], canAdd: true, canImport: false });
    expect(await p).toEqual({ locations: [], canAdd: true, canImport: false });
  });

  it('gets the live map status (Mess Hall area)', async () => {
    const p = service.status('ev1');
    const body = { areas: { a1: { kind: 'mess_hall', open: true, label: 'Lunch · open until 15:00' } }, locations: {} };
    http.expectOne(`${url}/map/status?event=ev1`).flush(body);
    expect(await p).toEqual(body);
  });

  it('creates, updates and deletes', async () => {
    const input = { name: 'WS', type: 'water' as const, lat: 1, lng: 2 };
    const c = service.create('ev1', input);
    const req = http.expectOne(`${url}/locations`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ event: 'ev1', ...input });
    req.flush({ _id: 'l1' });
    await c;

    const u = service.update('l1', { lat: 3 });
    const ureq = http.expectOne(`${url}/locations/l1`);
    expect(ureq.request.method).toBe('PATCH');
    ureq.flush({ _id: 'l1' });
    await u;

    const d = service.remove('l1');
    const dreq = http.expectOne(`${url}/locations/l1`);
    expect(dreq.request.method).toBe('DELETE');
    dreq.flush(null);
    await d;
  });

  it('imports many and lists my departments', async () => {
    const i = service.importMany('ev1', [{ name: 'A', type: 'other', lat: 1, lng: 2 }]);
    const req = http.expectOne(`${url}/locations/import`);
    expect(req.request.body.locations.length).toBe(1);
    req.flush({ created: 1 });
    expect(await i).toEqual({ created: 1 });

    const d = service.myDepartments();
    http.expectOne(`${url}/department/mine`).flush([{ _id: 'd1', name: 'Ops' }]);
    expect(await d).toEqual([{ _id: 'd1', name: 'Ops' }]);
  });
});

describe('LocationService — saved for offline (PWA P3-7)', () => {
  let service: LocationService;
  let http: HttpTestingController;
  const keys: string[] = [];
  const url = environment.URL;

  beforeEach(() => {
    keys.length = 0;
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [{ provide: OfflineCacheService, useValue: {
        cachedGet: (key: string, req: any) => { keys.push(key); return req.pipe(map(data => ({ data, asOf: new Date(), fromCache: false }))); }
      } }]
    });
    service = TestBed.inject(LocationService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('saves pins, areas and the live status per event', async () => {
    const p1 = service.listSaved('ev1');
    http.expectOne(`${url}/locations?event=ev1`).flush({ locations: [], canAdd: false, canImport: false });
    const p2 = service.listAreasSaved('ev1');
    http.expectOne(`${url}/areas?event=ev1`).flush({ areas: [], canDraw: false, canDrawBoundary: false });
    const p3 = service.statusSaved('ev1');
    http.expectOne(`${url}/map/status?event=ev1`).flush({ areas: {}, locations: {} });
    expect((await p1).data.locations).toEqual([]);
    expect((await p2).data.areas).toEqual([]);
    expect((await p3).fromCache).toBeFalse();
    expect(keys).toEqual(['venuemap:locations:ev1', 'venuemap:areas:ev1', 'venuemap:status:ev1']);
  });

  it('the saved map is swept 3 days after the event like the other per-event copies', () => {
    for (const p of [...VENUE_MAP_COPY_PREFIXES, 'workshop:schedule']) expect(EVENT_COPY_PREFIXES).toContain(p);
  });
});
