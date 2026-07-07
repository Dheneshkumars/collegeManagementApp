import { Routes } from '@angular/router';
import { CollegeForm } from './college-form/college-form';
import { NotFound } from './not-found/not-found';

export const routes: Routes = [
    {
        path:'form',
        component:CollegeForm
    },
    {
        path:'',
        component: CollegeForm
    },
    {
        path:'**',
        component:NotFound
    }
];
