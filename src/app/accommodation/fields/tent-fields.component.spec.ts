import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { BehaviorSubject, of } from 'rxjs';
import { SlidePanelComponent } from '../../shared/slide-panel/slide-panel.component';

import { TentFieldsComponent, miniOf } from './tent-fields.component';
import { TentFieldService } from '../tent-field.service';
import { EventService } from '../../core/event.service';
import { NotificationService } from '../../core/notification.service';

@Component({ selector: 'app-section-header', template: '' })
class SectionHeaderStubComponent {}

describe('TentFieldsComponent', () => {
  let fixture: ComponentFixture<TentFieldsComponent>;
  let c: TentFieldsComponent;
  let service: jasmine.SpyObj<TentFieldService>;

  const setup = async (canEdit: boolean) => {
    service = jasmine.createSpyObj('TentFieldService', ['list', 'create']);
    service.list.and.returnValue(of({
      fields: [{ _id: 'f1', event: 'e1', name: 'Shanti Field', rows: 20, cols: 30, paths: [[2, 0], [2, 1]], layoutVersion: 1, counts: { placed: 10, empty: 5, partly: 2, full: 3 },
        cells: [[0, 0, 'empty'], [0, 1, 'partly'], [1, 0, 'full'], [25, 0, 'full']] }],
      unplaced: 4, canEdit,
    }));
    await TestBed.configureTestingModule({
      imports: [FormsModule, MatIconModule, RouterTestingModule],
      declarations: [TentFieldsComponent, SectionHeaderStubComponent, SlidePanelComponent],
      providers: [
        { provide: TentFieldService, useValue: service },
        { provide: EventService, useValue: { activeEvent: new BehaviorSubject({ _id: 'e1', name: 'BiG 7.0' }) } },
        { provide: NotificationService, useValue: jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']) },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(TentFieldsComponent);
    c = fixture.componentInstance;
    fixture.detectChanges();
  };

  const el = () => fixture.nativeElement as HTMLElement;

  it('shows each field with its counts and fill bar', async () => {
    await setup(false);
    expect(service.list).toHaveBeenCalledWith('e1');
    expect(el().querySelector('.tf-card-name')!.textContent).toContain('Shanti Field');
    expect(el().textContent).toContain('5 empty');
    expect(c.share(c.fields[0], 'full')).toBe(30);
    expect(el().textContent).not.toContain('New field');
  });

  it('lets an editor create a field and opens it in edit mode', async () => {
    await setup(true);
    service.create.and.returnValue(of({ _id: 'f2', event: 'e1', name: 'Dhyan', rows: 8, cols: 9, paths: [], layoutVersion: 0 }));
    const nav = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    c.startAdd();
    c.form = { name: ' Dhyan ', rows: 8, cols: 9 };
    c.create();
    expect(service.create).toHaveBeenCalledWith({ event: 'e1', name: 'Dhyan', rows: 8, cols: 9 });
    expect(nav).toHaveBeenCalledWith(['/accommodation/fields', 'f2'], { queryParams: { edit: 1 } });
  });

  it('checks the name and size before sending', async () => {
    await setup(true);
    c.startAdd();
    c.form = { name: '', rows: 8, cols: 9 };
    c.create();
    expect(c.formError).toContain('name');
    c.form = { name: 'X', rows: 61, cols: 9 };
    c.create();
    expect(c.formError).toContain('1 to 60');
    expect(service.create).not.toHaveBeenCalled();
  });

  it('New field opens in a slide panel with a live size line (2026-12-06)', async () => {
    await setup(true);
    (el().querySelector('.tf-add') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(c.adding).toBeTrue();
    expect(el().querySelector('app-slide-panel .tf-new #tf-name')).not.toBeNull();
    expect(c.squares).toBe(100);
    expect(el().querySelector('.tf-size-line')!.textContent).toContain('10 × 10');
    c.form.rows = 61;
    expect(c.squares).toBe(0);
    c.cancelAdd();
    expect(c.adding).toBeFalse();
  });

  it('draws a mini map of each field on its card (2026-12-06)', async () => {
    await setup(false);
    const svg = el().querySelector('.tf-card .tf-mini svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 30 20');
    expect(svg.querySelectorAll('.mm-walk').length).toBe(2);
    // The cell outside the 20-row field is left out.
    expect(svg.querySelectorAll('.mm-tent').length).toBe(3);
    expect(svg.querySelectorAll('.mm-tent.partly').length).toBe(1);
    expect(svg.querySelectorAll('.mm-tent.full').length).toBe(1);
    expect(el().querySelector('.tf-mini')!.getAttribute('aria-label')).toContain('20 rows by 30 columns');
  });

  it('miniOf() draws an empty field as its ground only', () => {
    const m = miniOf({ _id: 'f', event: 'e', name: 'Empty', rows: 4, cols: 6, paths: [], layoutVersion: 0 });
    expect(m).toEqual({ viewBox: '0 0 6 4', paths: [], tents: [] });
  });
});
