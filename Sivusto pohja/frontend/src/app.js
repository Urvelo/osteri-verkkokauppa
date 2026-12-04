import { addToCart, cartCount, cartTotal, changeQuantity, clearCart, getCart } from './services/cart.js';
import { getProducts, removeProduct, saveProduct } from './services/catalog.js';
import { getCustomerOrders } from './services/orders.js';
import { collection, getDocs, orderBy, query } from 'firebase/firestore/lite';
import { hasFirebaseConfig, initializeFirebase } from './services/firebase.js';
import { integrations } from './integrations.js';
import './styles.css';

const page = document.body.dataset.page;
const siteName = import.meta.env.VITE_SITE_NAME || 'Oma verkkokauppa';
const adminEmail = String(import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase();
const contactEmail = String(import.meta.env.VITE_CONTACT_EMAIL || '').trim();
const toast = document.querySelector('#toast');
let services = null;
let products = [];
let authApiPromise;
let toastTimer;

function node(tag, className = '', text) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
}

function euro(value) {
  return new Intl.NumberFormat('fi-FI', { style: 'currency', currency: 'EUR' }).format(Number(value) || 0);
}

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3500);
}

function addLink(parent, href, label, className = '') {
  const link = node('a', className, label);
  link.href = href;
  parent.append(link);
  return link;
}

function buildChrome() {
  document.title = `${document.title} | ${siteName}`;
  const header = document.querySelector('#siteHeader');
  const brand = node('a', 'brand', siteName);
  brand.href = '/';
  header.append(brand);

  const nav = node('nav', 'main-nav');
  nav.setAttribute('aria-label', 'Päänavigaatio');
  addLink(nav, '/', 'Kauppa');
  addLink(nav, '/contact/', 'Yhteystiedot');
  addLink(nav, '/account/', 'Oma tili');
  addLink(nav, '/admin/', 'Hallinta');
  header.append(nav);

  const cartLink = addLink(header, '/cart/', `Ostoskori ${cartCount()}`, 'cart-button');
  cartLink.setAttribute('aria-label', `Ostoskori, ${cartCount()} tuotetta`);

  const footer = document.querySelector('#siteFooter');
  footer.append(node('span', '', siteName));
  const footerLinks = node('nav', 'footer-links');
  footerLinks.setAttribute('aria-label', 'Lisätiedot');
  addLink(footerLinks, '/shipping/', 'Toimitus');
  addLink(footerLinks, '/returns-policy/', 'Palautukset');
  addLink(footerLinks, '/privacy/', 'Tietosuoja');
  addLink(footerLinks, '/contact/', 'Yhteystiedot');
  footer.append(footerLinks);
}

function setStatus(id, message, className = 'muted') {
  const target = document.querySelector(`#${id}`);
  if (target) {
    target.className = className;
    target.textContent = message;
  }
}

function productCard(product) {
  const card = node('article', 'product-card');
  if (product.imageUrl) {
    const image = node('img', 'product-image');
    image.src = product.imageUrl;
    image.alt = product.name;
    image.loading = 'lazy';
    image.addEventListener('error', () => image.remove(), { once: true });
    card.append(image);
  } else {
    card.append(node('div', 'product-image product-image-placeholder', 'Tuotekuva'));
  }

  const details = node('div', 'product-details');
  const title = node('h3');
  addLink(title, `/product/?id=${encodeURIComponent(product.id)}`, product.name);
  details.append(title);
  if (product.description) details.append(node('p', 'product-description', product.description));
  const bottom = node('div', 'product-bottom');
  bottom.append(node('strong', 'product-price', euro(product.price)));
  const addButton = node('button', 'button button-primary', 'Lisää koriin');
  addButton.type = 'button';
  addButton.addEventListener('click', () => {
    addToCart(product);
    updateCartLink();
    showToast(`${product.name} lisätty ostoskoriin.`);
  });
  bottom.append(addButton);
  details.append(bottom);
  card.append(details);
  return card;
}

function updateCartLink() {
  const link = document.querySelector('.cart-button');
  if (!link) return;
  link.textContent = `Ostoskori ${cartCount()}`;
  link.setAttribute('aria-label', `Ostoskori, ${cartCount()} tuotetta`);
}

async function loadProducts(includeHidden = false) {
  if (!services) throw new Error('Firebase-asetukset puuttuvat.');
  return getProducts(services.db, includeHidden);
}

