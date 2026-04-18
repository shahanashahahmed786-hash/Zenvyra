// ---- ZenvyraHerb Cart System ----
// Loaded as a regular (non-module) script so it is available instantly
// on every page, independent of the Three.js module loading time.

class CartManager {
    constructor() {
        this.cart = JSON.parse(localStorage.getItem('zenvyra_cart')) || [];
        this.init();
    }

    init() {
        this.injectCartHTML();
        this.renderCart();
        this.setupEventListeners();

        // Sync cart across browser tabs
        window.addEventListener('storage', (e) => {
            if (e.key === 'zenvyra_cart') {
                this.cart = JSON.parse(e.newValue) || [];
                this.renderCart();
            }
        });
    }

    injectCartHTML() {
        // Avoid double-injection if already present
        if (document.getElementById('cart-drawer')) return;

        const cartMarkup = `
            <div class="cart-overlay" id="cart-overlay"></div>
            <div class="cart-drawer" id="cart-drawer">
                <div class="cart-header">
                    <div class="cart-header-title">
                        <h2>Your Cart</h2>
                        <span class="cart-count-badge" id="cart-count-badge">0 items</span>
                    </div>
                    <button class="btn-close-cart" id="btn-close-cart" aria-label="Close Cart">
                        <span class="material-symbols-outlined">close</span>
                    </button>
                </div>
                
                <div class="cart-items-container" id="cart-items-container">
                    <!-- Items injected here -->
                </div>

                <!-- Free Delivery Progress Bar -->
                <div class="free-delivery-widget" id="cart-free-delivery-widget" style="display: none;">
                    <div class="progress-message" id="cart-progress-message">
                        <span class="material-symbols-outlined" id="cart-progress-icon" style="font-size: 1.1rem; color: var(--primary);">local_shipping</span>
                        <span id="cart-progress-text" style="font-size: 0.8rem;">Calculating...</span>
                    </div>
                    <div class="progress-bar-bg" style="height: 6px;">
                        <div class="progress-bar-fill" id="cart-progress-bar-fill"></div>
                    </div>
                </div>

                <div class="cart-footer">
                    <div class="cart-summary">
                        <div class="summary-line">
                            <span>Subtotal</span>
                            <span class="summary-value" id="cart-subtotal-price">Rs. 0</span>
                        </div>
                        <div class="summary-line" id="cart-savings-line" style="display: none; color: var(--primary);">
                            <span>Total Savings</span>
                            <span class="summary-value" id="cart-total-savings">Rs. 0</span>
                        </div>
                        <div class="summary-line total">
                            <span>Estimated Total</span>
                            <span class="summary-value" id="cart-total-price">Rs. 0</span>
                        </div>
                    </div>
                    <div class="cart-actions">
                        <button class="btn btn-checkout" id="btn-checkout">Checkout Now</button>
                        <button class="btn btn-continue-shopping" id="btn-continue">Continue Shopping</button>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', cartMarkup);
    }

    setupEventListeners() {
        // Navbar cart button (works on every page)
        document.getElementById('btn-cart')?.addEventListener('click', () => this.toggleCart(true));

        // Close cart events
        document.getElementById('btn-close-cart')?.addEventListener('click', () => this.toggleCart(false));
        document.getElementById('cart-overlay')?.addEventListener('click', () => this.toggleCart(false));
        document.getElementById('btn-continue')?.addEventListener('click', () => this.toggleCart(false));

        // Delegate click events for cart item controls
        document.getElementById('cart-items-container')?.addEventListener('click', (e) => {
            const target = e.target.closest('button');
            if (!target) return;

            const id = target.dataset.id;
            if (target.classList.contains('btn-qty-plus')) {
                this.updateQuantity(id, 1);
            } else if (target.classList.contains('btn-qty-minus')) {
                this.updateQuantity(id, -1);
            } else if (target.classList.contains('btn-remove-item')) {
                this.removeItem(id);
            }
        });

        // Checkout behavior
        document.getElementById('btn-checkout')?.addEventListener('click', (e) => {
            e.preventDefault();
            if (this.cart.length === 0) {
                alert('Your cart is empty. Please add a product first.');
                return;
            }
            this.toggleCart(false);
            setTimeout(() => {
                window.location.href = 'checkout.html';
            }, 300);
        });
    }

    toggleCart(isOpen) {
        const drawer = document.getElementById('cart-drawer');
        const overlay = document.getElementById('cart-overlay');
        const main = document.querySelector('main');

        if (isOpen) {
            drawer.classList.add('active');
            overlay.classList.add('active');
            if (main) main.classList.add('cart-open-blur');
            document.body.style.overflow = 'hidden';
        } else {
            drawer.classList.remove('active');
            overlay.classList.remove('active');
            if (main) main.classList.remove('cart-open-blur');
            document.body.style.overflow = '';
        }
    }

    addToCart(product, silent = false) {
        const itemIndex = this.cart.findIndex(item => item.id === product.id);

        if (itemIndex > -1) {
            this.cart[itemIndex].quantity += (product.quantity || 1);
        } else {
            this.cart.push({
                ...product,
                quantity: product.quantity || 1
            });
        }

        this.saveCart();
        this.renderCart();
        
        if (!silent) {
            // Small delay so the render completes before drawer opens
            setTimeout(() => this.toggleCart(true), 100);
        }
    }

    updateQuantity(id, delta) {
        const item = this.cart.find(item => item.id === id);
        if (item) {
            item.quantity += delta;
            if (item.quantity < 1) {
                this.removeItem(id);
            } else {
                this.saveCart();
                this.renderCart();
            }
        }
    }

    removeItem(id) {
        this.cart = this.cart.filter(item => item.id !== id);
        this.saveCart();
        this.renderCart();
    }

    saveCart() {
        localStorage.setItem('zenvyra_cart', JSON.stringify(this.cart));
    }

    renderCart() {
        const container = document.getElementById('cart-items-container');
        const countBadge = document.getElementById('cart-count-badge');
        const subtotalEl = document.getElementById('cart-subtotal-price');
        const totalSavingsEl = document.getElementById('cart-total-savings');
        const savingsLine = document.getElementById('cart-savings-line');
        const totalEl = document.getElementById('cart-total-price');

        if (!container) return;

        if (this.cart.length === 0) {
            container.innerHTML = `
                <div class="cart-empty-state">
                    <div class="empty-cart-icon">
                        <span class="material-symbols-outlined">shopping_basket</span>
                    </div>
                    <h3>Your cart is empty</h3>
                    <p>Start exploring our herbal hair care products.</p>
                    <a href="shop.html" class="btn btn-primary shop-now-btn">Shop Now</a>
                </div>
            `;
            if (countBadge) countBadge.textContent = '0 items';
            if (subtotalEl) subtotalEl.textContent = 'Rs. 0';
            if (totalEl) totalEl.textContent = 'Rs. 0';
            return;
        }

        let subtotal = 0;
        let totalQty = 0;
        let totalOriginal = 0;

        container.innerHTML = this.cart.map(item => {
            const hasSale = item.onSale && item.salePrice && item.salePrice < item.regularPrice;
            const activePrice = hasSale ? item.salePrice : item.regularPrice;
            const itemOriginalTotal = item.regularPrice * item.quantity;
            const itemTotal = activePrice * item.quantity;
            
            subtotal += itemTotal;
            totalOriginal += itemOriginalTotal;
            totalQty += item.quantity;

            return `
                <div class="cart-item">
                    <div class="cart-item-image">
                        <img src="${item.image}" alt="${item.name}">
                        ${hasSale ? `<span class="cart-sale-badge">${Math.round(((item.regularPrice - item.salePrice) / item.regularPrice) * 100)}% OFF</span>` : ''}
                    </div>
                    <div class="cart-item-details">
                        <div class="cart-item-header">
                            <h4 class="cart-item-name">${item.name}</h4>
                            <button class="btn-remove-item" data-id="${item.id}" aria-label="Remove item">
                                <span class="material-symbols-outlined">delete</span>
                            </button>
                        </div>
                        <p class="cart-item-price">
                            ${hasSale ? `<span style="font-weight:800; color:var(--text-main);">Rs. ${item.salePrice.toLocaleString()}</span> <span style="text-decoration:line-through; color:var(--text-muted); font-size:0.85rem; margin-left:0.5rem;">Rs. ${item.regularPrice.toLocaleString()}</span>` : `Rs. ${item.regularPrice.toLocaleString()}`}
                            &middot; ${item.size || ''}
                        </p>
                        <div class="cart-item-footer">
                            <div class="quantity-selector">
                                <button class="btn-qty btn-qty-minus" data-id="${item.id}">-</button>
                                <span class="qty-display">${item.quantity}</span>
                                <button class="btn-qty btn-qty-plus" data-id="${item.id}">+</button>
                            </div>
                            <div style="text-align: right;">
                                <span class="cart-item-subtotal">Rs. ${itemTotal.toLocaleString()}</span>
                                ${hasSale ? `<div style="font-size:0.75rem; color:var(--primary); font-weight:600;">Saved Rs. ${(itemOriginalTotal - itemTotal).toLocaleString()}</div>` : ''}
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        const totalSaved = totalOriginal - subtotal;
        if (countBadge) countBadge.textContent = `${totalQty} ${totalQty === 1 ? 'item' : 'items'}`;
        if (subtotalEl) subtotalEl.textContent = `Rs. ${totalOriginal.toLocaleString()}`;
        if (totalEl) totalEl.textContent = `Rs. ${subtotal.toLocaleString()}`;
        
        if (totalSavingsEl && savingsLine) {
            if (totalSaved > 0) {
                totalSavingsEl.textContent = `- Rs. ${totalSaved.toLocaleString()}`;
                savingsLine.style.display = 'flex';
            } else {
                savingsLine.style.display = 'none';
            }
        }

        // Update progress bar
        this.updateFreeDeliveryProgress(subtotal);
    }

