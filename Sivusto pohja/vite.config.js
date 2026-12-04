import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('./frontend', import.meta.url));

export default defineConfig({
  root,
  envDir: root,
  build: {
    outDir: resolve(root, '../dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        store: resolve(root, 'index.html'),
        product: resolve(root, 'product/index.html'),
        cart: resolve(root, 'cart/index.html'),
        checkout: resolve(root, 'checkout/index.html'),
        account: resolve(root, 'account/index.html'),
        returns: resolve(root, 'returns/index.html'),
        admin: resolve(root, 'admin/index.html'),
        contact: resolve(root, 'contact/index.html'),
        shipping: resolve(root, 'shipping/index.html'),
        returnsPolicy: resolve(root, 'returns-policy/index.html'),
        privacy: resolve(root, 'privacy/index.html'),
      },
    },
  },
});
