import { createStore } from "./modules/store.js";
import { renderApp } from "./modules/ui.js";

const store = createStore();
renderApp({ store });
window.__financeAppReady = true;

