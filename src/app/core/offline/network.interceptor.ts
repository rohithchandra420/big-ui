import { Injectable } from '@angular/core';
import {
  HttpContextToken, HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpResponse
} from '@angular/common/http';
import { Observable, TimeoutError, catchError, retry, tap, throwError, timeout, timer } from 'rxjs';
import { ConnectionService } from './connection.service';

/**
 * Give up on this request after N ms (0 = never, the default). Offline-aware
 * features set it so a weak connection never means an endless spinner; other
 * requests (exports, bulk uploads) are left alone.
 */
export const REQUEST_TIMEOUT_MS = new HttpContextToken<number>(() => 0);
/** Don't retry this GET automatically (the offline queue does its own retries). */
export const NO_AUTO_RETRY = new HttpContextToken<boolean>(() => false);

/** The one message for a change tried while offline (P3-2). */
export const OFFLINE_MESSAGE = "You're offline — this needs a connection.";

/** Wait before the one automatic retry of a GET that got no answer. */
export const RETRY_DELAY_MS = 1500;

/**
 * PWA Phase 3 (P3-1), after AuthInterceptorService:
 *  - times every request and tells ConnectionService (drives the 🟡 notice);
 *  - a GET that got no answer at all (status 0) is retried once after 1.5 s;
 *    writes are NEVER retried here — sending a change twice is what the
 *    offline queue's X-Op-Id exists to prevent;
 *  - an optional per-request timeout (REQUEST_TIMEOUT_MS), reported as status 0.
 */
@Injectable()
export class NetworkInterceptor implements HttpInterceptor {
  constructor(private connection: ConnectionService) { }

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // P3-2: a change while offline fails at once with one clear reason,
    // instead of waiting for the network to give up.
    if (req.method !== 'GET' && this.connection.state === 'offline') {
      return throwError(() => new HttpErrorResponse({
        status: 0, statusText: 'Offline', url: req.urlWithParams, error: { message: OFFLINE_MESSAGE }
      }));
    }
    const limit = req.context.get(REQUEST_TIMEOUT_MS);
    const canRetry = req.method === 'GET' && !req.context.get(NO_AUTO_RETRY);
    // Only JSON reads say something about the connection: a file download or
    // an upload is slow because it is big.
    const timed = req.responseType === 'json' && !(req.body instanceof FormData);

    const once = (): Observable<HttpEvent<any>> => {
      const started = Date.now();
      let call = next.handle(req);
      if (limit > 0) {
        call = call.pipe(
          timeout(limit),
          catchError(err => throwError(() => err instanceof TimeoutError
            ? new HttpErrorResponse({ status: 0, statusText: 'Timeout', url: req.urlWithParams, error: 'timeout' })
            : err))
        );
      }
      return call.pipe(
        tap({
          next: ev => { if (ev instanceof HttpResponse) this.connection.reportRequest(Date.now() - started, false, timed); },
          error: (err: unknown) => {
            const networkError = err instanceof HttpErrorResponse && err.status === 0;
            this.connection.reportRequest(Date.now() - started, networkError, timed);
          }
        })
      );
    };

    if (!canRetry) return once();
    return once().pipe(
      retry({
        count: 1,
        delay: (err: unknown) => err instanceof HttpErrorResponse && err.status === 0
          ? timer(RETRY_DELAY_MS)
          : throwError(() => err)
      })
    );
  }
}
