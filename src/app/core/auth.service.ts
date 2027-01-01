//Service Used to call API to check the login Service at the backend

import { Injectable, Injector } from "@angular/core";
import { DepartmentAccess, User } from "./user.model";
import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { BehaviorSubject, Subject, catchError, pipe, tap, throwError } from "rxjs";
import { Router } from "@angular/router";
import { environment } from "src/environments/environment.development";
import { NotificationService } from "./notification.service";
import { PushService } from "./push.service";
import { DEFAULT_ACCESS_KEY, accessKey, isAccessKey } from "./access-keys";
import { OfflineStoreService } from "./offline/offline-store.service";
import { ConfirmationService } from "../shared/confirm-dialog/confirmation.service";

/** POST /login. mustChangePassword: nothing else works until they choose their own password. */
export interface LoginResponse { user: any; mustChangePassword?: boolean; }

@Injectable()
export class AuthService {
    loggedIn = false;
    url = environment.URL;


    user = new BehaviorSubject<User | null>(null);

    userLoggedInEmitter = new Subject<string>();
    loginErrorMessageEmitter = new Subject<string>();
    /** Signed in with a starting password: the login page asks for a new one first, then calls completeLogin(). */
    newPasswordNeeded = new Subject<LoginResponse>();

    constructor(private router: Router, private http: HttpClient, private notificationService: NotificationService,
                private pushService: PushService, private offlineStore: OfflineStoreService,
                private injector: Injector) {//private user1: User) {
    }

    private readonly permTiers = ['read', 'write', 'manage'];

    getUserPermissions(user: User): string[] | 'ALL' {
        if (['DEV', 'DIR'].includes(user.role)) return 'ALL';
        return user.permissions || [];
    }

    /** A department's access key — always one of the built-in keys
     *  (core/access-keys.ts): its stored `key` when that is a built-in one,
     *  otherwise "general" (no page access). The NAME is never used — same
     *  rule as big-api's deptKeyOf. */
    deptKeyOf(dept: { name?: string; key?: string } | null | undefined): string {
        if (!dept) return '';
        return isAccessKey(dept.key) ? dept.key! : DEFAULT_ACCESS_KEY;
    }

    // Effective module -> best tier, including a TL's automatic 'manage' over their own department(s)
    getEffectivePermissionMap(user: User): { [module: string]: 'read' | 'write' | 'manage' } {
        const map: { [module: string]: 'read' | 'write' | 'manage' } = {};
        const perms = this.getUserPermissions(user);
        if (perms !== 'ALL') {
            perms.forEach(p => {
                const [mod, action] = p.split(':');
                if (!mod || !this.permTiers.includes(action)) return;
                if (!map[mod] || this.permTiers.indexOf(action) > this.permTiers.indexOf(map[mod])) {
                    map[mod] = action as 'read' | 'write' | 'manage';
                }
            });
        }
        if (user.role === 'TL') {
            (user.departments || []).forEach(d => {
                const key = this.deptKeyOf(d.department);
                // Only keys that give something ("general" has no tiers).
                if (key && accessKey(key)?.tiers.length) map[key] = 'manage';
            });
        }
        return map;
    }

    hasPermission(user: User, required: string): boolean {
        if (this.getUserPermissions(user) === 'ALL') return true;
        const [reqModule, reqAction] = required.split(':');
        const reqLevel = this.permTiers.indexOf(reqAction);
        const level = this.getEffectivePermissionMap(user)[reqModule];
        return level !== undefined && this.permTiers.indexOf(level) >= reqLevel;
    }

    /** Member of the department with this fixed key (never matched by name). */
    inDepartmentKey(user: User, key: string): boolean {
        return (user.departments || []).some(d => this.deptKeyOf(d.department) === key);
    }

    /** Workshops (release 2), same rule as big-api utils/workshopAccess.js —
     *  Plan: DEV/DIR/ADMIN, the Workshop department's TL, workshop:manage. */
    canPlanWorkshops(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        if (user.role === 'TL' && this.inDepartmentKey(user, 'workshop')) return true;
        return (user.permissions || []).includes('workshop:manage');
    }

    /** Run: the Plan group, every Workshop department member, workshop:write. */
    canRunWorkshops(user: User | null): boolean {
        if (!user) return false;
        if (this.canPlanWorkshops(user) || this.inDepartmentKey(user, 'workshop')) return true;
        return (user.permissions || []).includes('workshop:write');
    }

    /** Reports (with names): the Run group and workshop:read (any tier). */
    canReadWorkshops(user: User | null): boolean {
        if (!user) return false;
        return this.canRunWorkshops(user) || (user.permissions || []).some(p => p.startsWith('workshop:')) || this.isHelpdesk(user);
    }

