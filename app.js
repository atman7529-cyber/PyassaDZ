const cfg = window.__PYASSADZ_CONFIG__ || {};
const SUPABASE_URL = (cfg.supabaseUrl || "https://uhbgdjnzdgaqevqfoadd.supabase.co").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = cfg.supabaseAnonKey || "";
const EDGE_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/create-order`;

const memoryStore = new Map();
const safeStorage = {
  getItem(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memoryStore.has(key) ? memoryStore.get(key) : null;
    }
  },
  setItem(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      memoryStore.set(key, String(value));
    }
  },
  removeItem(key) {
    try {
      windowet.localStorage.removeItem(key);
    } catch {
      memoryStore.delete(key);
    }
  }
};

let sb = null;
let supabaseInitError = "";
if (SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase?.createClient) {
  try {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: safeStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
      }
    });
  } catch (err) {
    sb = null;
    supabaseInitError = err?.message || "تعذر تهيئة عميل Supabase.";
  }
}
const hasSupabase = Boolean(sb);

const read = (key, fallback) => {
  try {
    const raw = safeStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

let products = [];
let adminProducts = [];
let adminOrders = [];
let cart = read("pyassadz_cart", []);
let activeCategory = "الكل";
let currentSession = null;

const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat("fr-DZ").format(Number(n) || 0) + " دج";
const saveCart = () => safeStorage.setItem("pyassadz_cart", JSON.stringify(cart));

let toastTimer;
function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 3000);
}

function escapeHtml(s = "") {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function safeImageUrl(url) {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) {
    return trimmed;
  }
  return "";
}

function isAdminSession(session) {
  return session?.user?.app_metadata?.role === "admin";
}

function getCartRows() {
  return cart
    .map(x => ({ ...x, p: products.find(p => String(p.id) === String(x.id)) }))
    .filter(x => x.p);
}

function total() {
  return getCartRows().reduce((s, x) => s + Number(x.p.price) * x.qty, 0);
}

function renderProducts() {
  const q = $("searchInput").value.trim().toLowerCase();
  const list = products.filter(p =>
    (activeCategory === "الكل" || p.category === activeCategory) &&
    [p.name, p.car_compatibility, p.description, p.category].join(" ").toLowerCase().includes(q)
  );
  $("productCount").textContent = `${list.length} منتج`;
  const emptyEl = $("emptyState");
  if (!hasSupabase) {
    emptyEl.textContent = "المتجر غير متصل بقاعدة البيانات حالياً (يرجى إعداد SUPABASE_ANON_KEY).";
    emptyEl.classList.remove("hidden");
  } else {
    emptyEl.textContent = "لا توجد منتجات مطابقة. جرّب كلمة بحث أخرى.";
    emptyEl.classList.toggle("hidden", list.length !== 0);
  }

  $("productGrid").innerHTML = list.map(p => {
    const imgUrl = safeImageUrl(p.image_url);
    const hasStock = p.stock === null || p.stock === undefined || Number(p.stock) > 0;
    const stockText = p.stock === null || p.stock === undefined
      ? ""
      : hasStock
        ? `المتوفر: ${Number(p.stock)}`
        : "غير متوفر";
    const visual = imgUrl
      ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.name)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'⚙️'}))">`
      : "<span>⚙️</span>";
    const subtitle = [p.car_compatibility, p.description].filter(Boolean).join(" · ");

    return `<article class="product-card">
      <div class="product-visual"><small>${escapeHtml(p.category || "عام")}</small>${visual}</div>
      <div class="product-info">
        <h3>${escapeHtml(p.name)}</h3>
        <p>${escapeHtml(subtitle || "—")}</p>
        ${stockText ? `<span class="stock-tag ${hasStock ? "" : "out"}">${escapeHtml(stockText)}</span>` : ""}
        <div class="product-bottom">
          <strong class="price">${money(p.price)}</strong>
          <button class="add-btn" data-add="${escapeHtml(p.id)}" ${hasStock ? "" : "disabled"}>${hasStock ? "أضف للسلة +" : "نفد المخزون"}</button>
        </div>
      </div>
    </article>`;
  }).join("");

  document.querySelectorAll("[data-add]").forEach(b => {
    b.onclick = () => addToCart(b.dataset.add);
  });
}

