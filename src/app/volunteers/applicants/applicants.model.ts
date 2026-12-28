/** Volunteers › Applicants (Volunteer Intake VR1). Same shapes as big-api routers/volunteerApplicants.js. */
export type ApplicantList = 'shortlist' | 'maybe' | 'young-hold' | 'no' | 'unscored';
export type ApplicantStatus = 'new' | 'interview-scheduled' | 'interviewed' | 'selected' | 'deferred' | 'rejected';
export type SignalKey = 'effort' | 'responsibility' | 'lifeStage' | 'motivation' | 'handsOn';
export type Signals = Record<SignalKey, number | null>;

export const LISTS: ApplicantList[] = ['shortlist', 'maybe', 'young-hold', 'no', 'unscored'];
export const LIST_LABEL: Record<ApplicantList, string> = {
  shortlist: 'Shortlist', maybe: 'Maybe', 'young-hold': 'Young – hold', no: 'No', unscored: 'Not scored'
};
export const STATUSES: ApplicantStatus[] = ['new', 'interview-scheduled', 'interviewed', 'selected', 'deferred', 'rejected'];
export const STATUS_LABEL: Record<ApplicantStatus, string> = {
  new: 'New', 'interview-scheduled': 'Interview scheduled', interviewed: 'Interviewed',
  selected: 'Selected', deferred: 'Deferred', rejected: 'Rejected'
};
export const SIGNALS: { key: SignalKey; label: string }[] = [
  { key: 'effort', label: 'Effort' }, { key: 'responsibility', label: 'Responsibility' }, { key: 'lifeStage', label: 'Life stage' },
  { key: 'motivation', label: 'Motivation' }, { key: 'handsOn', label: 'Hands-on' }
];

export interface ApplicantRow {
  _id: string;
  rank: number;
  formRow: number;
  name: string;
  email: string;
  phone: string;
  list: ApplicantList;
  score: number | null;
  signals: Signals;
  pastBloom: boolean;
  topPreferences: string;
  vehicle: string;
  excel: string;
  status: ApplicantStatus;
  /** VR2: the call (null = none) and the interview score / state. */
  slotAt: string | null;
  slotMinutes: number | null;
  slotMode: InterviewMode | null;
  interviewerId: string | null;
  interviewerName: string;
  interviewScore: number | null;
  interviewState: InterviewState;
}

export type InterviewMode = 'call' | 'in-person';
export type InterviewState = 'none' | 'draft' | 'done';
export const MODE_LABEL: Record<InterviewMode, string> = { call: 'Phone call', 'in-person': 'In person' };
export const SLOT_MINUTES = [10, 15, 20, 30];

export type QuestionType = 'short' | 'long' | 'yesno' | 'choice' | 'rating';
export const QUESTION_TYPES: { key: QuestionType; label: string }[] = [
  { key: 'short', label: 'Short text' }, { key: 'long', label: 'Long text' }, { key: 'yesno', label: 'Yes / No' },
  { key: 'choice', label: 'Choice' }, { key: 'rating', label: 'Rating 1–5' }
];
export interface InterviewQuestion {
  _id?: string;
  text: string;
  type: QuestionType;
  options: string[];
  required: boolean;
  hidden: boolean;
  /** How many applicants answered it (from the server). */
  answers?: number;
}
export interface QuestionSet { canEdit: boolean; questions: InterviewQuestion[] }

export interface Interviewer { _id: string; name: string }

export interface ScheduleRequest {
  event: string;
  ids: string[];
  interviewer: string;
  date: string;
  from: string;
  to: string;
  minutes: number;
  mode: InterviewMode;
  place: string;
  dryRun?: boolean;
}
export interface SlotStep { at: string; busy: boolean; _id?: string; name?: string }
export interface LeftOut { _id: string; name: string; reason: string; at?: string }
export interface SchedulePreview { dryRun: true; interviewer: string; timeline: SlotStep[]; leftOut: LeftOut[]; capacity: number }
export interface ScheduleResult { scheduled: { _id: string; name: string; at: string }[]; leftOut: LeftOut[] }

export interface InterviewInfo {
  scheduledAt: string | null;
  minutes: number | null;
  mode: InterviewMode | null;
  place: string;
  interviewerId: string | null;
  interviewer: string;
  scheduledBy: string;
  answers: { question: string; text: string; value: string }[];
  score: number | null;
  notes: string;
  state: InterviewState;
  recordedBy: string;
  recordedAt: string | null;
}

/** A round = the event the volunteer form was for. */
export interface Round { _id: string; name: string; status: string; count?: number }

export interface ApplicantsPage {
  /** The round shown (null = nothing imported yet and no event asked). */
  event: Round | null;
  /** Every round that has applicants, archived events too. */
  rounds: Round[];
  canSetQuestions: boolean;
  /** The signed-in user's id ("My interviews"). */
  me: string;
  rows: ApplicantRow[];
}

export interface ApplicantDetail {
  _id: string;
  event: string;
  eventName: string;
  formRow: number;
  name: string;
  email: string;
  phone: string;
  submittedAt: string | null;
  answers: { question: string; answer: string }[];
  list: ApplicantList;
  score: number | null;
  signals: Signals;
  pastBloom: boolean;
  why: string;
  checkOnCall: string;
  yourCall: string;
  topPreferences: string;
  vehicle: string;
  excel: string;
  status: ApplicantStatus;
  importedAt: string | null;
  importedBy: string;
  interview: InterviewInfo;
  history: { action: string; at: string; by: string; from: string; to: string; reason: string }[];
}

/** What the import sends (read in the browser from the two xlsx files). */
export interface ResponsesSheet { headers: string[]; rows: { formRow: number; values: string[] }[] }
export interface ScoredTab { list: Exclude<ApplicantList, 'unscored'>; headers: string[]; rows: string[][] }

export interface ImportResult {
  created: number;
  updated: number;
  responses: number;
  scored: number;
  unscored: number;
  unmatched: number;
  skipped: number;
  byList: Record<ApplicantList, number>;
  dryRun?: boolean;
}