    /** Hospitality (H1), same rule as big-api utils/hospitalityAccess.js —
     *  DEV/DIR/ADMIN, the Hospitality department's TL, hospitality:manage. */
    canManageHospitality(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        if (user.role === 'TL' && this.inDepartmentKey(user, 'hospitality')) return true;
        return (user.permissions || []).includes('hospitality:manage');
    }

    /** Medical Desk (MEDICAL_CONTEXT.md), same rule as big-api utils/medicalAccess.js —
     *  DEV, DIR, the Medical department (key `medical`), medical:<any tier>. Never ADMIN. */
    canUseMedical(user: User | null): boolean {
        if (!user || user.role === 'ADMIN') return false;
        if (['DEV', 'DIR'].includes(user.role)) return true;
        if (this.inDepartmentKey(user, 'medical')) return true;
        return (user.permissions || []).some(p => p.startsWith('medical:'));
    }

    /** WASH (WASH_CONTEXT.md), same rule as big-api utils/washAccess.js —
     *  Manage (Setup): DEV/DIR/ADMIN, the WASH department's TL, wash:manage. */
    canManageWash(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        if (user.role === 'TL' && this.inDepartmentKey(user, 'wash')) return true;
        return (user.permissions || []).includes('wash:manage');
    }

    /** Log (Refilled / Cleaned / …): the Manage group, every WASH member, wash:write. */
    canLogWash(user: User | null): boolean {
        if (!user) return false;
        if (this.canManageWash(user) || this.inDepartmentKey(user, 'wash')) return true;
        return (user.permissions || []).includes('wash:write');
    }

    /** View (Monitor, no buttons): the Log group and wash:read (any tier). */
    canViewWash(user: User | null): boolean {
        if (!user) return false;
        return this.canLogWash(user) || (user.permissions || []).some(p => p.startsWith('wash:')) || this.isHelpdesk(user);
    }

    /** Music › Stages: same rule as big-api utils/musicAccess.js — DEV/DIR/ADMIN, the Music TL, music:manage. */
    canManageMusic(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        if (user.role === 'TL' && this.inDepartmentKey(user, 'music')) return true;
        return (user.permissions || []).includes('music:manage');
    }

    /** Music › acts and slots: the Manage group and music:write. Members alone only view. */
    canEditMusic(user: User | null): boolean {
        if (!user) return false;
        return this.canManageMusic(user) || (user.permissions || []).includes('music:write');
    }

    /** Music › Planner and Setup (view): the Edit group, every Music member, any music grant, Helpdesk. */
    canViewMusic(user: User | null): boolean {
        if (!user) return false;
        return this.canEditMusic(user) || this.inDepartmentKey(user, 'music') ||
            (user.permissions || []).some(p => p.startsWith('music:')) || this.isHelpdesk(user);
    }

    /** Volunteers page, same rule as big-api utils/volunteerAccess.js. The Volunteer
     *  department is the Unassigned pool, so being a MEMBER gives nothing.
     *  Assign (move / free): DEV/DIR/ADMIN, the Volunteer department's TL, volunteer:write and up. */
    canAssignVolunteers(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        if (user.role === 'TL' && this.inDepartmentKey(user, 'volunteer')) return true;
        return (user.permissions || []).some(p => p === 'volunteer:write' || p === 'volunteer:manage');
    }

    /** Announcements page and the full Tasks list, same rule as big-api utils/helpdeskAccess.js:
     *  DEV/DIR/ADMIN, every member of a Helpdesk department (key `helpdesk`), helpdesk:manage. */
    canAnnounce(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        return this.isHelpdesk(user);
    }

    /** Helpdesk: every member of a Helpdesk department (key `helpdesk`), or helpdesk:manage.
     *  HD2: Helpdesk sees the other sections read-only (same rule as big-api isHelpdeskUser);
     *  never Medical Desk, revenue, Email Report or UAT Reset. */
    isHelpdesk(user: User | null): boolean {
        if (!user) return false;
        return this.inDepartmentKey(user, 'helpdesk') || (user.permissions || []).includes('helpdesk:manage');
    }

    /** Box Office staff: DEV/DIR/ADMIN, Box Office members, any box-office grant. */
    isBoxOfficeStaff(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        return this.inDepartmentKey(user, 'box-office') || this.hasPermission(user, 'box-office:read');
    }

    /**
     * Box Office desk work (Spot Registration, edit, Admit, bands, tents) — same
     * rule as big-api's middleware/bandAuth.js (user-approved 2026-11-15):
     * DEV/DIR/ADMIN, Box Office members, "box-office:write" or higher.
     */
    canWorkBoxOffice(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        return this.inDepartmentKey(user, 'box-office') || this.hasPermission(user, 'box-office:write');
    }