function addToCart(id) {
  const product = products.find(p => String(p.id) === String(id));
  if (!product) return;
  const maxStock = product.stock === null || product.stock === undefined ? Infinity : Number(product.stock);
  if (maxStock <= 0) {
    toast("هذا المنتج غير متوفر حالياً");
    return;
  }
  const item = cart.find(x => String(x.id) === String(id));
  if (item) {
    if (item.qty >= maxStock) {
      toast(`الكمية المتوفرة في المخزون: ${maxStock}`);
      return;
    }
    item.qty++;
  } else {
    cart.push({ id: product.id, qty: 1 });
  }
  saveCart();
  renderCart();
  toast("تمت إضافة القطعة إلى السلة");
}

function renderCart() {
  const rows = getCartRows();
  $("cartCount").textContent = rows.reduce((s, x) => s + x.qty, 0);
  $("cartItems").innerHTML = rows.length
    ? rows.map(x => `<div class="cart-row">
        <div><strong>${escapeHtml(x.p.name)}</strong><small>${money(x.p.price)} × ${x.qty}</small></div>
        <div class="qty">
          <button data-dec="${escapeHtml(x.p.id)}">−</button>
          <b>${x.qty}</b>
          <button data-inc="${escapeHtml(x.p.id)}">+</button>
        </div>
      </div>`).join("")
    : '<p class="muted">السلة فارغة حالياً.</p>';

  document.querySelectorAll("[data-inc]").forEach(b => {
    b.onclick = () => changeQty(b.dataset.inc, 1);
  });
  document.querySelectorAll("[data-dec]").forEach(b => {
    b.onclick = () => changeQty(b.dataset.dec, -1);
  });
  $("cartTotal").textContent = money(total());
}

function changeQty(id, delta) {
  const x = cart.find(i => String(i.id) === String(id));
  if (!x) return;
  if (delta > 0) {
    const product = products.find(p => String(p.id) === String(id));
    const maxStock = product && product.stock !== null && product.stock !== undefined ? Number(product.stock) : Infinity;
    if (x.qty >= maxStock) {
      toast(`الكمية المتوفرة في المخزون: ${maxStock}`);
      return;
    }
  }
  x.qty += delta;
  if (x.qty <= 0) {
    cart = cart.filter(i => String(i.id) !== String(id));
  }
  saveCart();
  renderCart();
}

function openModal(id) {
  $(id).classList.remove("hidden");
}

function closeModal(id) {
  $(id).classList.add("hidden");
}

async function loadProducts() {
  if (!sb) {
    products = [];
    renderProducts();
    renderCart();
    return;
  }
  const { data, error } = await sb
    .from("products")
    .select("id, name, description, price, image_url, category, car_compatibility, stock, active, created_at")
    .eq("active", true)
    .order("created_at", { ascending: false });

  if (error) {
    toast("تعذر تحميل المنتجات من الخادم");
    renderProducts();
    renderCart();
    return;
  }

  products = data || [];
  renderProducts();
  renderCart();
}

async function loadAdminProducts() {
  if (!sb || !isAdminSession(currentSession)) return;
  const { data, error } = await sb
    .from("products")
    .select("id, name, description, price, image_url, category, car_compatibility, stock, active, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    $("adminProducts").innerHTML = '<p class="muted">تعذر تحميل المنتجات.</p>';
    return;
  }
  adminProducts = data || [];
  renderAdminProducts();
}

async function loadAdminOrders() {
  if (!sb || !isAdminSession(currentSession)) return;
  $("adminOrders").innerHTML = '<p class="muted">جاري تحميل الطلبات...</p>';

  const { data, error } = await sb
    .from("orders")
    .select("id, customer_name, phone, address, total, status, created_at, order_items(product_id, product_name, quantity, unit_price)")
    .order("created_at", { ascending: false });

  if (error) {
    $("adminOrders").innerHTML = '<p class="muted">تعذر تحميل الطلبات. تحقق من صلاحيات المشرف وسياسات RLS.</p>';
    return;
  }
  adminOrders = data || [];
  renderAdminOrders();
}

