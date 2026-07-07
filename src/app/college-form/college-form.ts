import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgxPaginationModule } from 'ngx-pagination';

@Component({
    selector: 'app-college-form',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule, NgxPaginationModule],
    templateUrl: './college-form.html',
    styleUrls: ['./college-form.css'],
})
export class CollegeForm {

    department: string[] = ['Mechanical', 'IT', 'Electrical', 'Other'];
    modeApplication: string[] = ['Counselling', 'Management'];
    capacity = 50;
    btnType = signal(false);
    selectedIndex = signal<number | null>(null);
    pendingDeleteIndex = signal<number | null>(null);
    showModal = signal(false);
    page = signal(0);
    currentPage = signal(1); // ngx-pagination uses 1-based pages
    pageSize = 5;
    studentCountExceeded = signal(false);
    tableData: any[] = [];

    remainingSeats: Record<string, Record<string, number>> = this.department.reduce((acc, dept) => {
        acc[dept] = this.modeApplication.reduce((macc, mode) => ({ ...macc, [mode]: this.capacity }), {} as Record<string, number>);
        return acc;
    }, {} as Record<string, Record<string, number>>);

    collegeForm = new FormGroup({
        clname: new FormControl(null, Validators.required),
        location: new FormControl(null, Validators.required),
        studentCount: new FormControl(null, [Validators.required, Validators.min(1)]),
        strength: new FormControl({ value: 0, disabled: true }),
        clstrength: new FormControl({ value: this.totalRemaining, disabled: true }),
        dept: new FormControl(null, Validators.required),
        strengthcount: new FormControl<number | null>({ value: null, disabled: true }),
        mode: new FormControl(null, Validators.required)
    });

    constructor() {
        // ensure currentPage and internal page signal stay in sync
        this.currentPage.set(this.page() + 1);
        this.collegeForm.get('dept')?.valueChanges.subscribe(() => this.updateSelectionValues());
        this.collegeForm.get('mode')?.valueChanges.subscribe(() => this.updateSelectionValues());
        this.collegeForm.get('studentCount')?.valueChanges.subscribe((count) => {
            const current = Number(count) || 0;
            this.studentCountExceeded.set(current > this.selectedCapacity);
            this.updateSelectionValues();
        });
        this.updateSelectionValues();
    }

    onPageChange(newPage: any) {
        const pageNum = Number(newPage) || 1;
        this.currentPage.set(pageNum);
        this.page.set(Math.max(0, pageNum - 1));
    }

    private updateSelectionValues() {
        const selectedRemaining = this.selectedCapacity;
        const currentCount = Number(this.collegeForm.get('studentCount')?.value) || 0;
        const hasSelection = !!this.collegeForm.get('dept')?.value && !!this.collegeForm.get('mode')?.value;

        this.studentCountExceeded.set(hasSelection ? currentCount > selectedRemaining : false);
        this.collegeForm.get('strengthcount')?.setValue(hasSelection ? selectedRemaining : null, { emitEvent: false });
        // Show overall filled strength (college-wide) in the top row
        this.collegeForm.get('strength')?.setValue(this.overallFilledPercentage, { emitEvent: false });
        this.collegeForm.get('clstrength')?.setValue(this.totalRemaining, { emitEvent: false });
    }

    get selectedCapacity() {
        const dept = this.collegeForm.get('dept')?.value;
        const mode = this.collegeForm.get('mode')?.value;
        if (!dept || !mode) {
            return 0;
        }

        const baseRemaining = this.remainingSeats[dept]?.[mode] ?? 0;
        const oldItem = this.editingItem;
        if (oldItem && oldItem.dept === dept && oldItem.mode === mode) {
            return baseRemaining + oldItem.studentCount;
        }

        return baseRemaining;
    }

    get totalRemaining() {
        const base = Object.values(this.remainingSeats).reduce((sum, modeMap) => sum + Object.values(modeMap).reduce((sub, value) => sub + value, 0), 0);
        return this.editingItem ? base + this.editingItem.studentCount : base;
    }

    get strengthPercentage() {
        const dept = this.collegeForm.get('dept')?.value;
        const mode = this.collegeForm.get('mode')?.value;
        const enteredCount = Number(this.collegeForm.get('studentCount')?.value) || 0;
        if (!dept || !mode || enteredCount <= 0) {
            return 0;
        }

        const used = this.capacity - this.selectedCapacity;
        return Math.round((used / this.capacity) * 100);
    }

    get initialTotalCapacity() {
        return this.department.length * this.modeApplication.length * this.capacity;
    }

    get overallFilledPercentage() {
        const initial = this.initialTotalCapacity;
        const remaining = this.totalRemaining;
        const used = Math.max(0, initial - remaining);
        return initial > 0 ? Math.round((used / initial) * 100) : 0;
    }

    get currentPageRows() {
        const start = this.page() * this.pageSize;
        return this.tableData.slice(start, start + this.pageSize);
    }

