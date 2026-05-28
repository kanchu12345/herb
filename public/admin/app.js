const API_BASE = 'http://localhost:5000/api';
let currentOrderId = null;

document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user'));
    
    if (!token || !user || user.role !== 'admin') {
        window.location.href = '/login.html';
        return;
    }

    initTabs();
    fetchDashboardStats(token);
    fetchOrders(token);
    fetchUsers(token);
    fetchProducts();

    // Modal Events
    document.getElementById('close-modal').addEventListener('click', closeModal);
    document.getElementById('modal-approve-btn').addEventListener('click', () => approveOrder(token));
});

function initTabs() {
    const navLinks = document.querySelectorAll('.nav-link');
    const tabPanes = document.querySelectorAll('.tab-pane');

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const tabId = link.getAttribute('data-tab');
            
            navLinks.forEach(l => l.classList.remove('active'));
            tabPanes.forEach(p => p.classList.remove('active'));
            
            link.classList.add('active');
            document.getElementById(`tab-${tabId}`).classList.add('active');
        });
    });
}

async function fetchDashboardStats(token) {
    try {
        const res = await fetch(`${API_BASE}/admin/dashboard-stats`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        
        document.getElementById('stat-total-users').innerText = data.totalUsers;
        document.getElementById('stat-pending-orders').innerText = data.pendingOrders;
        document.getElementById('stat-total-sales').innerText = data.totalSales.toLocaleString() + ' LKR';
    } catch (err) {
        console.error('Error fetching stats:', err);
    }
}

async function fetchOrders(token) {
    try {
        const res = await fetch(`${API_BASE}/orders/pending`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const orders = await res.json();
        
        const tbody = document.getElementById('orders-tbody');
        tbody.innerHTML = '';
        
        orders.forEach(order => {
            const statusClass = order.status === 'pending' ? 'pending' : 'approved';
            let actions = '';
            
            if (order.status === 'pending') {
                // Fix path separators for Windows environments if needed
                const imagePath = order.bank_slip_url ? order.bank_slip_url.replace(/\\/g, '/') : '';
                actions = `<button class="btn btn-primary" onclick="openSlipModal(${order.id}, '${imagePath}')">Review Slip</button>`;
            } else {
                actions = `<span class="text-muted"><i class="fa-solid fa-check"></i> Processed</span>`;
            }

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>#${order.id}</td>
                <td>${order.f_name} ${order.l_name}</td>
                <td>Product #${order.product_id || 1}</td>
                <td>${order.total_amount} LKR</td>
                <td><span class="badge ${statusClass}">${order.status.toUpperCase()}</span></td>
                <td><i class="fa-solid fa-image" style="color:var(--primary)"></i></td>
                <td>${actions}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        console.error('Error fetching orders:', err);
    }
}

async function fetchUsers(token) {
    try {
        const res = await fetch(`${API_BASE}/admin/users`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const users = await res.json();
        
        const tbody = document.getElementById('users-tbody');
        tbody.innerHTML = '';
        
        users.forEach(user => {
            const statusClass = user.status === 1 ? 'active' : 'inactive';
            const statusText = user.status === 1 ? 'Active' : 'Inactive';
            const sponsorName = user.sponsor_name || 'Root Node';

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>#${user.id}</td>
                <td>${user.first_name} ${user.last_name}</td>
                <td>${sponsorName}</td>
                <td style="color: #3b82f6; font-weight: bold;">${user.left_points || 0}</td>
                <td style="color: #f59e0b; font-weight: bold;">${user.right_points || 0}</td>
                <td><span class="badge ${statusClass}">${statusText}</span></td>
                <td>${new Date(user.join_date).toLocaleDateString()}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        console.error('Error fetching users:', err);
    }
}

function openSlipModal(orderId, imagePath) {
    currentOrderId = orderId;
    // Add uploads/ to the path since the DB only stores the filename
    document.getElementById('modal-slip-image').src = `http://localhost:5000/uploads/${imagePath}`;
    document.getElementById('slip-modal').classList.add('show');
}

function closeModal() {
    document.getElementById('slip-modal').classList.remove('show');
    currentOrderId = null;
}

async function approveOrder(token) {
    if (!currentOrderId) return;
    
    const btn = document.getElementById('modal-approve-btn');
    btn.innerText = 'Processing...';
    btn.disabled = true;

    try {
        const res = await fetch(`${API_BASE}/orders/${currentOrderId}/approve`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (res.ok) {
            alert('Order approved successfully! Points have bubbled up.');
            closeModal();
            fetchOrders(token);
            fetchDashboardStats(token);
            fetchUsers(token); // Users points might have updated
        } else {
            const data = await res.json();
            alert('Error: ' + data.message);
        }
    } catch (err) {
        console.error(err);
        alert('Server error.');
    } finally {
        btn.innerText = 'Approve & Bubble Points';
        btn.disabled = false;
    }
}

async function fetchProducts() {
    try {
        const res = await fetch(`${API_BASE}/orders/products`);
        const products = await res.json();
        
        const tbody = document.getElementById('products-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        
        products.forEach(p => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>#${p.id}</td>
                <td><strong>${p.name}</strong></td>
                <td>${Number(p.price).toLocaleString()} LKR</td>
                <td>${Number(p.courier_charge).toLocaleString()} LKR</td>
                <td><span class="badge" style="background: rgba(245, 158, 11, 0.1); color: #f59e0b;">${p.point_value} PV</span></td>
                <td>
                    <button class="btn btn-outline" style="padding: 0.25rem 0.5rem; font-size: 0.8rem;" onclick="openProductModal(${p.id}, '${p.name.replace(/'/g, "\\'")}', ${p.price}, ${p.courier_charge}, ${p.point_value}, '${p.badge_text || ''}', '${p.icon || 'fa-box'}')"><i class="fa-solid fa-pen"></i> Edit</button>
                    <button class="btn btn-outline" style="padding: 0.25rem 0.5rem; font-size: 0.8rem; border-color: #ef4444; color: #ef4444;" onclick="deleteProduct(${p.id})"><i class="fa-solid fa-trash"></i> Delete</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        console.error('Error fetching products:', err);
    }
}

// Add new Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    
    document.getElementById('modal-reject-btn')?.addEventListener('click', () => rejectOrder(token));
    document.getElementById('close-product-modal')?.addEventListener('click', closeProductModal);
    
    document.getElementById('product-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('product-id').value;
        const name = document.getElementById('product-name').value;
        const price = document.getElementById('product-price').value;
        const courier = document.getElementById('product-courier').value;
        const pv = document.getElementById('product-pv').value;
        const badge_text = document.getElementById('product-badge').value;
        const icon = document.getElementById('product-icon').value;
        
        const formData = new FormData();
        formData.append('name', name);
        formData.append('price', price);
        formData.append('courier_charge', courier);
        formData.append('point_value', pv);
        formData.append('badge_text', badge_text);
        formData.append('icon', icon);
        
        const imageFile = document.getElementById('product-image').files[0];
        if (imageFile) {
            formData.append('image', imageFile);
        }
        
        try {
            const url = id ? `${API_BASE}/admin/products/${id}` : `${API_BASE}/admin/products`;
            const method = id ? 'PUT' : 'POST';
            
            const res = await fetch(url, {
                method,
                headers: { 
                    'Authorization': `Bearer ${token}` 
                },
                body: formData
            });
            
            if(res.ok) {
                alert('Product saved successfully');
                closeProductModal();
                fetchProducts();
            } else {
                alert('Failed to save product');
            }
        } catch(err) {
            console.error(err);
        }
    });

    // Fetch withdrawals periodically or on load
    fetchWithdrawals(token);
});

async function rejectOrder(token) {
    if (!currentOrderId) return;
    try {
        const res = await fetch(`${API_BASE}/orders/${currentOrderId}/reject`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            alert('Order rejected.');
            closeModal();
            fetchOrders(token);
        }
    } catch (err) {
        console.error(err);
    }
}

function openProductModal(id = '', name = '', price = '', courier = '', pv = '', badge = '', icon = '') {
    document.getElementById('product-id').value = id;
    document.getElementById('product-name').value = name;
    document.getElementById('product-price').value = price;
    document.getElementById('product-courier').value = courier;
    document.getElementById('product-pv').value = pv;
    document.getElementById('product-badge').value = badge;
    document.getElementById('product-icon').value = icon;
    document.getElementById('product-modal-title').innerText = id ? 'Edit Product' : 'Add Product';
    document.getElementById('product-modal').classList.add('show');
}

async function runPayout() {
    const confirmPayout = confirm("Are you sure you want to run the daily payout? This will match points, add commissions to member wallets, and deduct matched points. This action cannot be undone.");
    if (!confirmPayout) return;

    const btn = document.getElementById('btn-run-payout');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Processing...';
    btn.disabled = true;

    try {
        const res = await fetch(`${API_BASE}/admin/payout`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();

        if (res.ok) {
            alert(`Success! ${data.message}\n\nStats:\n- Users Paid: ${data.stats.usersPaid}\n- Total Pairs Matched: ${data.stats.totalPairsMatched}\n- Total Commission: ${data.stats.totalCommissionPaid.toLocaleString()} LKR`);
            loadDashboardStats(); // Refresh any potential changes
        } else {
            alert('Error: ' + data.message);
        }
    } catch (err) {
        console.error(err);
        alert('A network error occurred while running payout.');
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

function closeProductModal() {
    document.getElementById('product-modal').classList.remove('show');
    document.getElementById('product-form').reset();
}

async function deleteProduct(id) {
    if(!confirm('Are you sure you want to delete this product?')) return;
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_BASE}/admin/products/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if(res.ok) {
            alert('Product deleted');
            fetchProducts();
        }
    } catch(err) {
        console.error(err);
    }
}

async function fetchWithdrawals(token) {
    try {
        const res = await fetch(`${API_BASE}/admin/withdrawals`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const withdrawals = await res.json();
        
        const tbody = document.getElementById('withdrawals-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        
        if (withdrawals.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 2rem;">No withdrawal requests.</td></tr>`;
            return;
        }

        withdrawals.forEach(w => {
            const statusClass = w.status === 'pending' ? 'pending' : (w.status === 'approved' ? 'approved' : 'rejected');
            let actions = '';
            
            if (w.status === 'pending') {
                actions = `
                    <button class="btn btn-success" style="padding: 0.25rem 0.5rem; font-size: 0.8rem;" onclick="processWithdrawal(${w.id}, 'approve')"><i class="fa-solid fa-check"></i></button>
                    <button class="btn btn-danger" style="padding: 0.25rem 0.5rem; font-size: 0.8rem;" onclick="processWithdrawal(${w.id}, 'reject')"><i class="fa-solid fa-times"></i></button>
                `;
            } else {
                actions = `<span class="text-muted">${w.status.toUpperCase()}</span>`;
            }

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>#${w.id}</td>
                <td>${w.f_name} ${w.l_name}</td>
                <td>${Number(w.amount).toLocaleString()} LKR</td>
                <td><span class="badge ${statusClass}">${w.status.toUpperCase()}</span></td>
                <td>${actions}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        console.error('Error fetching withdrawals:', err);
    }
}

async function processWithdrawal(id, action) {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_BASE}/admin/withdrawals/${id}/${action}`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if(res.ok) {
            alert(`Withdrawal ${action}d successfully`);
            fetchWithdrawals(token);
        } else {
            const data = await res.json();
            alert('Error: ' + data.message);
        }
    } catch(err) {
        console.error(err);
    }
}
