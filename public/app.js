let products=[],cart=[];
const $=id=>document.getElementById(id);
const money=n=>"₹"+Number(n).toLocaleString("en-IN",{maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));

async function loadProducts(){
 const r=await fetch("/api/products");products=await r.json();
 $("products").innerHTML=products.map((p,i)=>`
 <article class="product">
  <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">
  <div class="product-body"><p class="eyebrow">FIND ${String(i+1).padStart(2,"0")}</p>
   <h3>${esc(p.name)}</h3><p>${esc(p.description)}</p>
   <div class="price-row"><strong>${money(p.price)}</strong>${p.original_price>p.price?`<del>${money(p.original_price)}</del>`:""}</div>
   <small>${p.stock>0?"● IN STOCK":"OUT OF STOCK"}</small>
   <button class="primary" ${p.stock<=0?"disabled":""} onclick="buyNow(${p.id})">${p.stock>0?"ADD TO BAG":"OUT OF STOCK"} <span>→</span></button>
  </div>
 </article>`).join("");
 observeProducts();
}
function observeProducts(){
 const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add("show");io.unobserve(e.target)}}),{threshold:.12});
 document.querySelectorAll(".product,.reveal").forEach(x=>io.observe(x));
}
function buyNow(id){cart=[{productId:id,quantity:1}];updateCart();openCheckout()}
function updateCart(){
 const item=cart[0],p=products.find(x=>x.id===item?.productId);$("cartCount").textContent=item?item.quantity:0;
 if(!p){$("cartItems").innerHTML="<p>Your bag is empty.</p>";$("cartTotal").textContent="";$("checkoutBtn").disabled=true;return}
 $("cartItems").innerHTML=`<div class="cart-line"><img src="${esc(p.image)}"><div><b>${esc(p.name)}</b><br>${money(p.price)}</div><div class="qty"><button onclick="changeQty(-1)">−</button>${item.quantity}<button onclick="changeQty(1)">+</button></div></div>`;
 $("cartTotal").textContent="Total: "+money(p.price*item.quantity);$("checkoutBtn").disabled=false;
}
function changeQty(d){const p=products.find(x=>x.id===cart[0].productId);cart[0].quantity=Math.min(Math.max(cart[0].quantity+d,1),p.stock);updateCart()}
function openCart(){$("cartModal").classList.remove("hidden");updateCart()}
function closeCart(){$("cartModal").classList.add("hidden")}
function closeCheckout(){$("checkoutModal").classList.add("hidden")}
function openCheckout(){const p=products.find(x=>x.id===cart[0]?.productId);if(!p)return;closeCart();$("checkoutSummary").innerHTML=`<b>${esc(p.name)}</b> × ${cart[0].quantity}<br>Total: <b>${money(p.price*cart[0].quantity)}</b>`;$("checkoutModal").classList.remove("hidden")}
$("checkoutForm").addEventListener("submit",async e=>{
 e.preventDefault();const data=Object.fromEntries(new FormData(e.target));data.productId=cart[0].productId;data.quantity=cart[0].quantity;
 const btn=e.target.querySelector("button[type=submit]");btn.disabled=true;btn.innerHTML="PLACING ORDER...";
 try{const r=await fetch("/api/orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)}),x=await r.json();if(!r.ok)throw Error(x.error||"Order failed");closeCheckout();$("successText").innerHTML=`Your order <b>${x.orderId}</b> is confirmed.<br>Pay ${money(x.total)} when it arrives.`;$("successModal").classList.remove("hidden");cart=[]}catch(err){alert(err.message)}finally{btn.disabled=false;btn.innerHTML="Place COD Order <span>→</span>"}});
window.addEventListener("scroll",()=>{const h=document.documentElement.scrollHeight-innerHeight;$("progress").style.width=(scrollY/h*100)+"%"});
loadProducts();
