// store.js - Logic for Lanka Direct Checkout Flow

document.addEventListener('DOMContentLoaded', () => {
    // 1. Check URL for Sponsor ID and Position (e.g., ?ref=123&pos=left)
    const urlParams = new URLSearchParams(window.location.search);
    const refId = urlParams.get('ref');
    const pos = urlParams.get('pos'); // left or right
    
    const hasSponsorCb = document.getElementById('has-sponsor-checkbox');
    const netFields = document.getElementById('network-fields-container');

    if (hasSponsorCb && netFields) {
        hasSponsorCb.addEventListener('change', (e) => {
            netFields.style.display = e.target.checked ? 'block' : 'none';
        });

        if (refId) {
            hasSponsorCb.checked = true;
            netFields.style.display = 'block';
            const sponsorInput = document.getElementById('sponsor_id');
            if (sponsorInput) {
                sponsorInput.value = refId;
            }
        } else {
            hasSponsorCb.checked = false;
            netFields.style.display = 'none';
        }
    }

    if (pos) {
        // Pre-select the Left/Right radio button
        const leftRadio = document.querySelector('input[name="position"][value="left"]');
        const rightRadio = document.querySelector('input[name="position"][value="right"]');
        if (pos === 'left' && leftRadio) leftRadio.checked = true;
        if (pos === 'right' && rightRadio) rightRadio.checked = true;
    }

    // 2. Handle Form Submission
    const checkoutForm = document.getElementById('checkout-form');
    if (checkoutForm) {
        checkoutForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const submitBtn = document.getElementById('submit-btn');
            const originalText = submitBtn.innerHTML;
            
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Processing...';
            
            try {
                // Use FormData to handle text fields AND the file upload seamlessly
                const formData = new FormData(checkoutForm);
                
                const response = await fetch('/api/checkout', {
                    method: 'POST',
                    body: formData // No Content-Type header required, browser sets it for FormData automatically
                });
                
                const data = await response.json();
                
                if (response.ok) {
                    alert('Success! ' + data.message + ' Your User ID is: ' + data.userId);
                    closeCheckoutModal();
                    checkoutForm.reset();
                    // Optionally redirect to member login
                    // window.location.href = '/member';
                } else {
                    alert('Error: ' + data.message);
                }
                
            } catch (error) {
                console.error(error);
                alert('A network error occurred. Please try again or check if the backend server is running.');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalText;
            }
        });
    }
});

function openCheckoutModal(productId) {
    document.getElementById('product_id').value = productId;
    const modal = document.getElementById('checkout-modal');
    modal.classList.remove('hidden');
    // Prevent background scrolling
    document.body.style.overflow = 'hidden';
}

function closeCheckoutModal() {
    const modal = document.getElementById('checkout-modal');
    modal.classList.add('hidden');
    // Restore background scrolling
    document.body.style.overflow = 'auto';
}

async function fetchAndRenderProducts() {
    const container = document.getElementById('products-grid-container');
    if (!container) return; // Not on the landing page

    try {
        const res = await fetch('/api/orders/products');
        const products = await res.json();

        container.innerHTML = '';
        if (products.length === 0) {
            container.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; padding: 2rem;">No products available right now.</div>';
            return;
        }

        products.forEach(p => {
            const isPremium = p.price >= 2000;
            const cardClass = isPremium ? 'product-card premium' : 'product-card';
            const iconClass = p.icon || 'fa-box';
            const iconColor = isPremium ? 'text-accent' : 'text-primary';
            const btnClass = isPremium ? 'btn btn-accent btn-block' : 'btn btn-primary btn-block';
            
            let badgeHtml = '';
            if (p.badge_text) {
                badgeHtml = `<div class="discount-tag">${p.badge_text}</div>`;
            }

            let shippingHtml = '';
            if (Number(p.courier_charge) === 0) {
                shippingHtml = `<span class="shipping free">Free Courier</span>`;
            } else {
                shippingHtml = `<span class="shipping">+${Number(p.courier_charge).toLocaleString()} LKR Courier</span>`;
            }

            let imageContent = `<i class="fa-solid ${iconClass} fa-4x ${iconColor}"></i>`;
            if (p.image_url) {
                imageContent = `<img src="${p.image_url}" alt="${p.name}" style="width: 100%; height: 100%; object-fit: cover;">`;
            }

            const cardHtml = `
                <div class="${cardClass}">
                    <div class="product-image">
                        ${badgeHtml}
                        ${imageContent}
                    </div>
                    <div class="product-info">
                        <h3 class="product-title">${p.name}</h3>
                        <p class="product-desc">Premium quality garlic bites. Join the Lanka Direct network with this package.</p>
                        <div class="product-meta">
                            <span class="price">${Number(p.price).toLocaleString()} LKR</span>
                            ${shippingHtml}
                        </div>
                        <div class="product-points"><i class="fa-solid fa-star"></i> ${p.point_value} Point Value (PV)</div>
                        <button class="${btnClass}" onclick="openCheckoutModal(${p.id})">Buy Now & Join</button>
                    </div>
                </div>
            `;
            container.innerHTML += cardHtml;
        });
    } catch (error) {
        console.error('Failed to fetch products:', error);
        container.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; padding: 2rem; color: red;">Failed to load products. Please try again later.</div>';
    }
}

// Call on load
document.addEventListener('DOMContentLoaded', fetchAndRenderProducts);
