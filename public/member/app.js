const API_BASE = 'http://localhost:5000/api';

document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user'));
    
    if (!token || !user || user.role !== 'member') {
        window.location.href = '/login.html';
        return;
    }
    
    loadUserDashboard(user.id, token); 
    loadOrders(user.id, token);
    loadCommission(user.id, token);
    loadWithdrawals(user.id, token);

    // Withdrawal Form
    const withForm = document.getElementById('withdrawal-form');
    if (withForm) {
        withForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const amount = document.getElementById('with-amount').value;
            
            if (amount < 500) {
                alert('Minimum withdrawal amount is 500 LKR');
                return;
            }

            try {
                const res = await fetch(`${API_BASE}/members/${user.id}/withdrawals`, {
                    method: 'POST',
                    headers: { 
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}` 
                    },
                    body: JSON.stringify({ amount })
                });
                const data = await res.json();
                
                if (res.ok) {
                    alert('Withdrawal requested successfully!');
                    withForm.reset();
                    loadWithdrawals(user.id, token);
                } else {
                    alert('Error: ' + data.message);
                }
            } catch (err) {
                console.error(err);
                alert('A network error occurred.');
            }
        });
    }

    // Profile Form
    const profileForm = document.getElementById('profile-form');
    if (profileForm) {
        profileForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const data = {
                f_name: document.getElementById('prof-fname').value,
                l_name: document.getElementById('prof-lname').value,
                nic: document.getElementById('prof-nic').value,
                mobile: document.getElementById('prof-mobile').value,
                address: document.getElementById('prof-city').value
            };
            try {
                const res = await fetch(`${API_BASE}/members/${user.id}/profile`, {
                    method: 'PUT',
                    headers: { 
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}` 
                    },
                    body: JSON.stringify(data)
                });
                if (res.ok) {
                    alert('Profile updated successfully!');
                    // Update user info in local storage
                    user.f_name = data.f_name;
                    user.l_name = data.l_name;
                    localStorage.setItem('user', JSON.stringify(user));
                    loadUserDashboard(user.id, token);
                } else {
                    alert('Failed to update profile.');
                }
            } catch (err) {
                console.error(err);
            }
        });
    }

    // Password Form
    const passForm = document.getElementById('password-form');
    if (passForm) {
        passForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const oldPass = document.getElementById('old-pass').value;
            const newPass = document.getElementById('new-pass').value;
            const confirmPass = document.getElementById('confirm-pass').value;

            if (newPass !== confirmPass) {
                alert('New passwords do not match!');
                return;
            }

            try {
                const res = await fetch(`${API_BASE}/members/${user.id}/password`, {
                    method: 'PUT',
                    headers: { 
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}` 
                    },
                    body: JSON.stringify({ oldPassword: oldPass, newPassword: newPass })
                });
                const data = await res.json();
                if (res.ok) {
                    alert('Password updated successfully!');
                    passForm.reset();
                } else {
                    alert('Error: ' + data.message);
                }
            } catch (err) {
                console.error(err);
            }
        });
    }
});

function switchTab(tabId) {
    // Hide all sections
    document.querySelectorAll('.tab-section').forEach(sec => sec.classList.remove('active'));
    // Un-highlight all buttons
    document.querySelectorAll('.sidebar-btn').forEach(btn => btn.classList.remove('active'));
    
    // Show target section
    const target = document.getElementById('tab-' + tabId);
    if (target) target.classList.add('active');
    
    // Highlight button
    const btn = document.querySelector(`button[onclick="switchTab('${tabId}')"]`);
    if (btn) btn.classList.add('active');
}

function logout() {
    localStorage.clear();
    window.location.href = '/login.html';
}

async function loadUserDashboard(userId, token) {
    try {
        const res = await fetch(`${API_BASE}/members/${userId}/dashboard`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) {
            if(res.status === 401 || res.status === 403) logout();
            return;
        }
        const data = await res.json();
        
        // Populate Welcome & Profile Card
        const fullName = `${data.user.first_name} ${data.user.last_name}`;
        document.getElementById('welcome-name').innerText = `Welcome back, ${fullName}`;
        document.getElementById('profile-name').innerText = fullName;
        
        document.getElementById('welcome-id').innerText = userId;
        document.getElementById('profile-id-badge').innerText = `ID: ${userId}`;

        // Populate referral links
        const refLinkLeft = document.getElementById('ref-link-left');
        const refLinkRight = document.getElementById('ref-link-right');
        const refCode = data.user.referral_code || userId;
        if (refLinkLeft) refLinkLeft.value = `http://localhost:5000/?ref=${refCode}&pos=left`;
        if (refLinkRight) refLinkRight.value = `http://localhost:5000/?ref=${refCode}&pos=right`;

        // Populate Profile Form fields so user can edit them
        const profFname = document.getElementById('prof-fname');
        if (profFname && profFname.value === '') {
            profFname.value = data.user.first_name || '';
            document.getElementById('prof-lname').value = data.user.last_name || '';
            // NIC, Mobile, City would ideally be fetched from the dashboard API as well.
            // Assuming they are added in the future or fetched via a dedicated profile endpoint.
        }

        // Fetch and Render Tree
        fetchTree(userId, token);
    } catch (err) {
        console.error('Error fetching dashboard:', err);
    }
}

async function loadOrders(userId, token) {
    try {
        const res = await fetch(`${API_BASE}/members/${userId}/orders`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const orders = await res.json();
        
        const tbody = document.getElementById('orders-tbody');
        if (!tbody) return;

        if (orders.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align: center;">No orders found.</td></tr>';
            return;
        }

        tbody.innerHTML = '';
        orders.forEach(order => {
            const date = new Date(order.created_at).toLocaleDateString();
            const statusClass = order.status === 'approved' ? 'badge-success' : 'badge-warning';
            tbody.innerHTML += `
                <tr>
                    <td>#ORD-${order.id}</td>
                    <td>${date}</td>
                    <td>${order.total_amount.toLocaleString()} LKR</td>
                    <td><span class="badge ${statusClass}">${order.status.toUpperCase()}</span></td>
                </tr>
            `;
        });
    } catch (err) {
        console.error('Error fetching orders:', err);
    }
}

async function loadCommission(userId, token) {
    try {
        const res = await fetch(`${API_BASE}/members/${userId}/commission`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        
        const commLeft = document.getElementById('comm-left');
        if (commLeft) {
            commLeft.innerText = data.left_points;
            document.getElementById('comm-right').innerText = data.right_points;
            document.getElementById('comm-pairs').innerText = data.pairs;
            document.getElementById('comm-total').innerText = data.estimated_commission.toLocaleString() + ' LKR';
        }
    } catch (err) {
        console.error('Error fetching commission:', err);
    }
}

async function fetchTree(userId, token) {
    try {
        const res = await fetch(`${API_BASE}/members/${userId}/tree`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const treeData = await res.json();
        
        const container = document.getElementById('tree-container');
        if (!container) return;
        container.innerHTML = ''; // Clear existing
        
        const treeWrap = document.createElement('div');
        treeWrap.className = 'tree';
        
        const ul = document.createElement('ul');
        ul.appendChild(createTreeNode(treeData, 0));
        
        treeWrap.appendChild(ul);
        container.appendChild(treeWrap);
    } catch (err) {
        console.error('Error fetching tree:', err);
    }
}

function createTreeNode(node, currentLevel) {
    const li = document.createElement('li');
    
    if (node) {
        const statusText = node.status === 1 ? 'Active' : 'Inactive';
        const bg = node.status === 1 ? 'background: #dcfce7; color: #166534;' : 'background: #fee2e2; color: #991b1b;';
        
        li.innerHTML = `
            <div style="padding: 10px; border-radius: 8px; border: 1px solid var(--border); width: 120px; margin: 0 auto; background: white;">
                <div style="font-weight: 600; font-size: 0.9rem; margin-bottom: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${node.first_name} ${node.last_name}</div>
                <div style="${bg} padding: 2px 5px; border-radius: 10px; font-size: 0.75rem;">${statusText}</div>
            </div>
        `;
        
        if (currentLevel < 2) {
            const childrenUl = document.createElement('ul');
            childrenUl.appendChild(createTreeNode(node.left, currentLevel + 1));
            childrenUl.appendChild(createTreeNode(node.right, currentLevel + 1));
            li.appendChild(childrenUl);
        }
    } else {
        li.innerHTML = `
            <div style="padding: 10px; border-radius: 8px; border: 1px dashed #cbd5e1; width: 120px; margin: 0 auto; background: #f8fafc; color: #94a3b8;">
                <i class="fa-solid fa-user-plus" style="font-size: 1.5rem; margin-bottom: 5px;"></i>
                <div style="font-size: 0.8rem;">Available</div>
            </div>
        `;
    }
    
    return li;
}

function copyRef(id) {
    const copyText = document.getElementById(id);
    if (!copyText) return;
    copyText.select();
    copyText.setSelectionRange(0, 99999); 
    navigator.clipboard.writeText(copyText.value);
    alert("Referral link copied to clipboard: " + copyText.value);
}

async function loadWithdrawals(userId, token) {
    try {
        const res = await fetch(`${API_BASE}/members/${userId}/withdrawals`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const withdrawals = await res.json();
        
        const tbody = document.getElementById('withdrawals-tbody');
        if (!tbody) return;

        // Calculate pending total
        let pendingTotal = 0;
        withdrawals.forEach(w => {
            if (w.status === 'pending') pendingTotal += Number(w.amount);
        });

        // Fetch income from dashboard to update available balance
        const dashRes = await fetch(`${API_BASE}/members/${userId}/dashboard`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const dashData = await dashRes.json();
        const currentBal = Number(dashData.income.current_bal) || 0;
        const availableBal = currentBal - pendingTotal;
        
        document.getElementById('with-available-bal').innerText = availableBal.toLocaleString() + ' LKR';

        if (withdrawals.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align: center;">No withdrawals found.</td></tr>';
            return;
        }

        tbody.innerHTML = '';
        withdrawals.forEach(w => {
            const date = new Date(w.requested_at).toLocaleDateString();
            let statusClass = 'badge-warning';
            if (w.status === 'approved') statusClass = 'badge-success';
            if (w.status === 'rejected') statusClass = 'badge-danger';
            
            tbody.innerHTML += `
                <tr>
                    <td>#REQ-${w.id}</td>
                    <td>${date}</td>
                    <td>${Number(w.amount).toLocaleString()} LKR</td>
                    <td><span class="badge ${statusClass}">${w.status.toUpperCase()}</span></td>
                </tr>
            `;
        });
    } catch (err) {
        console.error('Error fetching withdrawals:', err);
    }
}