    /** Bulk Upload: DEV/DIR/ADMIN, the Box Office Team Lead, "box-office:manage". */
    canManageBoxOffice(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        if ((user.permissions || []).includes('box-office:manage')) return true;
        return user.role === 'TL' && this.inDepartmentKey(user, 'box-office');
    }

    /** Sees Box Office but changes nothing: Helpdesk, or a "box-office:read" grant alone. */
    boxOfficeReadOnly(user: User | null): boolean {
        return !!user && !this.canWorkBoxOffice(user);
    }

    /** Hospitality's read-only pages (Today, Guests, Report, Stay): the Manage group and Helpdesk. */
    canViewHospitality(user: User | null): boolean {
        return this.canManageHospitality(user) || this.isHelpdesk(user);
    }

    /** View (the page and profiles): the Assign group and volunteer:read. */
    canViewVolunteers(user: User | null): boolean {
        if (!user) return false;
        return this.canAssignVolunteers(user) || (user.permissions || []).includes('volunteer:read') || this.isHelpdesk(user);
    }

    /** Volunteers › Applicants (Volunteer Intake, user 2026-12-28), same rule as big-api utils/intakeAccess.js:
     *  DEV/DIR/ADMIN and the Volunteer department's TL only — a volunteer grant or Helpdesk gives nothing. */
    canUseApplicants(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        return user.role === 'TL' && this.inDepartmentKey(user, 'volunteer');
    }

    /** Accommodation (key `tenting`), same rule as big-api utils/tentingAccess.js —
     *  Read (see Setup, Inventory, Fields): DEV/DIR/ADMIN, every Tenting member, tenting:read and up. */
    canReadTenting(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        return this.inDepartmentKey(user, 'tenting') || this.hasPermission(user, 'tenting:read') || this.isHelpdesk(user);
    }

    /** Write (create / edit / delete units, vacate): DEV/DIR/ADMIN, the Tenting TL, tenting:write and up.
     *  (hasPermission counts a TL's automatic Manage on their own key.) */
    canWriteTenting(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        return this.hasPermission(user, 'tenting:write');
    }

    /** Manage (create, change and lay out tent fields): DEV/DIR/ADMIN, the Tenting TL, tenting:manage. */
    canManageTentFields(user: User | null): boolean {
        if (!user) return false;
        if (['DEV', 'DIR', 'ADMIN'].includes(user.role)) return true;
        return this.hasPermission(user, 'tenting:manage');
    }

    /** Vacate a tent slot: the Tenting Write group, or Box Office Write (as before). */
    canVacateTents(user: User | null): boolean {
        if (!user) return false;
        return this.canWriteTenting(user) || this.hasPermission(user, 'box-office:write');
    }

    get currentUser$() { return this.user.asObservable(); }
    get currentUser(): User | null { return this.user.value; }

    isAuthenticated() {
        // debugger;
        // const promise = new Promise(
        //     (resolve, reject) => {
        //         setTimeout(() => {
        //             resolve(this.loggedIn);
        //         }, 800);
        //     }
        // );
        // debugger;
        // return promise;
        return localStorage.getItem("IsLoggedIn")

    }

    getUserDetails(id: string) {
        // user1.name = 'AdminUser';
        // user1.role = 'Admin';
        // user1.userId = 'Admin123';
        this.http.get<User>(this.url + '/user/me/' + id)
        return this.user;
    }

    signUp(signUpDetails) {
        this.http.post<{user:User, token:string}>(this.url + "/signUp", signUpDetails)
            .pipe(catchError(this.handleError), tap(resData => {
                    const user = new User(resData.user._id, 
                        resData.user.name, resData.user.email, 
                        resData.user.bookingId, resData.user.role, 
                        resData.user.ticketId, resData.token);
                }))

    }

    logIn(loginDetails) {
        this.http.post<LoginResponse>(this.url + "/login", loginDetails)
            .pipe(catchError(this.handleError))
            .subscribe(response => {
                if (response.mustChangePassword) this.newPasswordNeeded.next(response);
                else this.completeLogin(response);
            }, error => {
                this.loggedIn = false;
                this.notificationService.openErrorSnackBar(error);
                this.loginErrorMessageEmitter.next(error);
            });
    }

    /** The app counts as signed in from here on. */
    completeLogin(resData: LoginResponse, message = 'Login Successful') {
        const roleName = resData.user.role?.name || resData.user.role;
        this.handleAuthentication(resData.user._id,
            resData.user.name, resData.user.email,
            resData.user.bookingId, roleName,
            resData.user.ticketId, resData.user.departments || [],
            resData.user.permissions || []);
        this.loggedIn = true;
        localStorage.setItem("IsLoggedIn", 'true');
        this.userLoggedInEmitter.next('response.');
        this.notificationService.openSucessSnackBar(message);
        this.router.navigate(['']);
    }