async function initializeStore() {
  const grid = document.querySelector('#productGrid');
  if (!services) {
    setStatus('catalogStatus', 'Aseta Firebase frontend/.env-tiedostoon.');
    return;
  }
  try {
    products = await loadProducts();
    setStatus('catalogStatus', `${products.length} tuotetta`);
    grid.replaceChildren();
    if (!products.length) {
      grid.append(node('p', 'empty-state', 'Valikoimassa ei ole vielä tuotteita.'));
      return;
    }
    products.forEach((product) => grid.append(productCard(product)));
  } catch (error) {
    console.error('Tuotteiden lataus epäonnistui:', error);
    setStatus('catalogStatus', `Tuotteiden lataus epäonnistui: ${error.message}`, 'error-message');
  }
}

async function initializeProduct() {
  const detail = document.querySelector('#productDetail');
  const id = new URLSearchParams(window.location.search).get('id');
  if (!id || !services) {
    setStatus('productStatus', id ? 'Firebase-asetukset puuttuvat.' : 'Tuotetta ei valittu.', 'error-message');
    return;
  }

  try {
    const items = await loadProducts();
    const product = items.find((item) => item.id === id);
    if (!product) {
      setStatus('productStatus', 'Tuotetta ei löytynyt.', 'error-message');
      return;
    }
    document.title = `${product.name} | ${siteName}`;
    setStatus('productStatus', '');
    detail.replaceChildren();
    if (product.imageUrl) {
      const image = node('img', 'detail-image');
      image.src = product.imageUrl;
      image.alt = product.name;
      detail.append(image);
    }
    const info = node('div', 'detail-info');
    info.append(node('p', 'eyebrow', 'Tuotetiedot'), node('h1', '', product.name));
    if (product.description) info.append(node('p', 'product-description', product.description));
    info.append(node('strong', 'detail-price', euro(product.price)));
    const addButton = node('button', 'button button-primary', 'Lisää ostoskoriin');
    addButton.type = 'button';
    addButton.addEventListener('click', () => {
      addToCart(product);
      updateCartLink();
      showToast('Tuote lisätty ostoskoriin.');
    });
    info.append(addButton);
    detail.append(info);
  } catch (error) {
    console.error('Tuotteen lataus epäonnistui:', error);
    setStatus('productStatus', `Tuotteen lataus epäonnistui: ${error.message}`, 'error-message');
  }
}

function cartRow(item, onChange) {
  const row = node('article', 'cart-item');
  const info = node('div', 'cart-item-info');
  info.append(node('strong', '', item.name), node('span', 'muted', `${euro(item.price)} / kpl`));
  const controls = node('div', 'quantity-controls');
  const minus = node('button', 'quantity-button', '−');
  minus.type = 'button';
  minus.setAttribute('aria-label', `Vähennä tuotetta ${item.name}`);
  minus.addEventListener('click', () => { changeQuantity(item.id, -1); onChange(); });
  const quantity = node('span', '', String(item.quantity));
  const plus = node('button', 'quantity-button', '+');
  plus.type = 'button';
  plus.setAttribute('aria-label', `Lisää tuotetta ${item.name}`);
  plus.addEventListener('click', () => { changeQuantity(item.id, 1); onChange(); });
  controls.append(minus, quantity, plus);
  row.append(info, controls, node('strong', '', euro(item.price * item.quantity)));
  return row;
}

function initializeCartPage() {
  const list = document.querySelector('#cartPageItems');
  const total = document.querySelector('#cartPageTotal');
  const checkout = document.querySelector('#cartCheckoutLink');
  const draw = () => {
    list.replaceChildren();
    if (!getCart().length) {
      list.append(node('p', 'empty-state', 'Ostoskori on tyhjä.'));
      checkout.hidden = true;
    } else {
      getCart().forEach((item) => list.append(cartRow(item, draw)));
      checkout.hidden = false;
    }
    total.textContent = euro(cartTotal());
    updateCartLink();
  };
  draw();
}

