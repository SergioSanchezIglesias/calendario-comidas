import { Routes } from '@angular/router';
import { CalendarPage } from './calendar/ui/calendar-page';
import { DishesPage } from './dishes/ui/dishes-page';
import { IngredientsPage } from './ingredients/ui/ingredients-page';
import { ShoppingPage } from './shopping/ui/shopping-page';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'calendario' },
  { path: 'calendario', component: CalendarPage },
  { path: 'lista-compra', component: ShoppingPage },
  { path: 'platos', component: DishesPage },
  { path: 'ingredientes', component: IngredientsPage },
];
