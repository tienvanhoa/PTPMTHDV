// js/main.js

// State quản lý giỏ hàng
let cart = JSON.parse(localStorage.getItem("foodhub_cart")) || [];
let allDishes = [];

// --- 1. KHỞI TẠO ---
document.addEventListener("DOMContentLoaded", async () => {
    // Gọi hàm checkAuth từ js/auth.js để cập nhật Header (Hiển thị tên user)
    if (window.checkAuth) {
        window.checkAuth();
    }
    // checkAuthStatus(); // Kiểm tra đã đăng nhập chưa
    updateCartUI();    // Hiển thị giỏ hàng
    await loadMenu();  // Gọi API tải món ăn
});

// --- 2. KẾT NỐI BACKEND (Restaurant Service) ---
async function loadMenu() {
    const grid = document.getElementById("menuGrid");
    
    try {
        // GỌI API GATEWAY: Lấy danh sách nhà hàng
        const restaurants = await apiRequest(API.RESTAURANT);
        
        allDishes = [];
        // Duyệt từng nhà hàng để lấy menu
        // (Cách này đơn giản, tối ưu hơn là có API get all dishes)
        for (const res of restaurants) {
            try {
                const menu = await apiRequest(`${API.RESTAURANT}/${res.id}/menu`);
                // Gắn thêm tên nhà hàng vào từng món
                const dishesWithInfo = menu.map(d => ({
                    ...d,
                    restaurantId: res.id,
                    restaurantName: res.name
                }));
                allDishes = allDishes.concat(dishesWithInfo);
            } catch (err) {
                console.warn(`Lỗi tải menu nhà hàng ${res.id}`);
            }
        }

        renderMenu(allDishes);

    } catch (error) {
        console.error(error);
        grid.innerHTML = `<div style="text-align:center; grid-column:1/-1; color:red;">
            <h3>⚠️ Lỗi kết nối</h3>
            <p>Không thể tải dữ liệu từ Gateway (8080).<br>${error.message}</p>
        </div>`;
    }
}

function renderMenu(dishes) {
    const grid = document.getElementById("menuGrid");
    
    if (dishes.length === 0) {
        grid.innerHTML = `<p style="text-align:center; grid-column:1/-1;">Chưa có món ăn nào.</p>`;
        return;
    }

    grid.innerHTML = dishes.map(item => `
        <div class="menu-card">
            <img src="${item.imageUrl || 'https://via.placeholder.com/300x200?text=Food'}" alt="${item.name}">
            <div class="menu-card-content">
                <div class="menu-card-header">
                    <h3 class="menu-card-title">${item.name}</h3>
                    <span class="menu-card-price">${formatMoney(item.price)}</span>
                </div>
                <div class="menu-card-restaurant">🏪 ${item.restaurantName}</div>
                <p class="menu-card-desc">${item.description || 'Món ngon hấp dẫn'}</p>
                
                <button class="add-to-cart" onclick='addToCart(${JSON.stringify(item)})'>
                    + Thêm vào giỏ
                </button>
            </div>
        </div>
    `).join("");
}

// --- 3. XỬ LÝ GIỎ HÀNG ---
function addToCart(dish) {
    // Kiểm tra xem món mới có cùng nhà hàng với món trong giỏ không
    if (cart.length > 0 && cart[0].restaurantId !== dish.restaurantId) {
        if(!confirm("Giỏ hàng chỉ được chứa món của 1 nhà hàng. Bạn có muốn xóa giỏ hàng cũ để thêm món mới?")) {
            return;
        }
        cart = []; // Reset giỏ nếu khác nhà hàng
    }

    const existing = cart.find(i => i.id === dish.id);
    if (existing) {
        existing.quantity++;
    } else {
        cart.push({ ...dish, quantity: 1 });
    }
    
    saveCart();
    // Hiệu ứng mở giỏ hàng
    document.getElementById("cartSidebar").classList.add("active");
    document.getElementById("overlay").classList.add("active");
}