function initializeCheckout() {
  const list = document.querySelector('#checkoutItems');
  const button = document.querySelector('#checkoutButton');
  const status = document.querySelector('#checkoutStatus');
  if (!services) status.textContent = 'Kassa vaatii Firebase-asetukset frontend/.env-tiedostoon.';
  if (!integrations.stripeCheckout.enabled) status.textContent = 'Maksuliitännäinen on poistettu käytöstä integrations.js-tiedostossa.';
  const draw = () => {
    list.replaceChildren();
    if (!getCart().length) {
      list.append(node('p', 'empty-state', 'Ostoskori on tyhjä.'));
      button.disabled = true;
    } else {
      getCart().forEach((item) => list.append(cartRow(item, draw)));
      button.disabled = !services || !integrations.stripeCheckout.enabled;
    }
    document.querySelector('#checkoutTotal').textContent = euro(cartTotal());
  };
  draw();
  if (!integrations.stripeCheckout.enabled) {
    status.textContent = 'Maksuliitännäinen on poistettu käytöstä integrations.js-tiedostossa.';
  }
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = 'Avataan turvallista maksua...';
    try {
      await integrations.stripeCheckout.start(services.app, getCart());
    } catch (error) {
      console.error('Kassalle siirtyminen epäonnistui:', error);
      status.textContent = `Kassalle siirtyminen epäonnistui: ${error.message}`;
      button.disabled = false;
    }
  });
}

async function getAuthContext() {
  if (!services) throw new Error('Firebase-asetukset puuttuvat.');
  authApiPromise ||= import('firebase/auth');
  const api = await authApiPromise;
  return {
    api,
    auth: api.getAuth(services.app),
    provider: new api.GoogleAuthProvider(),
  };
}

function authButtons(container, context, user) {
  container.replaceChildren();
  if (!user) {
    const login = node('button', 'button button-primary', 'Kirjaudu Googlella');
    login.type = 'button';
    login.addEventListener('click', async () => {
      try {
        await context.api.signInWithPopup(context.auth, context.provider);
      } catch (error) {
        console.error('Google-kirjautuminen epäonnistui:', error);
        showToast(`Kirjautuminen epäonnistui: ${error.message}`);
      }
    });
    container.append(login);
    return;
  }

  container.append(node('span', 'signed-in-label', user.email || 'Kirjautunut'));
  const logout = node('button', 'button button-secondary button-small', 'Kirjaudu ulos');
  logout.type = 'button';
  logout.addEventListener('click', () => context.api.signOut(context.auth).catch((error) => showToast(error.message)));
  container.append(logout);
}

function showOrders(list, orders) {
  list.replaceChildren();
  if (!orders.length) {
    list.append(node('p', 'empty-state', 'Tälle tilille ei löytynyt tilauksia.'));
    return;
  }
  orders.forEach((order) => {
    const card = node('article', 'order-card');
    card.append(node('h2', '', `Tilaus ${order.id}`));
    card.append(node('p', 'muted', `${order.status || 'Maksettu'} · ${euro(order.total)} ${String(order.currency || 'EUR').toUpperCase()}`));
    const items = node('ul', 'order-items');
    (order.items || []).forEach((item) => items.append(node('li', '', `${item.name || 'Tuote'} × ${item.quantity || 0}`)));
    card.append(items);
    list.append(card);
  });
}

async function initializeAccount() {
  const container = document.querySelector('#accountAuth');
  const status = document.querySelector('#accountStatus');
  const list = document.querySelector('#orderList');
  try {
    const context = await getAuthContext();
    authButtons(container, context, null);
    context.api.onAuthStateChanged(context.auth, async (user) => {
      authButtons(container, context, user);
      list.replaceChildren();
      if (!user) {
        status.textContent = 'Kirjaudu Google-tilillä nähdäksesi tilaushistoriasi.';
        return;
      }
      status.textContent = 'Ladataan tilauksia...';
      try {
        const orders = await getCustomerOrders(services.db, user.uid);
        status.textContent = '';
        showOrders(list, orders);
      } catch (error) {
        console.error('Tilaushistorian lataus epäonnistui:', error);
        status.textContent = `Tilaushistorian lataus epäonnistui: ${error.message}`;
      }
    });
  } catch (error) {
    status.textContent = error.message;
  }
}