function renderAdminProducts() {
  if (!adminProducts.length) {
    $("adminProducts").innerHTML = '<p class="muted">لا توجد منتجات في قاعدة البيانات.</p>';
    return;
  }
  $("adminProducts").innerHTML = adminProducts.map(p => `<div class="admin-item">
    <span>
      <b>${escapeHtml(p.name)}</b>
      <span class="status-badge ${p.active ? "" : "inactive"}">${p.active ? "نشط" : "متوقف"}</span>
      <br>
      <small>${money(p.price)} · ${escapeHtml(p.car_compatibility || "—")} · ${escapeHtml(p.category || "—")} · المخزون: ${Number(p.stock ?? 0)}</small>
    </span>
    <div class="admin-actions">
      <button class="toggle-btn" data-toggle="${escapeHtml(p.id)}" data-active="${p.active ? "1" : "0"}">${p.active ? "إيقاف" : "تفعيل"}</button>
      <button data-del="${escapeHtml(p.id)}">حذف</button>
    </div>
  </div>`).join("");

  document.querySelectorAll("[data-toggle]").forEach(b => {
    b.onclick = async () => {
      if (!sb || !isAdminSession(currentSession)) return;
      const nextActive = b.dataset.active !== "1";
      b.disabled = true;
      const { error } = await sb.from("products").update({ active: nextActive }).eq("id", b.dataset.toggle);
      if (error) {
        toast("تعذر تحديث حالة المنتج");
        b.disabled = false;
        return;
      }
      toast(nextActive ? "تم تفعيل المنتج" : "تم إيقاف المنتج");
      await Promise.all([loadAdminProducts(), loadProducts()]);
    };
  });

  document.querySelectorAll("[data-del]").forEach(b => {
    b.onclick = async () => {
      if (!sb || !isAdminSession(currentSession)) return;
      b.disabled = true;
      const { error } = await sb.from("products").delete().eq("id", b.dataset.del);
      if (error) {
        toast("تعذر حذف المنتج (قد يكون مرتبطاً بطلبات سابقة؛ استخدم زر إيقاف بدلاً من ذلك)");
        b.disabled = false;
        return;
      }
      cart = cart.filter(x => String(x.id) !== String(b.dataset.del));
      saveCart();
      toast("تم حذف المنتج");
      await Promise.all([loadAdminProducts(), loadProducts()]);
    };
  });
}

function renderAdminOrders() {
  if (!adminOrders.length) {
    $("adminOrders").innerHTML = '<p class="muted">لا توجد طلبات مسجلة حتى الآن.</p>';
    return;
  }
  $("adminOrders").innerHTML = adminOrders.map(o => {
    const itemsHtml = Array.isArray(o.order_items) && o.order_items.length
      ? `<ul class="order-items-list">${o.order_items.map(it =>
          `<li>${escapeHtml(it.product_name)} × ${Number(it.quantity)} (${money(it.unit_price)})</li>`
        ).join("")}</ul>`
      : "";
    const dateStr = o.created_at ? new Date(o.created_at).toLocaleString("ar-DZ") : "";
    return `<div class="admin-item order-card">
      <div>
        <b>#${escapeHtml(o.id)} — ${escapeHtml(o.customer_name)}</b>
        <span class="status-badge">${escapeHtml(o.status || "جديد")}</span>
        <br>
        <small>${escapeHtml(o.phone)} · ${escapeHtml(o.address)} · ${money(o.total)}${dateStr ? " · " + escapeHtml(dateStr) : ""}</small>
      </div>
      ${itemsHtml}
    </div>`;
  }).join("");
}

function showAuthError(msg) {
  const el = $("adminAuthError");
  if (!msg) {
    el.textContent = "";
    el.classList.add("hidden");
    return;
  }
  el.textContent = msg;
  el.classList.remove("hidden");
}

