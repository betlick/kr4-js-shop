// Общая проверка формы на странице заявки и в диалоговом окне.
const orderDialog = document.querySelector('#order-dialog');
const orderForm = document.querySelector('#order-form');
const selectedProduct = document.querySelector('#selected-product');
const successMessage = document.querySelector('#success-message');

if (orderForm && selectedProduct && successMessage) {
  // Корзина хранит только id и количество; сведения о товарах берём из data.js.
  const cartPanel = document.querySelector('[data-order-cart]');
  let cartItems = [];
  if (cartPanel && new URLSearchParams(window.location.search).get('cart') === '1') {
    try {
      const stored = JSON.parse(localStorage.getItem('beat-store-cart') || '[]');
      if (Array.isArray(stored)) {
        const seen = new Set();
        cartItems = stored.filter((item) => {
          if (!item || !Number.isInteger(item.productId) || !Number.isInteger(item.quantity)) return false;
          if (item.quantity < 1 || item.quantity > 99 || seen.has(item.productId)) return false;
          const product = products.find((candidate) => candidate.id === item.productId);
          if (!product || !product.isAvailable) return false;
          seen.add(item.productId);
          return true;
        });
      }
    } catch { cartItems = []; }
    if (cartItems.length) {
      cartPanel.hidden = false;
      const lines = cartItems.map((item) => {
        const product = products.find((candidate) => candidate.id === item.productId);
        const line = document.createElement('li');
        line.textContent = `${product.title} — ${item.quantity} шт. × ${product.price} ₽`;
        return line;
      });
      cartPanel.querySelector('[data-order-cart-items]').replaceChildren(...lines);
      const total = cartItems.reduce((sum, item) => {
        const product = products.find((candidate) => candidate.id === item.productId);
        return sum + product.price * item.quantity;
      }, 0);
      cartPanel.querySelector('[data-order-cart-total]').textContent = `${new Intl.NumberFormat('ru-RU').format(total)} ₽`;
      selectedProduct.closest('.order-form__field').hidden = true;
      selectedProduct.disabled = true;
      selectedProduct.required = false;
    } else {
      const warning = document.createElement('p');
      warning.textContent = 'Корзина пуста. Добавьте товары или выберите один бит ниже.';
      cartPanel.before(warning);
    }
  }
  // 1. Подписи товаров в выпадающем списке.
  if (typeof products !== 'undefined') {
    Array.from(selectedProduct.options).forEach((option) => {
      const product = products.find((item) => item.code === option.value);
      if (product) option.textContent = `${product.title} — ${product.priceLabel}`;
    });
  }
  // 2. Используем HTML-правила, но выводим собственные сообщения об ошибках.
  orderForm.noValidate = true;
  const fields = Array.from(orderForm.elements).filter((field) => field.willValidate);

  // 3. Текст ошибки по причине нарушения правила.
  function errorText(field) {
    if (field.validity.valueMissing) return 'Заполните это поле.';
    if (field.validity.typeMismatch && field.type === 'email') return 'Введите корректный адрес электронной почты.';
    if (field.validity.patternMismatch && field.type === 'tel') return 'Введите телефон в формате +79000000000.';
    if (field.validity.tooShort) return `Введите не менее ${field.minLength} символов.`;
    return 'Проверьте значение поля.';
  }

  // 4. Проверка одного поля и показ/скрытие его ошибки.
  function setFieldError(field) {
    const wrapper = field.closest('.order-form__field, .order-form__consent');
    if (!wrapper) return field.validity.valid;
    let message = wrapper.querySelector('.order-form__error');
    if (!message) {
      message = document.createElement('small');
      message.classList.add('order-form__error');
      message.id = `${field.id}-error`;
      message.setAttribute('role', 'alert');
      wrapper.append(message);
    }
    const valid = field.validity.valid && !(field.name === 'name' && field.value.trim().length < 2);
    message.textContent = valid ? '' : (field.name === 'name' && field.value.trim().length < 2 ? 'Введите имя не короче двух символов.' : errorText(field));
    message.hidden = valid;
    if (valid) field.removeAttribute('aria-invalid');
    else field.setAttribute('aria-invalid', 'true');
    if (valid) {
      if (field.id === 'order-phone') field.setAttribute('aria-describedby', 'phone-hint');
      else field.removeAttribute('aria-describedby');
    }
    else field.setAttribute('aria-describedby', field.id === 'order-phone' ? `phone-hint ${message.id}` : message.id);
    return valid;
  }

  // 5. Повторная проверка при редактировании полей.
  orderForm.addEventListener('input', (event) => {
    if (fields.includes(event.target)) setFieldError(event.target);
    successMessage.hidden = true;
  });
  orderForm.addEventListener('change', (event) => {
    if (fields.includes(event.target)) setFieldError(event.target);
  });
  // 6. Очистка ошибок при сбросе формы.
  orderForm.addEventListener('reset', () => {
    queueMicrotask(() => {
      fields.forEach((field) => {
        field.removeAttribute('aria-invalid');
        if (field.id !== 'order-phone') field.removeAttribute('aria-describedby');
      });
      orderForm.querySelectorAll('.order-form__error').forEach((error) => { error.hidden = true; error.textContent = ''; });
    });
  });
  // 7. Проверка всей формы и сообщение об успехе без отправки на сервер.
  orderForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const firstInvalid = fields.find((field) => !setFieldError(field));
    // Показываем ошибки сразу у всех полей, даже если первое уже неверно.
    fields.forEach(setFieldError);
    if (firstInvalid) return firstInvalid.focus();
    const productName = cartItems.length
      ? `${cartItems.reduce((sum, item) => sum + item.quantity, 0)} бит(ов) из корзины`
      : selectedProduct.selectedOptions[0].textContent.trim();
    orderForm.reset();
    orderDialog?.close();
    successMessage.textContent = `Заявка на «${productName}» подготовлена. Данные не отправлены на сервер.`;
    successMessage.hidden = false;
    successMessage.focus();
  });

  // 8. Предвыбор товара из адреса order.html?product=beat-06.
  const productCode = new URLSearchParams(window.location.search).get('product');
  if (productCode && Array.from(selectedProduct.options).some((option) => option.value === productCode)) selectedProduct.value = productCode;

  // 9. Открытие и закрытие диалога кнопками заказа.
  if (orderDialog) {
    document.querySelectorAll('[data-order-product]').forEach((button) => button.addEventListener('click', () => {
      orderForm.reset();
      successMessage.hidden = true;
      selectedProduct.value = button.dataset.orderProduct;
      orderDialog.showModal();
    }));
    document.querySelector('#close-order-dialog')?.addEventListener('click', () => orderDialog.close());
  }
}
