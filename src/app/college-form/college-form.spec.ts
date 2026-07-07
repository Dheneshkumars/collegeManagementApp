import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CollegeForm } from './college-form';

describe('CollegeForm', () => {
  let component: CollegeForm;
  let fixture: ComponentFixture<CollegeForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CollegeForm]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CollegeForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
