import { Routes } from '@angular/router';
import { DishesPage } from './dishes/ui/dishes-page';
import { Home } from './home/home';
import { IngredientsPage } from './ingredients/ui/ingredients-page';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'ingredientes', component: IngredientsPage },
  { path: 'platos', component: DishesPage },
];