async function initializeReturns() {
  const container = document.querySelector('#returnsAuth');
  const status = document.querySelector('#returnsStatus');
  const form = document.querySelector('#returnForm');
  const orderSelect = document.querySelector('#returnOrder');
  try {
    const context = await getAuthContext();
    authButtons(container, context, null);
    context.api.onAuthStateChanged(context.auth, async (user) => {
      form.hidden = !user;
      if (!user) {
        status.textContent = 'Kirjaudu sisään nähdäksesi tilauksesi ja tehdäksesi palautuspyynnön.';
        return;
      }
      status.textContent = 'Ladataan tilauksia...';
      try {
        const orders = await getCustomerOrders(services.db, user.uid);
        orderSelect.replaceChildren(new Option('Valitse tilaus', ''));
        orders.forEach((order) => orderSelect.add(new Option(`${order.id} — ${euro(order.total)}`, order.id)));
        status.textContent = orders.length ? '' : 'Tililtä ei löytynyt palautuspyyntöön sopivaa tilausta.';
        form.hidden = !orders.length || !integrations.returnRequests.enabled;
        if (!integrations.returnRequests.enabled) status.textContent = 'Palautusliitännäinen on poistettu käytöstä integrations.js-tiedostossa.';
      } catch (error) {
        console.error('Palautusten tilausten lataus epäonnistui:', error);
        status.textContent = `Tilausten lataus epäonnistui: ${error.message}`;
      }
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      try {
        await integrations.returnRequests.submit(services.app, {
          orderId: orderSelect.value,
          reason: document.querySelector('#returnReason').value,
          description: document.querySelector('#returnDescription').value,
        });
        form.reset();
        status.textContent = 'Palautuspyyntö vastaanotettu. Asiakaspalvelu käsittelee sen.';
      } catch (error) {
        console.error('Palautuspyynnön lähetys epäonnistui:', error);
        status.textContent = `Palautuspyynnön lähetys epäonnistui: ${error.message}`;
      } finally {
        submit.disabled = false;
      }
    });
  } catch (error) {
    status.textContent = error.message;
  }
}

function adminProductRow(product, refresh) {
  const row = node('div', 'admin-product-row');
  const info = node('div', 'admin-product-info');
  info.append(node('strong', '', product.name), node('span', 'muted', `${euro(product.price)} · ${product.active ? 'Näkyvissä' : 'Piilotettu'}`));
  const actions = node('div', 'admin-actions');
  const edit = node('button', 'button button-secondary button-small', 'Muokkaa');
  edit.type = 'button';
  edit.addEventListener('click', () => {
    document.querySelector('#editingProductId').value = product.id;
    document.querySelector('#productName').value = product.name;
    document.querySelector('#productPrice').value = String(product.price);
    document.querySelector('#productDescription').value = product.description || '';
    document.querySelector('#productImage').value = product.imageUrl || '';
    document.querySelector('#productActive').checked = product.active === true;
    document.querySelector('#productFormTitle').textContent = 'Muokkaa tuotetta';
    document.querySelector('#cancelEdit').hidden = false;
    document.querySelector('#productForm').scrollIntoView({ behavior: 'smooth' });
  });
  const remove = node('button', 'button button-danger button-small', 'Poista');
  remove.type = 'button';
  remove.addEventListener('click', async () => {
    if (!window.confirm(`Poistetaanko tuote "${product.name}"?`)) return;
    try {
      await removeProduct(services.db, product.id);
      await refresh();
      showToast('Tuote poistettu.');
    } catch (error) {
      showToast(`Poisto epäonnistui: ${error.message}`);
    }
  });
  actions.append(edit, remove);
  row.append(info, actions);
  return row;
}