    updateFreeDeliveryProgress(subtotal) {
        const widget = document.getElementById('cart-free-delivery-widget');
        const text = document.getElementById('cart-progress-text');
        const fill = document.getElementById('cart-progress-bar-fill');
        const icon = document.getElementById('cart-progress-icon');

        // Check if settings are available globally (set by firebase-config or checkout)
        const settings = window.deliverySettings;

        if (!settings || !widget) return;

        if (settings.freeDelivery) {
            widget.style.display = 'none';
        } else if (settings.freeAboveEnabled && settings.freeAboveAmount > 0) {
            widget.style.display = 'block';
            const threshold = settings.freeAboveAmount;
            const remaining = threshold - subtotal;
            let percentage = (subtotal / threshold) * 100;
            percentage = Math.min(percentage, 100);

            fill.style.width = percentage + '%';

            if (subtotal >= threshold) {
                widget.classList.add('unlocked');
                text.innerHTML = 'You unlocked <strong>FREE delivery!</strong>';
                icon.textContent = 'celebration';
            } else {
                widget.classList.remove('unlocked');
                text.innerHTML = `Rs. <strong>${remaining.toLocaleString()}</strong> away from FREE delivery`;
                icon.textContent = 'local_shipping';
            }
        } else {
            widget.style.display = 'none';
        }
    }
}

// ---- Boot the cart immediately (synchronous) ----
document.addEventListener('DOMContentLoaded', () => {
    window.cartManager = new CartManager();
});

// ---- Global helper called by HTML onclick attributes ----
window.addToCart = function(id, name, regularPrice, salePrice, onSale, size, image, silent = false) {
    // If cartManager isn't ready yet (extremely rare), retry once
    if (!window.cartManager) {
        setTimeout(() => window.addToCart(id, name, regularPrice, salePrice, onSale, size, image, silent), 150);
        return;
    }
    const qtyInput = document.getElementById('qty');
    const quantity = qtyInput ? parseInt(qtyInput.value) || 1 : 1;

    window.cartManager.addToCart({
        id: id + '-' + size,
        name: name,
        regularPrice: regularPrice,
        salePrice: salePrice,
        onSale: onSale,
        size: size,
        image: image,
        quantity: quantity
    }, silent);
};
