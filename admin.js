import { auth, db, collection, onSnapshot, query, orderBy, signInWithEmailAndPassword, onAuthStateChanged, signOut, updateDoc, doc, where, deleteDoc, setDoc, getDoc } from "./firebase-config.js";

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const loginScreen = document.getElementById('login-screen');
    const adminLayout = document.getElementById('admin-layout');
    const btnLogout = document.getElementById('btn-logout');

    let allOrders = [];
    let allMessages = [];
    let allReviews = [];
    let allProducts = [];
    let allCoupons = [];
    let currentReviewFilter = 'all';
    let editingVariants = [];
    let currentEditingProduct = null;
    let currentEditingCoupon = null;

    // --- Auth ---
    onAuthStateChanged(auth, (user) => {
        if (user) {
            loginScreen.classList.add('hidden');
            adminLayout.classList.add('authenticated');
            document.getElementById('admin-user').textContent = `Admin: ${user.email}`;
            initDashboard();
        } else {
            loginScreen.classList.remove('hidden');
            adminLayout.classList.remove('authenticated');
        }
    });

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            await signInWithEmailAndPassword(auth, document.getElementById('login-email').value, document.getElementById('login-password').value);
        } catch (error) {
            document.getElementById('login-error').classList.remove('hidden');
        }
    });

    btnLogout.addEventListener('click', () => signOut(auth));

    // --- Navigation ---
    const navButtons = document.querySelectorAll('.nav-btn[data-section]');
    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const sectionId = btn.getAttribute('data-section');
            navButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // Force close all drawers and modals on navigation
            const drawerElements = [
                'order-detail-drawer', 'drawer-backdrop',
                'product-detail-drawer', 'product-drawer-backdrop',
                'coupon-detail-drawer', 'coupon-drawer-backdrop',
                'image-viewer-modal'
            ];
            drawerElements.forEach(id => {
                const el = document.getElementById(id);
                if (el) el.classList.remove('active');
            });
            
            document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
            document.getElementById(`section-${sectionId}`).classList.add('active');
            document.getElementById('page-title').textContent = btn.textContent.trim();
        });
    });

    // --- Dashboard Logic ---
    function initDashboard() {
        onSnapshot(query(collection(db, "orders"), orderBy("createdAt", "desc")), (snap) => {
            allOrders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            updateOrdersTable(allOrders);
            document.getElementById('stat-orders').textContent = allOrders.length;
        });

        onSnapshot(query(collection(db, "messages"), orderBy("createdAt", "desc")), (snap) => {
            allMessages = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            updateMessagesTable(allMessages);
            document.getElementById('stat-messages').textContent = allMessages.length;
        });

        onSnapshot(query(collection(db, "reviews"), orderBy("createdAt", "desc")), (snap) => {
            allReviews = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            renderReviews();
            document.getElementById('stat-reviews').textContent = allReviews.length;
        });

        onSnapshot(collection(db, "products"), (snap) => {
            allProducts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            updateProductsSummary();
        });

        onSnapshot(collection(db, "coupons"), (snap) => {
            allCoupons = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            renderCouponsTable();
        });

        initDeliverySettings();
    }

    function updateProductsSummary() {
        const shampoo = allProducts.find(p => p.id === 'shampoo-premium');
        const summaryEl = document.getElementById('shampoo-variants-summary');
        if (shampoo && shampoo.variants && summaryEl) {
            summaryEl.innerHTML = shampoo.variants.map(v => {
                const isOnSale = v.onSale && v.salePrice && v.salePrice < v.regularPrice;
                const displayPrice = isOnSale ? v.salePrice : v.regularPrice;
                const saleBadge = isOnSale ? `<span class="status-pill status-shipped" style="font-size:0.6rem; padding: 0.1rem 0.3rem; margin-left: 0.3rem;">SALE</span>` : '';
                return `<div style="margin-bottom: 0.5rem;"><span class="status-pill status-confirmed">${v.size}: Rs. ${displayPrice.toLocaleString()}</span>${saleBadge}</div>`;
            }).join('');
        } else if (summaryEl) {
            summaryEl.textContent = 'No variants defined';
        }
    }

    // --- Delivery Settings Logic ---
    async function initDeliverySettings() {
        const docRef = doc(db, "settings", "delivery");
        const form = document.getElementById('delivery-settings-form');
        const statusMsg = document.getElementById('delivery-save-status');

        try {
            const snap = await getDoc(docRef);
            if (snap.exists()) {
                const data = snap.data();
                document.getElementById('delivery-free-toggle').checked = data.freeDelivery || false;
                document.getElementById('delivery-flat-fee').value = data.flatFee || 0;
                document.getElementById('delivery-conditional-toggle').checked = data.freeAboveEnabled || false;
                document.getElementById('delivery-min-amount').value = data.freeAboveAmount || 0;
                document.getElementById('delivery-major-cities-fee').value = data.majorCityFee || 0;
                document.getElementById('delivery-other-cities-fee').value = data.otherCityFee || 0;
            }
        } catch (e) {
            console.error("Error loading delivery settings:", e);
        }

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = form.querySelector('button[type="submit"]');
            const originalContent = btn.innerHTML;

            btn.disabled = true;
            btn.innerHTML = '<span class="material-symbols-outlined" style="animation: spin 1s linear infinite;">sync</span> Saving...';

            const newSettings = {
                freeDelivery: document.getElementById('delivery-free-toggle').checked,
                flatFee: parseFloat(document.getElementById('delivery-flat-fee').value) || 0,
                freeAboveEnabled: document.getElementById('delivery-conditional-toggle').checked,
                freeAboveAmount: parseFloat(document.getElementById('delivery-min-amount').value) || 0,
                majorCityFee: parseFloat(document.getElementById('delivery-major-cities-fee').value) || 0,
                otherCityFee: parseFloat(document.getElementById('delivery-other-cities-fee').value) || 0,
                updatedAt: new Date()
            };

            try {
                await setDoc(docRef, newSettings);
                statusMsg.classList.remove('hidden');
                setTimeout(() => statusMsg.classList.add('hidden'), 3000);
            } catch (error) {
                console.error("Error saving delivery settings:", error);
                alert("Failed to save settings. Check console.");
            } finally {
                btn.disabled = false;
                btn.innerHTML = originalContent;
            }
        });
    }

    function updateOrdersTable(orders) {
        document.getElementById('orders-table-body').innerHTML = orders.map(o => {
            const customer = o.customer || { fullName: o.customerName || 'N/A' };
            const pricing = o.pricing || { total: o.totalPrice || 0 };
            const displayId = o.orderId || o.id.substring(0, 8).toUpperCase();
            const firstItem = o.items && o.items[0] ? (o.items[0].productName || o.items[0].name) : 'Product';

            return `
                <tr class="clickable" onclick="openOrderDrawer('${o.id}')">
                    <td><input type="checkbox" class="order-checkbox" value="${o.id}" onclick="event.stopPropagation(); updateBulkUI('orders')"></td>
                    <td>#${displayId}</td>
                    <td><strong>${customer.fullName}</strong><br><small>${customer.phone || o.customerPhone || ''}</small></td>
                    <td>${firstItem}</td>
                    <td>${o.items ? o.items.reduce((a, b) => a + (b.quantity || 1), 0) : 1}</td>
                    <td>Rs. ${parseFloat(pricing.total).toLocaleString()}</td>
                    <td><span class="status-pill status-${(o.status || 'Processing').toLowerCase()}">${o.status || 'Processing'}</span></td>
                </tr>
            `;
        }).join('');
        updateBulkUI('orders');
    }

    function updateMessagesTable(messages) {
        document.getElementById('messages-table-body').innerHTML = messages.map(m => `
            <tr>
                <td><input type="checkbox" class="message-checkbox" value="${m.id}" onclick="updateBulkUI('messages')"></td>
                <td>${m.name}</td>
                <td>${m.email}</td>
                <td>${m.subject || 'N/A'}</td>
                <td class="msg-text">${m.message}</td>
                <td>${m.createdAt ? new Date(m.createdAt.seconds * 1000).toLocaleDateString() : 'Now'}</td>
            </tr>
        `).join('');
        updateBulkUI('messages');
    }

    // --- Reviews Management ---
    window.filterReviews = function (filter) {
        currentReviewFilter = filter;
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.classList.toggle('active', tab.textContent.toLowerCase() === filter);
        });
        renderReviews();
    };

    function renderReviews() {
        const filtered = allReviews.filter(r => currentReviewFilter === 'all' || r.status === currentReviewFilter);
        document.getElementById('reviews-table-body').innerHTML = filtered.map(r => `
            <tr>
                <td><input type="checkbox" class="review-checkbox" value="${r.id}" onclick="updateBulkUI('reviews')"></td>
                <td><strong>${r.name}</strong></td>
                <td style="color:var(--gold)">${'★'.repeat(r.rating)}</td>
                <td class="msg-text">"${r.comment}"</td>
                <td><span class="status-pill status-${(r.status || 'pending').toLowerCase()}">${r.status || 'pending'}</span></td>
                <td>
                    ${r.status !== 'approved' ? `<button class="btn-action btn-approve" onclick="updateReviewStatus('${r.id}', 'approved')" title="Approve"><span class="material-symbols-outlined">check</span></button>` : ''}
                    ${r.status !== 'rejected' ? `<button class="btn-action btn-reject" onclick="updateReviewStatus('${r.id}', 'rejected')" title="Reject"><span class="material-symbols-outlined">block</span></button>` : ''}
                    <button class="btn-action btn-delete" onclick="deleteReview('${r.id}')" title="Delete"><span class="material-symbols-outlined">delete</span></button>
                </td>
            </tr>
        `).join('');
        updateBulkUI('reviews');
    }

    window.updateReviewStatus = async function (id, newStatus) {
        try { await updateDoc(doc(db, "reviews", id), { status: newStatus }); } catch (e) { console.error(e); }
    };

    window.deleteReview = async function (id) {
        if (!confirm("Are you sure you want to delete this review permanently?")) return;
        try { await deleteDoc(doc(db, "reviews", id)); } catch (e) { console.error(e); }
    };

    // --- Order Drawer ---
    window.openOrderDrawer = function (id) {
        const order = allOrders.find(o => o.id === id);
        if (!order) return;

        const customer = order.customer || { fullName: order.customerName, email: order.customerEmail, phone: order.customerPhone };
        const shipping = order.shipping || { address: order.customerAddress };
        const pricing = order.pricing || { subtotal: order.totalPrice, total: order.totalPrice, shippingCost: 0 };
        const payment = order.payment || { method: order.paymentMethod || 'COD', status: 'pending' };
        const displayId = order.orderId || order.id.substring(0, 8).toUpperCase();

        const drawer = document.getElementById('order-detail-drawer');
        const backdrop = document.getElementById('drawer-backdrop');
        document.getElementById('detail-order-id').textContent = `Order #${displayId}`;
        document.getElementById('detail-order-date').textContent = order.createdAt ? new Date(order.createdAt.seconds * 1000).toLocaleString() : 'Just now';

        document.getElementById('drawer-content-body').innerHTML = `
            <div class="detail-card">
                <h3><span class="material-symbols-outlined">person</span> Customer</h3>
                <div class="detail-row"><span class="detail-label">Name</span><span class="detail-value">${customer.fullName}</span></div>
                <div class="detail-row"><span class="detail-label">Email</span><span class="detail-value">${customer.email}</span></div>
                <div class="detail-row"><span class="detail-label">Phone</span><span class="detail-value">${customer.phone}</span></div>
            </div>

            <div class="detail-card">
                <h3><span class="material-symbols-outlined">local_shipping</span> Shipping</h3>
                <div class="detail-row"><span class="detail-label">Address</span><span class="detail-value">${shipping.address || 'N/A'}</span></div>
                <div class="detail-row"><span class="detail-label">City</span><span class="detail-value">${shipping.city || 'N/A'}</span></div>
                <div class="detail-row"><span class="detail-label">Province</span><span class="detail-value">${shipping.province || 'N/A'}</span></div>
            </div>

            <div class="detail-card">
                <h3><span class="material-symbols-outlined">payments</span> Payment Info</h3>
                <div class="detail-row"><span class="detail-label">Method</span><span class="detail-value" style="font-weight:800; color:var(--gold);">${payment.method}</span></div>
                <div class="detail-row"><span class="detail-label">Status</span><span class="status-pill status-${payment.status.toLowerCase()}">${payment.status}</span></div>
                ${payment.paymentProofImage ? `
                    <div style="margin-top:1.5rem;">
                        <span class="detail-label" style="display:block; margin-bottom:0.5rem;">Payment Proof:</span>
                        <div class="proof-preview-small" onclick="viewFullImage('${payment.paymentProofImage}')" style="cursor:zoom-in; border:1px solid var(--primary); border-radius:1rem; overflow:hidden; height:120px;">
                            <img src="${payment.paymentProofImage}" style="width:100%; height:100%; object-fit:cover;">
                        </div>
                        <button class="btn btn-primary" onclick="verifyPayment('${order.id}')" style="width:100%; margin-top:1rem; font-size:0.8rem; height:auto; padding:0.6rem;">Verify & Mark Paid</button>
                    </div>
                ` : `
                    <button class="btn btn-primary" onclick="verifyPayment('${order.id}')" style="width:100%; margin-top:1.5rem; font-size:0.8rem; height:auto; padding:0.6rem;">Mark as Paid</button>
                `}
            </div>

            <div class="detail-card">
                <h3><span class="material-symbols-outlined">inventory_2</span> Items</h3>
                ${(order.items || []).map(i => `
                    <div class="detail-row">
                        <span class="detail-label">${i.productName || i.name} (x${i.quantity})</span>
                        <span class="detail-value">Rs. ${(parseFloat(i.price) * i.quantity).toLocaleString()}</span>
                    </div>
                `).join('')}
                <hr style="border:none; border-top:1px dashed rgba(255,255,255,0.1); margin:1rem 0;">
                <div class="detail-row"><span class="detail-label">Subtotal</span><span>Rs. ${parseFloat(pricing.subtotal).toLocaleString()}</span></div>
                <div class="detail-row"><span class="detail-label">Shipping</span><span>${pricing.shippingCost > 0 ? 'Rs. ' + pricing.shippingCost.toLocaleString() : 'FREE'}</span></div>
                <div class="detail-row" style="margin-top:1rem; color:var(--primary); font-weight:800; font-size:1.1rem;"><span>Total</span><span>Rs. ${parseFloat(pricing.total).toLocaleString()}</span></div>
            </div>

            <div class="detail-card">
                <h3><span class="material-symbols-outlined">settings</span> Order Status Workflow</h3>
                <select class="status-select" onchange="updateOrderStatus('${order.id}', this.value)">
                    <option value="Processing" ${order.status === 'Processing' ? 'selected' : ''}>Processing</option>
                    <option value="Confirmed" ${order.status === 'Confirmed' ? 'selected' : ''}>Confirmed</option>
                    <option value="Shipped" ${order.status === 'Shipped' ? 'selected' : ''}>Shipped</option>
                    <option value="Out for Delivery" ${order.status === 'Out for Delivery' ? 'selected' : ''}>Out for Delivery</option>
                    <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
                    <option value="Cancelled" ${order.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
                </select>
            </div>
        `;
        drawer.classList.add('active');
        backdrop.classList.add('active');
    };

    window.closeOrderDrawer = function () {
        document.getElementById('order-detail-drawer').classList.remove('active');
        document.getElementById('drawer-backdrop').classList.remove('active');
    };

    window.updateOrderStatus = async function (id, status) {
        try { await updateDoc(doc(db, "orders", id), { status }); } catch (e) { console.error(e); }
    };

    window.verifyPayment = async function (id) {
        if (!confirm("Confirm this order as paid?")) return;
        try {
            await updateDoc(doc(db, "orders", id), {
                "payment.status": "paid",
                "status": "Confirmed"
            });
            closeOrderDrawer();
        } catch (e) { console.error(e); }
    }

    window.viewFullImage = function (src) {
        const modal = document.getElementById('image-viewer-modal');
        const img = document.getElementById('full-proof-img');
        img.src = src;
        modal.classList.add('active');
    }

    window.closeImageViewer = function () {
        document.getElementById('image-viewer-modal').classList.remove('active');
    }

    // --- Product Variants Logic ---
    window.openProductDrawer = function(productId) {
        currentEditingProduct = allProducts.find(p => p.id === productId) || { id: productId, variants: [] };
        
        // Migrate old variants if they only have 'price'
        editingVariants = (currentEditingProduct.variants || []).map(v => ({
            size: v.size,
            regularPrice: v.regularPrice || v.price || 0,
            salePrice: v.salePrice || null,
            onSale: v.onSale || false
        }));
        
        document.getElementById('edit-product-name').textContent = productId === 'shampoo-premium' ? 'Edit Shampoo Variants' : 'Edit Product Variants';
        renderVariantsInUI();
        setupPricingPreview();
        
        document.getElementById('product-detail-drawer').classList.add('active');
        document.getElementById('product-drawer-backdrop').classList.add('active');
    }

    function setupPricingPreview() {
        const regInput = document.getElementById('new-variant-regular-price');
        const saleInput = document.getElementById('new-variant-sale-price');
        const saleToggle = document.getElementById('new-variant-on-sale');
        const previewBox = document.getElementById('pricing-preview');

        const updatePreview = () => {
            const reg = parseFloat(regInput.value) || 0;
            const sale = parseFloat(saleInput.value) || 0;
            const isOnSale = saleToggle.checked;

            if (reg > 0 && isOnSale && sale > 0 && sale < reg) {
                previewBox.style.display = 'block';
                document.getElementById('preview-regular-price').textContent = `Rs. ${reg.toLocaleString()}`;
                document.getElementById('preview-sale-price').textContent = `Rs. ${sale.toLocaleString()}`;
                
                const savings = reg - sale;
                const percent = Math.round((savings / reg) * 100);
                document.getElementById('preview-discount-badge').textContent = `${percent}% OFF`;
                document.getElementById('preview-savings').textContent = `You save Rs. ${savings.toLocaleString()}`;
            } else {
                previewBox.style.display = 'none';
            }
        };

        [regInput, saleInput].forEach(el => el.addEventListener('input', updatePreview));
        saleToggle.addEventListener('change', updatePreview);
        updatePreview(); // Initial call
    }

    window.closeProductDrawer = function() {
        document.getElementById('product-detail-drawer').classList.remove('active');
        document.getElementById('product-drawer-backdrop').classList.remove('active');
    }

    function renderVariantsInUI() {
        const container = document.getElementById('variants-container');
        if (editingVariants.length === 0) {
            container.innerHTML = '<p style="color: var(--text-muted); text-align: center; padding: 2rem;">No variants added yet.</p>';
            return;
        }

        container.innerHTML = editingVariants.map((v, index) => {
            const isOnSale = v.onSale && v.salePrice && v.salePrice < v.regularPrice;
            return `
                <div class="detail-card" style="margin-bottom: 1rem; padding: 1rem 1.5rem;">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.5rem;">
                        <div>
                            <strong style="font-size: 1.1rem;">${v.size}</strong>
                            ${isOnSale ? `<span class="status-pill status-shipped" style="font-size:0.6rem; padding: 0.1rem 0.4rem; vertical-align: middle; margin-left: 0.5rem;">SALE</span>` : ''}
                        </div>
                        <button class="btn-action btn-delete" onclick="removeVariantFromUI(${index})" title="Remove">
                            <span class="material-symbols-outlined">delete</span>
                        </button>
                    </div>
                    <div style="display: flex; align-items: baseline; gap: 0.75rem;">
                        <span style="color: var(--primary); font-weight: 800; font-size: 1.1rem;">
                            Rs. ${(isOnSale ? v.salePrice : v.regularPrice).toLocaleString()}
                        </span>
                        ${isOnSale ? `<span style="text-decoration: line-through; color: var(--text-muted); font-size: 0.85rem;">Rs. ${v.regularPrice.toLocaleString()}</span>` : ''}
                    </div>
                    ${isOnSale ? `
                        <div style="font-size: 0.75rem; color: var(--primary); margin-top: 0.25rem;">
                            Save Rs. ${(v.regularPrice - v.salePrice).toLocaleString()} (${Math.round(((v.regularPrice - v.salePrice) / v.regularPrice) * 100)}% OFF)
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');
    }

    window.addVariantToUI = function() {
        const sizeInput = document.getElementById('new-variant-size');
        const regPriceInput = document.getElementById('new-variant-regular-price');
        const salePriceInput = document.getElementById('new-variant-sale-price');
        const saleToggle = document.getElementById('new-variant-on-sale');
        
        const size = sizeInput.value.trim();
        const regularPrice = parseFloat(regPriceInput.value);
        const salePrice = parseFloat(salePriceInput.value) || null;
        const onSale = saleToggle.checked;

        if (!size || isNaN(regularPrice)) {
            alert("Please enter both size and regular price.");
            return;
        }

        editingVariants.push({ 
            size, 
            regularPrice, 
            salePrice: onSale ? salePrice : null, 
            onSale 
        });

        // Reset fields
        sizeInput.value = '';
        regPriceInput.value = '';
        salePriceInput.value = '';
        saleToggle.checked = false;
        
        // Hide preview
        document.getElementById('pricing-preview').style.display = 'none';
        
        renderVariantsInUI();
    }

    window.removeVariantFromUI = function(index) {
        editingVariants.splice(index, 1);
        renderVariantsInUI();
    }

    window.saveProductVariants = async function() {
        if (!currentEditingProduct) return;
        
        const btn = document.querySelector('#product-detail-drawer .btn-primary[onclick*="saveProductVariants"]');
        const statusMsg = document.getElementById('product-save-status');
        const originalContent = btn.innerHTML;

        btn.disabled = true;
        btn.innerHTML = '<span class="material-symbols-outlined" style="animation: spin 1s linear infinite;">sync</span> Saving...';

        try {
            await setDoc(doc(db, "products", currentEditingProduct.id), {
                variants: editingVariants,
                updatedAt: new Date()
            }, { merge: true });

            statusMsg.classList.remove('hidden');
            setTimeout(() => {
                statusMsg.classList.add('hidden');
                closeProductDrawer();
            }, 2000);
        } catch (error) {
            console.error("Error saving product variants:", error);
            alert("Failed to save. Check console.");
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalContent;
        }
    }

    // --- Coupons Logic ---
    window.openCouponDrawer = function(id = null) {
        currentEditingCoupon = id ? allCoupons.find(c => c.id === id) : null;
        
        const title = document.getElementById('coupon-drawer-title');
        const saveBtnText = document.getElementById('coupon-save-btn-text');
        
        title.textContent = currentEditingCoupon ? 'Edit Coupon' : 'Create Coupon';
        saveBtnText.textContent = currentEditingCoupon ? 'Save Changes' : 'Create Coupon';

        // Fill form
        document.getElementById('coupon-code').value = currentEditingCoupon ? currentEditingCoupon.code : '';
        document.getElementById('coupon-type').value = currentEditingCoupon ? currentEditingCoupon.type : 'percentage';
        document.getElementById('coupon-value').value = currentEditingCoupon ? currentEditingCoupon.value : '';
        document.getElementById('coupon-min-order').value = currentEditingCoupon ? currentEditingCoupon.minOrder : '';
        document.getElementById('coupon-usage-limit').value = (currentEditingCoupon && currentEditingCoupon.usageLimit) ? currentEditingCoupon.usageLimit : '';
        document.getElementById('coupon-expiry').value = currentEditingCoupon ? currentEditingCoupon.expiry : '';
        document.getElementById('coupon-active').checked = currentEditingCoupon ? currentEditingCoupon.active : true;

        document.getElementById('coupon-detail-drawer').classList.add('active');
        document.getElementById('coupon-drawer-backdrop').classList.add('active');
    }

    window.closeCouponDrawer = function() {
        document.getElementById('coupon-detail-drawer').classList.remove('active');
        document.getElementById('coupon-drawer-backdrop').classList.remove('active');
    }

    function renderCouponsTable() {
        const body = document.getElementById('coupons-table-body');
        body.innerHTML = allCoupons.map(c => {
            const isExpired = new Date(c.expiry) < new Date().setHours(0,0,0,0);
            const statusClass = c.active ? (isExpired ? 'status-rejected' : 'status-confirmed') : 'status-processing';
            const statusText = c.active ? (isExpired ? 'Expired' : 'Active') : 'Inactive';

            return `
                <tr>
                    <td><input type="checkbox" class="coupon-checkbox" value="${c.id}" onclick="updateBulkUI('coupons')"></td>
                    <td><strong style="letter-spacing: 1px;">${c.code}</strong></td>
                    <td>${c.type === 'percentage' ? c.value + '%' : 'Rs. ' + c.value.toLocaleString()}</td>
                    <td>Rs. ${parseInt(c.minOrder || 0).toLocaleString()}</td>
                    <td>${c.expiry}</td>
                    <td>${c.usedCount || 0} / ${c.usageLimit || '∞'}</td>
                    <td><span class="status-pill ${statusClass}">${statusText}</span></td>
                    <td>
                        <button class="btn-action" onclick="openCouponDrawer('${c.id}')" title="Edit"><span class="material-symbols-outlined">edit</span></button>
                        <button class="btn-action btn-delete" onclick="deleteCoupon('${c.id}')" title="Delete"><span class="material-symbols-outlined">delete</span></button>
                    </td>
                </tr>
            `;
        }).join('');
        updateBulkUI('coupons');
    }

    window.saveCoupon = async function() {
        const code = document.getElementById('coupon-code').value.trim().toUpperCase();
        const type = document.getElementById('coupon-type').value;
        const value = parseFloat(document.getElementById('coupon-value').value);
        const minOrder = parseFloat(document.getElementById('coupon-min-order').value) || 0;
        const usageLimit = parseInt(document.getElementById('coupon-usage-limit').value) || null;
        const expiry = document.getElementById('coupon-expiry').value;
        const active = document.getElementById('coupon-active').checked;

        if (!code || isNaN(value) || !expiry) {
            alert("Please fill all required fields (Code, Value, Expiry).");
            return;
        }

        // Validation: Unique Code
        const duplicate = allCoupons.find(c => c.code === code && (!currentEditingCoupon || c.id !== currentEditingCoupon.id));
        if (duplicate) {
            alert("This coupon code already exists. Please use a unique code.");
            return;
        }

        // Validation: Future Expiry
        const expiryDate = new Date(expiry);
        const today = new Date();
        today.setHours(0,0,0,0);
        if (expiryDate < today) {
            alert("Expiry date cannot be in the past.");
            return;
        }

        const btn = document.querySelector('#coupon-detail-drawer .btn-primary[onclick*="saveCoupon"]');
        const statusMsg = document.getElementById('coupon-save-status');
        const originalContent = btn.innerHTML;

        btn.disabled = true;
        btn.innerHTML = '<span class="material-symbols-outlined" style="animation: spin 1s linear infinite;">sync</span> Processing...';

        const couponData = {
            code, type, value, minOrder, usageLimit, expiry, active,
            updatedAt: new Date()
        };

        try {
            if (currentEditingCoupon) {
                await updateDoc(doc(db, "coupons", currentEditingCoupon.id), couponData);
            } else {
                couponData.createdAt = new Date();
                couponData.usedCount = 0;
                await setDoc(doc(collection(db, "coupons"), code), couponData); // Using code as ID for uniqueness
            }

            statusMsg.classList.remove('hidden');
            setTimeout(() => {
                statusMsg.classList.add('hidden');
                closeCouponDrawer();
            }, 1500);
        } catch (error) {
            console.error("Error saving coupon:", error);
            alert("Error: " + error.message);
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalContent;
        }
    }

    window.deleteCoupon = async function(id) {
        if (!confirm("Are you sure you want to delete this coupon?")) return;
        try {
            await deleteDoc(doc(db, "coupons", id));
        } catch (e) { console.error(e); }
    }

    // --- Bulk Actions ---
    window.toggleSelectAll = function (type) {
        const selectAllCb = document.getElementById(`select-all-${type}`);
        const checkboxes = document.querySelectorAll(`.${type.slice(0, -1)}-checkbox`);
        checkboxes.forEach(cb => cb.checked = selectAllCb.checked);
        updateBulkUI(type);
    }

    window.updateBulkUI = function (type) {
        const checkboxes = document.querySelectorAll(`.${type.slice(0, -1)}-checkbox`);
        const checkedCount = Array.from(checkboxes).filter(cb => cb.checked).length;
        const bulkBar = document.getElementById(`bulk-${type}`);
        const countDisplay = bulkBar.querySelector('.selected-count');
        const selectAllCb = document.getElementById(`select-all-${type}`);

        if (checkedCount > 0) {
            bulkBar.style.display = 'flex';
            countDisplay.textContent = `${checkedCount} items selected`;
            selectAllCb.checked = checkedCount === checkboxes.length;
        } else {
            bulkBar.style.display = 'none';
            selectAllCb.checked = false;
        }
    }

    window.bulkDelete = async function (type) {
        const checkboxes = document.querySelectorAll(`.${type.slice(0, -1)}-checkbox`);
        const selectedIds = Array.from(checkboxes).filter(cb => cb.checked).map(cb => cb.value);

        if (selectedIds.length === 0) return;
        if (!confirm(`Are you sure you want to delete ${selectedIds.length} ${type} permanently?`)) return;

        try {
            const promises = selectedIds.map(id => deleteDoc(doc(db, type, id)));
            await Promise.all(promises);
            document.getElementById(`select-all-${type}`).checked = false;
            updateBulkUI(type);
        } catch (error) {
            console.error(`Error bulk deleting ${type}:`, error);
            alert(`Failed to delete some ${type}.`);
        }
    }
});
