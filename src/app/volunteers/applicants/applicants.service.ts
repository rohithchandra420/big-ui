import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApplicantDetail, ApplicantsPage, DecisionKind, ImportResult, LoginCheck, SelectRequest, SelectResult, StoryApplication, InterviewMode, Interviewer, InterviewQuestion, QuestionSet, ResponsesSheet,
  SchedulePreview, ScheduleRequest, ScheduleResult, ScoredTab
} from './applicants.model';

/** Volunteers › Applicants (Volunteer Intake). One round per event; every round stays readable. */
@Injectable({ providedIn: 'root' })
export class ApplicantsService {
  private url = environment.URL + '/volunteers/applicants';

  constructor(private http: HttpClient) {}

  /** One round (event) in priority order; no event = the most recently imported round. */
  list(eventId?: string): Promise<ApplicantsPage> {
    return firstValueFrom(this.http.get<ApplicantsPage>(this.url, { params: eventId ? { event: eventId } : {} }));
  }

  detail(id: string): Promise<ApplicantDetail> {
    return firstValueFrom(this.http.get<ApplicantDetail>(`${this.url}/${id}`));
  }

  /** Into the given event (the sidebar's). `dryRun` = only count what would happen. */
  import(eventId: string, responses: ResponsesSheet, scored: ScoredTab[], dryRun: boolean): Promise<ImportResult> {
    return firstValueFrom(this.http.post<ImportResult>(this.url + '/import', { event: eventId, responses, scored, dryRun }));
  }

  // ── VR2: interviews ──

  questions(eventId: string): Promise<QuestionSet> {
    return firstValueFrom(this.http.get<QuestionSet>(this.url + '/questions', { params: { event: eventId } }));
  }

  /** DEV / DIR. The whole list in order; a removed question that has answers comes back hidden. */
  saveQuestions(eventId: string, questions: InterviewQuestion[]): Promise<{ saved: number; keptHidden: number }> {
    return firstValueFrom(this.http.put<{ saved: number; keptHidden: number }>(this.url + '/questions', { event: eventId, questions }));
  }

  interviewers(): Promise<{ me: string; interviewers: Interviewer[] }> {
    return firstValueFrom(this.http.get<{ me: string; interviewers: Interviewer[] }>(this.url + '/interviewers'));
  }

  schedulePreview(req: ScheduleRequest): Promise<SchedulePreview> {
    return firstValueFrom(this.http.post<SchedulePreview>(this.url + '/schedule', { ...req, dryRun: true }));
  }

  schedule(req: ScheduleRequest): Promise<ScheduleResult> {
    return firstValueFrom(this.http.post<ScheduleResult>(this.url + '/schedule', { ...req, dryRun: false }));
  }

  moveCall(id: string, data: { date: string; from: string; minutes?: number; mode?: InterviewMode; place?: string; interviewer?: string }): Promise<unknown> {
    return firstValueFrom(this.http.patch(`${this.url}/${id}/schedule`, data));
  }

  cancelCall(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${this.url}/${id}/schedule`));
  }

  saveInterview(id: string, data: { answers: { question: string; value: string }[]; score: number | null; notes: string; finish: boolean }): Promise<{ state: string; status: string }> {
    return firstValueFrom(this.http.put<{ state: string; status: string }>(`${this.url}/${id}/interview`, data));
  }

  // ── VR3: decisions ──

  decide(id: string, decision: DecisionKind, reason: string, note: string): Promise<{ status: string }> {
    return firstValueFrom(this.http.post<{ status: string }>(`${this.url}/${id}/decision`, { decision, reason, note }));
  }

  loginCheck(id: string): Promise<LoginCheck> {
    return firstValueFrom(this.http.get<LoginCheck>(`${this.url}/${id}/login-check`));
  }

  select(id: string, data: SelectRequest): Promise<SelectResult> {
    return firstValueFrom(this.http.post<SelectResult>(`${this.url}/${id}/select`, data));
  }

  // ── VR4: every application linked to a user ──

  story(userId: string): Promise<{ applications: StoryApplication[] }> {
    return firstValueFrom(this.http.get<{ applications: StoryApplication[] }>(`${this.url}/story/${userId}`));
  }
}