    /** Leaving the "choose a new password" step: ends the session on the server only. */
    endSession() {
        this.http.post(this.url + '/user/logout', {}).subscribe({ error: () => { } });
    }

    autoLogin() {
        const raw = localStorage.getItem('userData');
        if (!raw) return;

        const userData: {
            _id: string,
            name: string,
            email: string,
            bookingId: string,
            role: string,
            ticketId: string,
            departments: DepartmentAccess[],
            permissions: string[]
        } = JSON.parse(raw);

        if (!userData) return;

        const loadedUser = new User(
            userData.name, userData.email, userData.bookingId,
            userData.role, userData.ticketId, '', userData._id,
            undefined, userData.departments || [], userData.permissions || []
        );
        this.user.next(loadedUser);
    }

    logOut() {
        // PWA Phase 3: changes saved offline and not sent yet are removed on
        // logout — ask first. (Nothing waiting → logs out straight away.)
        const waiting = this.user.value ? this.offlineStore.pendingNow : 0;
        if (waiting > 0) {
            const one = waiting === 1;
            this.injector.get(ConfirmationService).confirm({
                title: 'Log out?',
                message: `${waiting} change${one ? '' : 's'} saved on this device ${one ? 'has' : 'have'} not been sent yet. `
                    + `Logging out removes ${one ? 'it' : 'them'} for good.`,
                note: 'Stay logged in and connect to the internet to send them.',
                confirmText: 'Log out and remove',
                cancelText: 'Stay logged in',
                danger: true
            }).subscribe(ok => { if (ok) this.finishLogOut(); });
            return;
        }
        this.finishLogOut();
    }

    private finishLogOut() {
        // PWA Phase 3: nothing offline stays on the device after a deliberate logout.
        this.offlineStore.clearAll();
        // PWA Phase 2: if this device gets notifications, switch them off first
        // (needs the still-valid session), then end the session on the server.
        const endSession = () => this.http.post(this.url + '/user/logout', {}).subscribe();
        if (this.pushService.hasDeviceSubscription) {
            this.pushService.cleanupOnLogout().finally(endSession);
        } else {
            endSession();
        }
        this.loggedIn = false;
        localStorage.removeItem('IsLoggedIn');
        localStorage.removeItem('userData');
        this.user.next(null);
        this.router.navigate(['/login']);
    }

    // Called by AuthInterceptorService when an API call comes back 401 while
    // the app still thinks it's logged in (cookie expired/invalidated
    // server-side without the SPA knowing). Local cleanup only — deliberately
    // does NOT call /user/logout, since the server has already invalidated
    // the session; hitting that endpoint would just 401 again and risk a loop.
    handleSessionExpired() {
        if (!this.user.value) return; // already logged out — nothing to do, avoids re-triggering
        // PWA Phase 3: saved copies go; changes waiting to be sent stay and
        // are sent once the same user logs in again.
        this.offlineStore.clearCache();
        this.loggedIn = false;
        localStorage.removeItem('IsLoggedIn');
        localStorage.removeItem('userData');
        this.user.next(null);
        this.notificationService.openErrorSnackBar('Your session has expired. Please log in again.');
        this.router.navigate(['/login']);
    }

    private handleError(errorRes: HttpErrorResponse) {
        // B-028: a field check failing on the server answers { errors: [{ msg }] }, not { message }.
        const fieldMsg = errorRes.error?.errors?.[0]?.msg;
        let errorMessage = errorRes.error?.message || fieldMsg || "An unknown error occured";
        if (fieldMsg && !errorRes.error?.message) return throwError(() => new Error(fieldMsg));
        if (!errorRes.error || !errorRes.error.message) {
            return throwError(errorMessage);
        }
        return throwError(() => new Error(errorMessage));
    }

    /** My Profile: after renaming yourself, the sidebar and saved session show the new name. */
    updateOwnName(name: string): void {
        const u = this.user.value;
        if (!u) return;
        const next = Object.assign(Object.create(Object.getPrototypeOf(u)), u, { name }) as User;
        this.user.next(next);
        localStorage.setItem('userData', JSON.stringify(next));
    }

    private handleAuthentication(id: string, name: string, email: string, bookingId: string, role: string, ticketId: string, departments: DepartmentAccess[] = [], permissions: string[] = []) {
        const user = new User(name, email, '', role, '', '', id, undefined, departments, permissions);
        this.user.next(user);
        localStorage.setItem('userData', JSON.stringify(user));
    }
}

