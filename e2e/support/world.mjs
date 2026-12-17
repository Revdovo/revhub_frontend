import { setWorldConstructor, World, setDefaultTimeout } from '@cucumber/cucumber';

setDefaultTimeout(30_000);

export class RevHubWorld extends World {
  browser = null;
  context = null;
  page = null;
  baseUrl = process.env.E2E_BASE_URL || 'http://127.0.0.1:4173';
  state = {
    user: null,
    cart: [],
    favorites: [],
    orders: [],
    chatMessages: [],
    holds: [],
    lastResponse: null,
  };
}

setWorldConstructor(RevHubWorld);
