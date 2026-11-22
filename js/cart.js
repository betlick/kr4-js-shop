// 1. Кнопка добавления для карточек, создаваемых через JavaScript.
function createCartButton(product) {
  const button = document.createElement('button');
  button.classList.add('button', 'button--secondary');
  button.type = 'button';
  button.dataset.cartAdd = String(product.id);
  button.textContent = 'В корзину';
  button.disabled = !product.isAvailable;
  return button;
}

(() => {
  // 2. Состояние корзины и элементы страницы.
  const storageKey = 'beat-store-cart';
  const maxQuantity = 99;
  const list = document.querySelector('[data-cart-items]');
  const empty = document.querySelector('[data-cart-empty]');
  const summary = document.querySelector('[data-cart-summary]');
  const total = document.querySelector('[data-cart-total]');
  const clear = document.querySelector('[data-cart-clear]');
  const notice = document.querySelector('[data-cart-notice]');
  const formatPrice = (value) => `${new Intl.NumberFormat('ru-RU').format(value)} ₽`;
  let noticeTimer;
  let storageAvailable = true;
  let cart = restoreCart();

  // 3. Чтение JSON и проверка восстановленных id и количества.
  function restoreCart() {
    try {
      const saved = localStorage.getItem(storageKey);
      const items = saved === null ? [] : JSON.parse(saved);
      if (!Array.isArray(items)) return [];
      const restored = [];
      for (const item of items) {
        if (!item || !Number.isInteger(item.productId)) continue;
        if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > maxQuantity) continue;
        const product = products.find((product) => product.id === item.productId);
        if (!product || !product.isAvailable) continue;
        if (restored.some((entry) => entry.productId === item.productId)) continue;
        restored.push({ productId: item.productId, quantity: item.quantity });
      }
      return restored;
    } catch (error) {
      if (!(error instanceof SyntaxError)) storageAvailable = false;
      return [];
    }
  }

  // 4. Сохранение только состава корзины, без данных формы.
  function saveCart() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(cart));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
  }

  function showNotice(message) {
    if (!notice) return;
    clearTimeout(noticeTimer);
    notice.textContent = storageAvailable
      ? message
      : 'Браузер не разрешил сохранение. Корзина работает до перезагрузки страницы.';
    if (storageAvailable) noticeTimer = setTimeout(() => { notice.textContent = ''; }, 5000);
  }

  // 5. Создание строки: название, цена, количество и удаление.
  function createRow(item) {
    const product = products.find((product) => product.id === item.productId);
    const row = document.createElement('article');
    row.classList.add('cart-item');
    const info = document.createElement('div');
    info.classList.add('cart-item__info');
    const heading = document.createElement('h2');
    heading.classList.add('cart-item__title');
    const link = document.createElement('a');
    link.href = `product.html#${product.code}`;
    link.textContent = product.title;
    heading.append(link);
    const price = document.createElement('p');
    price.textContent = `Автор: ${product.author} · ${formatPrice(product.price)} за шт.`;
    info.append(heading, price);

    const controls = document.createElement('div');
    controls.classList.add('cart-item__controls');
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', `Количество: ${product.title}`);
    for (const [action, text, label] of [
      ['decrease', '−', 'Уменьшить количество'],
      ['increase', '+', 'Увеличить количество']
    ]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.classList.add('button', 'button--secondary', 'cart-item__step');
      button.dataset.cartAction = action;
      button.dataset.cartId = String(item.productId);
      button.textContent = text;
      button.setAttribute('aria-label', label);
      button.disabled = action === 'decrease' ? item.quantity === 1 : item.quantity === maxQuantity;
      controls.append(button);
      if (action === 'decrease') {
        const quantity = document.createElement('span');
        quantity.classList.add('cart-item__quantity');
        quantity.textContent = String(item.quantity);
        controls.append(quantity);
      }
    }

    const subtotal = document.createElement('strong');
    subtotal.classList.add('cart-item__subtotal');
    subtotal.textContent = formatPrice(product.price * item.quantity);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.classList.add('button', 'button--secondary');
    remove.dataset.cartAction = 'remove';
    remove.dataset.cartId = String(item.productId);
    remove.textContent = 'Удалить';
    remove.setAttribute('aria-label', `Удалить: ${product.title}`);
    row.append(info, controls, subtotal, remove);
    return row;
  }

  // 6. Счётчик, строки и общая сумма через reduce().
  function renderCart() {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    document.querySelectorAll('[data-cart-count]').forEach((badge) => {
      badge.textContent = String(count);
    });
    if (!list) return;
    list.replaceChildren(...cart.map(createRow));
    empty.hidden = cart.length > 0;
    summary.hidden = cart.length === 0;
    const amount = cart.reduce((sum, item) => {
      const product = products.find((product) => product.id === item.productId);
      return sum + product.price * item.quantity;
    }, 0);
    total.textContent = formatPrice(amount);
  }

  // 7. Добавление: повторный выбор увеличивает количество.
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-cart-add]');
    if (!button) return;
    const productId = Number(button.dataset.cartAdd);
    const product = products.find((product) => product.id === productId);
    if (!product || !product.isAvailable) return;
    const item = cart.find((item) => item.productId === productId);
    if (item && item.quantity >= maxQuantity) {
      showNotice(`Можно добавить не более ${maxQuantity} штук одного товара.`);
      return;
    }
    if (item) item.quantity += 1;
    else cart.push({ productId, quantity: 1 });
    saveCart();
    renderCart();
    const quantity = cart.find((item) => item.productId === productId).quantity;
    showNotice(`В корзине: «${product.title}» — ${quantity} шт.`);
  });

  // 8. Изменение количества, удаление и полная очистка.
  if (list) {
    list.addEventListener('click', (event) => {
      const button = event.target.closest('[data-cart-action]');
      if (!button) return;
      const productId = Number(button.dataset.cartId);
      const action = button.dataset.cartAction;
      const item = cart.find((item) => item.productId === productId);
      if (!item) return;
      if (action === 'remove') cart = cart.filter((item) => item.productId !== productId);
      else if (action === 'increase' && item.quantity < maxQuantity) item.quantity += 1;
      else if (action === 'decrease' && item.quantity > 1) item.quantity -= 1;
      else return;
      saveCart();
      renderCart();
      showNotice(action === 'remove' ? 'Товар удалён из корзины.' : `Количество изменено: ${item.quantity} шт.`);
      const next = list.querySelector(`[data-cart-id="${productId}"][data-cart-action="${action}"]:not(:disabled)`)
        || list.querySelector('[data-cart-action]:not(:disabled)')
        || document.querySelector('#cart-title');
      next.focus();
    });
    clear.addEventListener('click', () => {
      cart = [];
      saveCart();
      renderCart();
      showNotice('Корзина очищена.');
      document.querySelector('#cart-title').focus();
    });
  }

  // 9. Обновление при изменении корзины в другой вкладке.
  window.addEventListener('storage', (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    cart = restoreCart();
    renderCart();
    showNotice('Корзина обновлена в другой вкладке.');
  });
  renderCart();
  if (!storageAvailable) showNotice('');
})();