function updateCartUI() {
    const countEl = document.getElementById("cartCount");
    const itemsEl = document.getElementById("cartItems");
    const totalEl = document.getElementById("cartTotal");

    // Update badge số lượng
    const totalQty = cart.reduce((sum, i) => sum + i.quantity, 0);
    countEl.innerText = totalQty;

    if (cart.length === 0) {
        itemsEl.innerHTML = `<div class="empty-cart"><p>Giỏ hàng trống</p></div>`;
        totalEl.innerText = "0 ₫";
        return;
    }

    // Tính tổng tiền
    let total = 0;
    itemsEl.innerHTML = cart.map((item, index) => {
        total += item.price * item.quantity;
        return `
            <div class="cart-item">
                <img src="${item.imageUrl || 'https://via.placeholder.com/60'}" alt="${item.name}">
                <div class="cart-info" style="flex:1">
                    <h4>${item.name}</h4>
                    <p>${formatMoney(item.price)}</p>
                    <div class="qty-control">
                        <button class="qty-btn" onclick="updateItemQty(${index}, -1)">-</button>
                        <span>${item.quantity}</span>
                        <button class="qty-btn" onclick="updateItemQty(${index}, 1)">+</button>
                    </div>
                </div>
                <button class="remove-btn" onclick="updateItemQty(${index}, -999)">Xóa</button>
            </div>
        `;
    }).join("");

    totalEl.innerText = formatMoney(total);
}

function updateItemQty(index, delta) {
    cart[index].quantity += delta;
    if (cart[index].quantity <= 0) {
        cart.splice(index, 1);
    }
    saveCart();
}

function saveCart() {
    localStorage.setItem("foodhub_cart", JSON.stringify(cart));
    updateCartUI();
}

function toggleCart() {
    document.getElementById("cartSidebar").classList.toggle("active");
    document.getElementById("overlay").classList.toggle("active");
}

function closePanels() {
    document.getElementById("cartSidebar").classList.remove("active");
    document.getElementById("overlay").classList.remove("active");
}

// --- 4. AUTHENTICATION ---
function checkAuthStatus() {
    const user = JSON.parse(localStorage.getItem("foodhub_auth"));
    const btn = document.getElementById("authBtn");

    if (user) {
        btn.innerHTML = `👤 ${user.email}`;
        btn.onclick = (e) => {
            e.preventDefault();
            if(confirm("Bạn có muốn đăng xuất?")) {
                localStorage.removeItem("foodhub_auth");
                window.location.reload();
            }
        };
    }
}

function handleAuthClick() {
    const user = JSON.parse(localStorage.getItem("foodhub_auth"));
    if (!user) {
        window.location.href = "auth/login.html";
    }
}

// --- 5. CHECKOUT (Đặt hàng & Thanh toán) ---
async function checkout() {
    const user = JSON.parse(localStorage.getItem("foodhub_auth"));
    
    // 1. Validate Login
    if (!user) {
        alert("Vui lòng đăng nhập để đặt hàng!");
        window.location.href = "auth/login.html";
        return;
    }

    // 2. Validate Giỏ hàng
    if (cart.length === 0) return;

    // 3. Nhập địa chỉ (Demo dùng prompt, thực tế nên là form)
    const address = prompt("Nhập địa chỉ giao hàng của bạn:", "Hà Nội");
    if (!address) return;

    // 4. Chuẩn bị dữ liệu gửi Backend
    const restaurantId = cart[0].restaurantId;
    const orderReq = {
        userId: user.userId,
        restaurantId: restaurantId,
        deliveryAddress: address,
        items: cart.map(i => ({ dishId: i.id, quantity: i.quantity }))
    };

    try {
        // B1: Gọi Order Service tạo đơn
        // POST http://localhost:8080/api/v1/orders
        const order = await apiRequest(API.ORDER, "POST", orderReq);
        console.log("Đơn hàng đã tạo:", order);

        // B2: Gọi Payment Service lấy link VNPAY
        // POST http://localhost:8080/api/v1/payments/create?orderId=...
        const paymentUrl = await apiRequest(`${API.PAYMENT}/create?orderId=${order.id}&amount=${order.totalAmount}`, "POST");

        // B3: Xử lý kết quả
        if (paymentUrl) {
            // Clear giỏ hàng
            cart = []; saveCart();
            // Chuyển hướng sang VNPAY
            window.location.href = paymentUrl;
        } else {
            alert("Lỗi: Không nhận được link thanh toán.");
        }

    } catch (err) {
        alert("Đặt hàng thất bại: " + err.message);
    }
}