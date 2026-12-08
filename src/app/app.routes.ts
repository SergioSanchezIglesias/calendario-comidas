import { Routes } from '@angular/router';
import { Home } from './home/home';
import { IngredientsPage } from './ingredients/ui/ingredients-page';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'ingredientes', component: IngredientsPage },
];
