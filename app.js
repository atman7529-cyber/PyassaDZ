const starterProducts = [
 {id:1,name:"فلتر زيت",car:"Renault Clio 4 / Symbol",price:1800,category:"فلاتر",ref:"PD-F001",icon:"🛢️"},
 {id:2,name:"Plaquettes de frein",car:"Peugeot 208 / 301",price:4200,category:"فرامل",ref:"PD-B002",icon:"🛑"},
 {id:3,name:"فلتر هواء",car:"Dacia Logan / Sandero",price:2200,category:"فلاتر",ref:"PD-F003",icon:"🌬️"},
 {id:4,name:"Bougie d'allumage",car:"Renault / Peugeot",price:1300,category:"كهرباء",ref:"PD-E004",icon:"⚡"},
 {id:5,name:"Courroie accessoires",car:"Renault Clio / Kangoo",price:3500,category:"محرك",ref:"PD-M005",icon:"🔩"},
 {id:6,name:"Amortisseur avant",car:"Hyundai i10 / i20",price:8900,category:"تعليق",ref:"PD-S006",icon:"🛠️"},
 {id:7,name:"Filtre à carburant",car:"Volkswagen / Seat",price:2700,category:"فلاتر",ref:"PD-F007",icon:"⛽"},
 {id:8,name:"Disque de frein",car:"Peugeot 206 / 207",price:6500,category:"فرامل",ref:"PD-B008",icon:"⚙️"}
];
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
let products = read("pyassadz_products", starterProducts);
let cart = read("pyassadz_cart", []);
let orders = read("pyassadz_orders", []);
let activeCategory = "الكل";
const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat("fr-DZ").format(n) + " دج";
const save = () => { localStorage.setItem("pyassadz_products",JSON.stringify(products)); localStorage.setItem("pyassadz_cart",JSON.stringify(cart)); localStorage.setItem("pyassadz_orders",JSON.stringify(orders)); };
function toast(msg){$("toast").textContent=msg;$("toast").classList.remove("hidden");setTimeout(()=>$("toast").classList.add("hidden"),2600)}
function renderProducts(){
 const q=$("searchInput").value.trim().toLowerCase();
 const list=products.filter(p=>(activeCategory==="الكل"||p.category===activeCategory)&&[p.name,p.car,p.ref,p.category].join(" ").toLowerCase().includes(q));
 $("productCount").textContent=`${list.length} منتج`;
 $("emptyState").classList.toggle("hidden",list.length!==0);
 $("productGrid").innerHTML=list.map(p=>`<article class="product-card"><div class="product-visual"><small>${p.category}</small><span>${p.icon||"⚙️"}</span></div><div class="product-info"><h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.car)} · ${escapeHtml(p.ref||"")}</p><div class="product-bottom"><strong class="price">${money(Number(p.price))}</strong><button class="add-btn" data-add="${p.id}">أضف للسلة +</button></div></div></article>`).join("");
 document.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>addToCart(Number(b.dataset.add)));
}
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function addToCart(id){const item=cart.find(x=>x.id===id);if(item)item.qty++;else cart.push({id,qty:1});save();renderCart();toast("تمت إضافة القطعة إلى السلة")}
function renderCart(){
 $("cartCount").textContent=cart.reduce((s,x)=>s+x.qty,0);
 const rows=cart.map(x=>({...x,p:products.find(p=>p.id===x.id)})).filter(x=>x.p);
 $("cartItems").innerHTML=rows.length?rows.map(x=>`<div class="cart-row"><div><strong>${escapeHtml(x.p.name)}</strong><small>${money(x.p.price)} × ${x.qty}</small></div><div class="qty"><button data-dec="${x.id}">−</button><b>${x.qty}</b><button data-inc="${x.id}">+</button></div></div>`).join(""):'<p class="muted">السلة فارغة حالياً.</p>';
 document.querySelectorAll("[data-inc]").forEach(b=>b.onclick=()=>changeQty(+b.dataset.inc,1));
 document.querySelectorAll("[data-dec]").forEach(b=>b.onclick=()=>changeQty(+b.dataset.dec,-1));
 $("cartTotal").textContent=money(total());
}
function changeQty(id,delta){const x=cart.find(i=>i.id===id);if(x){x.qty+=delta;if(x.qty<=0)cart=cart.filter(i=>i.id!==id)}save();renderCart()}
function total(){return cart.reduce((s,x)=>{const p=products.find(p=>p.id===x.id);return s+(p?Number(p.price)*x.qty:0)},0)}
function open(id){$(id).classList.remove("hidden")}function close(id){$(id).classList.add("hidden")}
$("filters").querySelectorAll("button").forEach(b=>b.onclick=()=>{activeCategory=b.dataset.category;$("filters").querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));renderProducts()});
$("searchInput").oninput=renderProducts;$("clearSearch").onclick=()=>{$("searchInput").value="";renderProducts()};
$("cartOpen").onclick=()=>{renderCart();open("cartOverlay")};
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>close(b.dataset.close));
$("checkoutOpen").onclick=()=>{if(!cart.length){toast("السلة فارغة");return}close("cartOverlay");$("checkoutSummary").textContent=`عدد القطع: ${cart.reduce((s,x)=>s+x.qty,0)} — المجموع: ${money(total())} — الدفع عند الاستلام`;open("checkoutOverlay")};
$("checkoutForm").onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const order={id:"PD"+Date.now().toString().slice(-7),date:new Date().toLocaleString("ar-DZ"),...f,items:cart.map(x=>({name:products.find(p=>p.id===x.id)?.name,qty:x.qty,price:products.find(p=>p.id===x.id)?.price})),total:total(),status:"جديد"};orders.unshift(order);save();
 const lines = [
   "طلب جديد من متجر PyassaDZ",
   "رقم الطلب: " + order.id,
   "الاسم: " + order.customer,
   "الهاتف: " + order.phone,
   "الولاية: " + order.wilaya,
   "البلدية: " + order.commune,
   "العنوان: " + order.address,
   "المنتجات:",
   ...order.items.map(i => `- ${i.name} × ${i.qty} = ${money(i.price * i.qty)}`),
   "المجموع: " + money(order.total),
   "طريقة الدفع: عند الاستلام",
   "ملاحظات: " + (order.note || "لا يوجد")
 ];
 const waUrl = "https://wa.me/213552198767?text=" + encodeURIComponent(lines.join("\\n"));
 cart=[];save();renderCart();e.target.reset();close("checkoutOverlay");
 const waLink=document.createElement("a");waLink.href=waUrl;waLink.target="_blank";waLink.rel="noopener";document.body.appendChild(waLink);waLink.click();waLink.remove();
 toast("تم حفظ الطلب محلياً وفتح WhatsApp لإرساله");};