async function syncAdminAuth(session) {
  currentSession = session;
  if (session && !isAdminSession(session)) {
    if (sb) await sb.auth.signOut();
    currentSession = null;
    $("adminLoginView").classList.remove("hidden");
    $("adminDashboardView").classList.add("hidden");
    showAuthError("هذا الحساب لا يملك صلاحية المشرف.");
    return;
  }

  if (isAdminSession(session)) {
    showAuthError("");
    $("adminEmail").textContent = session.user.email || "المشرف";
    $("adminLoginView").classList.add("hidden");
    $("adminDashboardView").classList.remove("hidden");
    await Promise.all([loadAdminProducts(), loadAdminOrders()]);
  } else {
    $("adminEmail").textContent = "";
    $("adminLoginView").classList.remove("hidden");
    $("adminDashboardView").classList.add("hidden");
    $("adminProducts").innerHTML = "";
    $("adminOrders").innerHTML = "";
  }
}

$("filters").querySelectorAll("button").forEach(b => {
  b.onclick = () => {
    activeCategory = b.dataset.category;
    $("filters").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
    renderProducts();
  };
});

$("searchInput").oninput = renderProducts;
$("clearSearch").onclick = () => {
  $("searchInput").value = "";
  renderProducts();
};

$("cartOpen").onclick = () => {
  renderCart();
  openModal("cartOverlay");
};

document.querySelectorAll("[data-close]").forEach(b => {
  b.onclick = () => closeModal(b.dataset.close);
});

$("checkoutOpen").onclick = () => {
  const rows = getCartRows();
  if (!rows.length) {
    toast("السلة فارغة");
    return;
  }
  closeModal("cartOverlay");
  $("checkoutSummary").textContent = `عدد القطع: ${rows.reduce((s, x) => s + x.qty, 0)} — المجموع: ${money(total())} — الدفع عند الاستلام`;
  openModal("checkoutOverlay");
};

