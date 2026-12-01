import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HTTP_INTERCEPTORS, HttpClient, HttpContext } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NetworkInterceptor, NO_AUTO_RETRY, OFFLINE_MESSAGE, REQUEST_TIMEOUT_MS, RETRY_DELAY_MS } from './network.interceptor';
import { ConnectionService } from './connection.service';

describe('NetworkInterceptor', () => {
  let http: HttpClient;
  let mock: HttpTestingController;
  let connection: jasmine.SpyObj<ConnectionService>;

  beforeEach(() => {
    connection = jasmine.createSpyObj('ConnectionService', ['reportRequest']);
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: ConnectionService, useValue: connection },
        { provide: HTTP_INTERCEPTORS, useClass: NetworkInterceptor, multi: true }
      ]
    });
    http = TestBed.inject(HttpClient);
    mock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => mock.verify());

  it('reports a finished request', () => {
    http.get('/a').subscribe();
    mock.expectOne('/a').flush({ ok: true });
    expect(connection.reportRequest).toHaveBeenCalledWith(jasmine.any(Number), false, true);
  });

  it('retries a GET with no answer once, after a short wait', fakeAsync(() => {
    let body: any;
    http.get('/a').subscribe(b => body = b);
    mock.expectOne('/a').error(new ProgressEvent('error'), { status: 0 });
    expect(connection.reportRequest).toHaveBeenCalledWith(jasmine.any(Number), true, true);
    tick(RETRY_DELAY_MS);
    mock.expectOne('/a').flush({ ok: true });
    expect(body).toEqual({ ok: true });
  }));

  it('gives up after the one retry', fakeAsync(() => {
    let status = -1;
    http.get('/a').subscribe({ error: e => status = e.status });
    mock.expectOne('/a').error(new ProgressEvent('error'), { status: 0 });
    tick(RETRY_DELAY_MS);
    mock.expectOne('/a').error(new ProgressEvent('error'), { status: 0 });
    expect(status).toBe(0);
  }));

  it('does not retry a GET the server answered with an error', () => {
    let status = -1;
    http.get('/a').subscribe({ error: e => status = e.status });
    mock.expectOne('/a').flush({ message: 'no' }, { status: 500, statusText: 'Server Error' });
    expect(status).toBe(500);
    expect(connection.reportRequest).toHaveBeenCalledWith(jasmine.any(Number), false, true);
  });

  it('never retries a write', fakeAsync(() => {
    let status = -1;
    http.post('/a', { x: 1 }).subscribe({ error: e => status = e.status });
    mock.expectOne('/a').error(new ProgressEvent('error'), { status: 0 });
    tick(RETRY_DELAY_MS * 2);
    mock.expectNone('/a');
    expect(status).toBe(0);
  }));

  it('respects NO_AUTO_RETRY', fakeAsync(() => {
    http.get('/a', { context: new HttpContext().set(NO_AUTO_RETRY, true) }).subscribe({ error: () => undefined });
    mock.expectOne('/a').error(new ProgressEvent('error'), { status: 0 });
    tick(RETRY_DELAY_MS * 2);
    mock.expectNone('/a');
    expect(connection.reportRequest).toHaveBeenCalledTimes(1);
  }));

  it('times out when asked, as a status 0 error', fakeAsync(() => {
    let err: any;
    http.post('/a', {}, { context: new HttpContext().set(REQUEST_TIMEOUT_MS, 1000) }).subscribe({ error: e => err = e });
    const req = mock.expectOne('/a');
    tick(1000);
    expect(req.cancelled).toBeTrue();
    expect(err.status).toBe(0);
    expect(connection.reportRequest).toHaveBeenCalledWith(jasmine.any(Number), true, true);
  }));

  it('has no timeout by default', fakeAsync(() => {
    let done = false;
    http.post('/a', {}).subscribe(() => done = true);
    const req = mock.expectOne('/a');
    tick(120000);
    req.flush({});
    expect(done).toBeTrue();
  }));

  it('does not time a file download', () => {
    http.get('/file', { responseType: 'blob' }).subscribe();
    mock.expectOne('/file').flush(new Blob(['x']));
    expect(connection.reportRequest).toHaveBeenCalledWith(jasmine.any(Number), false, false);
  });

  it('offline: a change fails at once with the one offline message, no request sent (P3-2)', () => {
    (connection as any).state = 'offline';
    let err: any;
    http.post('/a', { x: 1 }).subscribe({ error: e => err = e });
    mock.expectNone('/a');
    expect(err.status).toBe(0);
    expect(err.error.message).toBe(OFFLINE_MESSAGE);
  });

  it('offline: reads still go out (the page may have a saved copy to fall back on)', () => {
    (connection as any).state = 'offline';
    http.get('/a').subscribe();
    mock.expectOne('/a').flush({});
  });
});