    get totalPages() {
        return Math.ceil(this.tableData.length / this.pageSize) || 1;
    }

    get pageArray() {
        return Array(this.totalPages);
    }

    get editingItem() {
        const index = this.selectedIndex();
        return index !== null ? this.tableData[index] : null;
    }

    editForm(index: any) {
        const item = this.tableData[index];
        if (!item) return;

        this.collegeForm.reset({
            clname: item.clname,
            location: item.location,
            studentCount: item.studentCount,
            dept: item.dept,
            mode: item.mode,
            strength: { value: item.percentageUsed, disabled: true },
            clstrength: { value: item.totalRemaining, disabled: true },
            strengthcount: { value: item.remainingSeats, disabled: true }
        });

        this.selectedIndex.set(index);
        this.updateSelectionValues();
        this.page.set(Math.floor(index / this.pageSize));
    }

    deleteForm(index: any) {
        this.pendingDeleteIndex.set(index);
        this.showModal.set(true);
    }

    confirmDelete() {
        const index = this.pendingDeleteIndex();
        if (index === null) {
            return;
        }

        this.tableData = this.tableData.filter((_, i) => i !== index);
        if (this.page() >= this.totalPages) {
            this.page.set(Math.max(0, this.totalPages - 1));
        }

        this.pendingDeleteIndex.set(null);
        this.showModal.set(false);
    }

    closeModal() {
        this.showModal.set(false);
        this.pendingDeleteIndex.set(null);
    }

    save() {
        const editingIndex = this.selectedIndex();
        const isEditing = editingIndex !== null;
        const oldItem = isEditing ? this.tableData[editingIndex] : null;

        this.collegeForm.markAllAsTouched();
        if (this.collegeForm.invalid || this.studentCountExceeded()) {
            return;
        }

        const dept = this.collegeForm.get('dept')?.value;
        const mode = this.collegeForm.get('mode')?.value;
        const studentCount = Number(this.collegeForm.get('studentCount')?.value) || 0;
        if (!dept || !mode || studentCount <= 0) {
            this.studentCountExceeded.set(true);
            return;
        }

        const availableSeats = this.getEffectiveRemainingSeats(dept, mode, oldItem);
        if (studentCount > availableSeats) {
            this.studentCountExceeded.set(true);
            return;
        }

        if (oldItem) {
            this.remainingSeats[oldItem.dept][oldItem.mode] += oldItem.studentCount;
        }

        const remaining = Math.max(0, this.remainingSeats[dept][mode] - studentCount);
        this.remainingSeats[dept][mode] = remaining;
        this.updateSelectionValues();

        const percentageUsed = Math.round(((this.capacity - remaining) / this.capacity) * 100);
        const record = {
            clname: this.collegeForm.get('clname')?.value,
            location: this.collegeForm.get('location')?.value,
            dept,
            mode,
            studentCount,
            remainingSeats: remaining,
            percentageUsed,
            totalRemaining: this.totalRemaining
        };

        if (isEditing && editingIndex !== null) {
            this.tableData[editingIndex] = record;
        } else {
            this.tableData.push(record);
        }

        this.selectedIndex.set(null);
        this.clearFormFields();
        this.updateSelectionValues();
        this.studentCountExceeded.set(false);
        this.page.set(this.totalPages - 1);
    }

    clearFormFields() {
        this.collegeForm.reset({
            clname: null,
            location: null,
            studentCount: null,
            dept: null,
            mode: null,
            strength: { value: 0, disabled: true },
            clstrength: { value: this.totalRemaining, disabled: true },
            strengthcount: { value: null, disabled: true }
        });

        this.collegeForm.markAsUntouched();
        this.collegeForm.markAsPristine();
    }

    clearForm() {
        const currentDept = this.collegeForm.get('dept')?.value;
        const currentMode = this.collegeForm.get('mode')?.value;

        this.collegeForm.reset({
            clname: null,
            location: null,
            studentCount: null,
            dept: currentDept,
            mode: currentMode,
            strength: { value: 0, disabled: true },
            clstrength: { value: this.totalRemaining, disabled: true },
            strengthcount: { value: this.selectedCapacity || null, disabled: true }
        });

        this.collegeForm.markAsUntouched();
        this.collegeForm.markAsPristine();
        this.updateSelectionValues();
    }

    private getEffectiveRemainingSeats(dept: string, mode: string, oldItem: any | null) {
        const baseRemaining = this.remainingSeats[dept]?.[mode] ?? 0;
        if (!oldItem) {
            return baseRemaining;
        }
        return oldItem.dept === dept && oldItem.mode === mode ? baseRemaining + oldItem.studentCount : baseRemaining;
    }

    prevPage() {
        if (this.page() > 0) {
            this.page.set(this.page() - 1);
        }
    }

    nextPage() {
        if (this.page() < this.totalPages - 1) {
            this.page.set(this.page() + 1);
        }
    }

    goToPage(index: number) {
        if (index >= 0 && index < this.totalPages) {
            this.page.set(index);
        }
    }
}
