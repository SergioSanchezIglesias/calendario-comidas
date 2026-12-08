import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { provideIngredients } from './ingredients/infrastructure/ingredients.providers';
import { providePersistence } from './shared/persistence/persistence.providers';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    providePersistence(),
    provideIngredients(),
  ],
};