$("checkoutForm").onsubmit = async e => {
  e.preventDefault();
  if (!hasSupabase) {
    toast("إعدادات Supabase غير مكتملة");
    return;
  }
  const rows = getCartRows();
  if (!rows.length) {
    toast("السلة فارغة");
    return;
  }

  const submitBtn = $("checkoutSubmit");
  const originalLabel = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = "جاري إرسال الطلب...";

  try {
    const f = Object.fromEntries(new FormData(e.target));
    const addressParts = [f.wilaya?.trim(), f.commune?.trim(), f.address?.trim()].filter(Boolean);
    let fullAddress = addressParts.join(" - ");
    if (f.note && f.note.trim()) {
      fullAddress += ` (ملاحظة: ${f.note.trim()})`;
    }

    const payload = {
      customer_name: f.customer.trim(),
      phone: f.phone.trim(),
      address: fullAddress,
      items: rows.map(x => ({
        product_id: x.p.id,
        quantity: x.qty
      }))
    };

    const checkoutHeaders = {
      "Content-Type": "application/json",
      "apikey": SUPABASE_ANON_KEY
    };
    if (
      SUPABASE_ANON_KEY &&
      !SUPABASE_ANON_KEY.startsWith("sb_publishable_") &&
      SUPABASE_ANON_KEY.split(".").length === 3
    ) {
      checkoutHeaders["Authorization"] = `Bearer ${SUPABASE_ANON_KEY}`;
    }

    const res = await fetch(EDGE_FUNCTION_URL, {
      method: "POST",
      headers: checkoutHeaders,
      body: JSON.stringify(payload)
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      throw new Error(data?.error || data?.message || "فشل إرسال الطلب");
    }

    const finalOrderId = data.order_id;
    const finalTotal = data.total ?? total();

    const lines = [
      "طلب جديد من متجر PyassaDZ",
      "رقم الطلب: " + finalOrderId,
      "الاسم: " + payload.customer_name,
      "الهاتف: " + payload.phone,
      "الولاية: " + (f.wilaya?.trim() || ""),
      "البلدية: " + (f.commune?.trim() || ""),
      "العنوان: " + (f.address?.trim() || ""),
      "المنتجات:",
      ...rows.map(x => `- ${x.p.name} × ${x.qty} = ${money(Number(x.p.price) * x.qty)}`),
      "المجموع: " + money(finalTotal),
      "طريقة الدفع: عند الاستلام",
      "ملاحظات: " + (f.note?.trim() || "لا يوجد")
    ];

    const waUrl = "https://wa.me/213552198767?text=" + encodeURIComponent(lines.join("\n"));
    cart = [];
    saveCart();
    renderCart();
    e.target.reset();
    closeModal("checkoutOverlay");
    loadProducts();

    const waLink = document.createElement("a");
    waLink.href = waUrl;
    waLink.target = "_blank";
    waLink.rel = "noopener";
    document.body.appendChild(waLink);
    waLink.click();
    waLink.remove();

    toast("تم تسجيل الطلب وفتح WhatsApp لتأكيده");
  } catch (err) {
    toast(err?.message || "تعذر إرسال الطلب، حاول مرة أخرى");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalLabel;
  }
};

$("adminOpen").onclick = async () => {
  if (!isAdminSession(currentSession)) {
    $("adminLoginView").classList.remove("hidden");
    $("adminDashboardView").classList.add("hidden");
  }
  openModal("adminOverlay");
  if (!sb) {
    showAuthError(supabaseInitError || "إعدادات Supabase غير مكتملة (SUPABASE_ANON_KEY).");
    return;
  }
  try {
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    await syncAdminAuth(data?.session || null);
  } catch {
    await syncAdminAuth(null);
  }
};

$("adminLoginForm").onsubmit = async e => {
  e.preventDefault();
  if (!sb) {
    showAuthError("إعدادات Supabase غير مكتملة.");
    return;
  }
  showAuthError("");
  const submitBtn = $("adminLoginSubmit");
  const originalLabel = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = "جاري التحقق...";

  try {
    const f = Object.fromEntries(new FormData(e.target));
    const { data, error } = await sb.auth.signInWithPassword({
      email: f.email.trim(),
      password: f.password
    });

    if (error) {
      showAuthError("بيانات الدخول غير صحيحة.");
      return;
    }

    if (!isAdminSession(data.session)) {
      await sb.auth.signOut();
      showAuthError("هذا الحساب لا يملك صلاحية المشرف.");
      return;
    }

    e.target.reset();
    await syncAdminAuth(data.session);
    toast("تم تسجيل دخول المشرف");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalLabel;
  }
};

$("adminLogout").onclick = async () => {
  if (!sb) return;
  await sb.auth.signOut();
  await syncAdminAuth(null);
  toast("تم تسجيل الخروج");
};

$("productForm").onsubmit = async e => {
  e.preventDefault();
  if (!sb || !isAdminSession(currentSession)) return;

  const submitBtn = $("productSubmit");
  submitBtn.disabled = true;

  try {
    const formEl = e.target;
    const f = Object.fromEntries(new FormData(formEl));
    const newProduct = {
      name: f.name.trim(),
      car_compatibility: f.car_compatibility.trim(),
      price: Number(f.price),
      category: f.category,
      stock: Number(f.stock || 0),
      image_url: f.image_url?.trim() || null,
      description: f.description?.trim() || null,
      active: Boolean(formEl.elements.active?.checked)
    };

    const { error } = await sb.from("products").insert([newProduct]);
    if (error) {
      toast("تعذر إضافة المنتج: " + error.message);
      return;
    }

    formEl.reset();
    if (formEl.elements.active) formEl.elements.active.checked = true;
    if (formEl.elements.stock) formEl.elements.stock.value = "1";
    toast("تمت إضافة المنتج");
    await Promise.all([loadAdminProducts(), loadProducts()]);
  } finally {
    submitBtn.disabled = false;
  }
};

$("refreshOrders").onclick = () => loadAdminOrders();

document.querySelectorAll("[data-tab]").forEach(b => {
  b.onclick = () => {
    document.querySelectorAll("[data-tab]").forEach(x => x.classList.toggle("active", x === b));
    $("productsTab").classList.toggle("hidden", b.dataset.tab !== "productsTab");
    $("ordersTab").classList.toggle("hidden", b.dataset.tab !== "ordersTab");
    if (b.dataset.tab === "ordersTab") {
      loadAdminOrders();
    }
  };
});

$("year").textContent = new Date().getFullYear();

if (sb) {
  try {
    sb.auth.onAuthStateChange((_event, session) => {
      syncAdminAuth(session).catch(() => {});
    });
  } catch {
    // Ignore auth subscription errors in restricted contexts
  }
}

loadProducts();
renderCart();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