$("adminOpen").onclick=()=>{renderAdmin();open("adminOverlay")};
$("productForm").onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));products.unshift({id:Date.now(),name:f.name,car:f.car,price:Number(f.price),category:f.category,ref:f.ref||"بدون مرجع",icon:"⚙️"});save();e.target.reset();renderProducts();renderAdmin();toast("تمت إضافة المنتج")};
function renderAdmin(){
 $("adminProducts").innerHTML=products.map(p=>`<div class="admin-item"><span><b>${escapeHtml(p.name)}</b><br><small>${money(p.price)} · ${escapeHtml(p.car)}</small></span><button data-del="${p.id}">حذف</button></div>`).join("");
 document.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{products=products.filter(p=>p.id!==+b.dataset.del);cart=cart.filter(x=>x.id!==+b.dataset.del);save();renderProducts();renderCart();renderAdmin()});
 $("adminOrders").innerHTML=orders.length?orders.map(o=>`<div class="admin-item"><span><b>${escapeHtml(o.id)} — ${escapeHtml(o.customer)}</b><br><small>${escapeHtml(o.phone)} · ${escapeHtml(o.wilaya)} / ${escapeHtml(o.commune)} · ${money(o.total)} · ${escapeHtml(o.status)}</small></span></div>`).join(""):'<p class="muted">لا توجد طلبات محفوظة على هذا الجهاز.</p>';
}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===b));$("productsTab").classList.toggle("hidden",b.dataset.tab!=="productsTab");$("ordersTab").classList.toggle("hidden",b.dataset.tab!=="ordersTab")});
$("year").textContent=new Date().getFullYear();
renderProducts();renderCart();
if("serviceWorker" in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});
