import { initializeFirebase } from './services/firebase.js';
import { submitReturnRequest } from './services/returns.js';
import { startStripeCheckout } from './services/stripe.js';

export const integrations = {
  firebase: {
    enabled: true,
    initialize: initializeFirebase,
  },
  stripeCheckout: {
    enabled: true,
    start: startStripeCheckout,
  },
  returnRequests: {
    enabled: true,
    submit: submitReturnRequest,
  },
};