async function initializeAdmin() {
  const container = document.querySelector('#adminAuth');
  const notice = document.querySelector('#adminNotice');
  const form = document.querySelector('#productForm');
  const list = document.querySelector('#adminProductList');
  const adminProducts = document.querySelector('#adminProducts');
  const adminOrders = document.querySelector('#adminOrders');
  const adminReturns = document.querySelector('#adminReturns');
  const drawProducts = async () => {
    const allProducts = await loadProducts(true);
    list.replaceChildren();
    if (!allProducts.length) list.append(node('p', 'empty-state', 'Tuotteita ei vielä ole.'));
    allProducts.forEach((product) => list.append(adminProductRow(product, drawProducts)));
  };
  const drawRequests = async () => {
    const [ordersSnapshot, returnsSnapshot] = await Promise.all([
      getDocs(query(collection(services.db, 'orders'), orderBy('createdAt', 'desc'))),
      getDocs(query(collection(services.db, 'returns'), orderBy('createdAt', 'desc'))),
    ]);
    const orderList = document.querySelector('#adminOrderList');
    const returnList = document.querySelector('#adminReturnList');
    orderList.replaceChildren();
    returnList.replaceChildren();
    if (ordersSnapshot.empty) orderList.append(node('p', 'empty-state', 'Tilauksia ei vielä ole.'));
    ordersSnapshot.forEach((snapshot) => {
      const order = snapshot.data();
      const card = node('article', 'admin-request');
      card.append(
        node('strong', '', snapshot.id),
        node('span', 'muted', `${order.customer?.email || 'Ei sähköpostia'} · ${euro(order.total)} · ${order.status || 'maksettu'}`),
      );
      orderList.append(card);
    });
    if (returnsSnapshot.empty) returnList.append(node('p', 'empty-state', 'Palautuspyyntöjä ei vielä ole.'));
    returnsSnapshot.forEach((snapshot) => {
      const request = snapshot.data();
      const card = node('article', 'admin-request');
      card.append(
        node('strong', '', `Tilaus ${request.orderId}`),
        node('span', 'muted', `${request.reason} · ${request.status}`),
        node('p', '', request.description || 'Ei lisätietoja'),
      );
      returnList.append(card);
    });
  };

  try {
    const context = await getAuthContext();
    authButtons(container, context, null);
    context.api.onAuthStateChanged(context.auth, async (user) => {
      authButtons(container, context, user);
      const allowed = Boolean(user && adminEmail && user.email?.toLowerCase() === adminEmail);
      form.hidden = !allowed;
      adminProducts.hidden = !allowed;
      adminOrders.hidden = !allowed;
      adminReturns.hidden = !allowed;
      notice.hidden = allowed;
      if (!user) {
        notice.textContent = 'Kirjaudu sisään ylläpitäjän Google-tilillä.';
        return;
      }
      if (!allowed) {
        notice.textContent = 'Tällä tilillä ei ole ylläpito-oikeutta. Tarkista .env- ja firestore.rules-asetukset.';
        return;
      }
      try {
        await Promise.all([drawProducts(), drawRequests()]);
      } catch (error) {
        console.error('Tuotteiden hallinta ei latautunut:', error);
        notice.hidden = false;
        notice.textContent = `Tuotteiden lataus epäonnistui: ${error.message}`;
      }
    });

    const reset = () => {
      form.reset();
      document.querySelector('#editingProductId').value = '';
      document.querySelector('#productActive').checked = true;
      document.querySelector('#productFormTitle').textContent = 'Lisää tuote';
      document.querySelector('#cancelEdit').hidden = true;
    };
    document.querySelector('#cancelEdit').addEventListener('click', reset);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      try {
        await saveProduct(services.db, document.querySelector('#editingProductId').value, {
          name: document.querySelector('#productName').value,
          price: document.querySelector('#productPrice').value,
          description: document.querySelector('#productDescription').value,
          imageUrl: document.querySelector('#productImage').value,
          active: document.querySelector('#productActive').checked,
        });
        reset();
        await drawProducts();
        showToast('Tuote tallennettu.');
      } catch (error) {
        showToast(`Tuotteen tallennus epäonnistui: ${error.message}`);
      } finally {
        submit.disabled = false;
      }
    });
  } catch (error) {
    notice.textContent = error.message;
  }
}

function initializeContact() {
  const target = document.querySelector('#contactEmail');
  if (!contactEmail) {
    target.textContent = 'Aseta yhteyssähköposti frontend/.env-tiedostossa.';
    return;
  }
  const link = node('a', '', contactEmail);
  link.href = `mailto:${contactEmail}`;
  target.append(link);
}

async function start() {
  buildChrome();

  const result = new URLSearchParams(window.location.search).get('checkout');
  if (page === 'store' && result === 'success') {
    clearCart();
    updateCartLink();
    showToast('Maksu vastaanotettiin. Kiitos tilauksesta!');
    window.history.replaceState({}, '', window.location.pathname);
  } else if (page === 'store' && result === 'cancelled') {
    showToast('Maksu peruttiin. Ostoskori on tallessa.');
    window.history.replaceState({}, '', window.location.pathname);
  }

  if (['store', 'product', 'checkout', 'account', 'returns', 'admin'].includes(page) && hasFirebaseConfig()) {
    try {
      services = integrations.firebase.enabled ? integrations.firebase.initialize() : null;
    } catch (error) {
      console.error('Firebase-alustus epäonnistui:', error);
    }
  }

  switch (page) {
    case 'store':
      await initializeStore();
      break;
    case 'product':
      await initializeProduct();
      break;
    case 'cart':
      initializeCartPage();
      break;
    case 'checkout':
      initializeCheckout();
      break;
    case 'account':
      await initializeAccount();
      break;
    case 'returns':
      await initializeReturns();
      break;
    case 'admin':
      await initializeAdmin();
      break;
    case 'contact':
      initializeContact();
      break;
    default:
      break;
  }
}

start();
