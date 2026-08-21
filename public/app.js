let products = [], cart = [];

const $ = id => document.getElementById(id);

const money = n =>
  "₹" + Number(n).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });

const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[c]));

// ===============================
// PRODUCT DETAILS POPUP
// ===============================

function createProductModal() {
  if ($("productModal")) return;

  document.body.insertAdjacentHTML("beforeend", `
    <div id="productModal" class="modal hidden">
      <div class="modal-card" style="
        max-width:900px;
        width:92%;
        max-height:90vh;
        overflow-y:auto;
        position:relative;
      ">

        <button
          class="close"
          onclick="closeProduct()"
          style="
            position:absolute;
            right:18px;
            top:15px;
            z-index:10;
          "
        >×</button>

        <div style="
          display:grid;
          grid-template-columns:minmax(0,1fr) minmax(0,1fr);
          gap:30px;
          align-items:center;
        ">

          <div style="
            width:100%;
            aspect-ratio:1/1;
            overflow:hidden;
            border-radius:18px;
            background:#111;
          ">
            <img
              id="detailImage"
              src=""
              alt=""
              style="
                width:100%;
                height:100%;
                object-fit:contain;
                display:block;
              "
            >
          </div>

          <div>
            <p class="eyebrow">NOIR / PRODUCT</p>

            <h2 id="detailName" style="
              margin:10px 0;
            "></h2>

            <p id="detailDescription" style="
              line-height:1.7;
              opacity:.75;
            "></p>

            <div class="price-row" style="
              margin:20px 0;
            ">
              <strong id="detailPrice"></strong>
              <del id="detailOriginalPrice"></del>
            </div>

            <p id="detailStock"></p>

            <button
              id="detailBuy"
              class="primary"
              style="width:100%;margin-top:15px;"
            >
              ADD TO BAG <span>→</span>
            </button>
          </div>

        </div>
      </div>
    </div>
  `);
}

function openProduct(id) {
  const p = products.find(x => x.id === id);

  if (!p) return;

  createProductModal();

  $("detailImage").src = p.image;
  $("detailImage").alt = p.name;

  $("detailName").textContent = p.name;
  $("detailDescription").textContent = p.description || "";

  $("detailPrice").textContent = money(p.price);

  $("detailOriginalPrice").textContent =
    p.original_price > p.price
      ? money(p.original_price)
      : "";

  $("detailStock").textContent =
    p.stock > 0
      ? "● IN STOCK"
      : "● OUT OF STOCK";

  const button = $("detailBuy");

  if (p.stock > 0) {
    button.disabled = false;
    button.innerHTML = `ADD TO BAG <span>→</span>`;

    button.onclick = () => {
      closeProduct();
      buyNow(p.id);
    };
  } else {
    button.disabled = true;
    button.textContent = "OUT OF STOCK";
  }

  $("productModal").classList.remove("hidden");
}

function closeProduct() {
  const modal = $("productModal");

  if (modal) {
    modal.classList.add("hidden");
  }
}

// ===============================
// LOAD PRODUCTS
// ===============================

async function loadProducts() {
  try {
    const r = await fetch("/api/products");

    if (!r.ok) {
      throw new Error("Unable to load products");
    }

    products = await r.json();

    $("products").innerHTML = products.map((p, i) => `
      <article
        class="product"
        onclick="openProduct(${p.id})"
        style="cursor:pointer;"
      >

        <img
          src="${esc(p.image)}"
          alt="${esc(p.name)}"
          loading="lazy"
        >

        <div class="product-body">

          <p class="eyebrow">
            FIND ${String(i + 1).padStart(2, "0")}
          </p>

          <h3>${esc(p.name)}</h3>

          <p>${esc(p.description)}</p>

          <div class="price-row">
            <strong>${money(p.price)}</strong>

            ${
              p.original_price > p.price
                ? `<del>${money(p.original_price)}</del>`
                : ""
            }
          </div>

          <small>
            ${
              p.stock > 0
                ? "● IN STOCK"
                : "OUT OF STOCK"
            }
          </small>

          <button
            class="primary"
            ${p.stock <= 0 ? "disabled" : ""}
            onclick="event.stopPropagation();buyNow(${p.id})"
          >
            ${
              p.stock > 0
                ? "ADD TO BAG"
                : "OUT OF STOCK"
            }

            <span>→</span>
          </button>

        </div>
      </article>
    `).join("");

    observeProducts();

  } catch (err) {
    console.error(err);

    $("products").innerHTML = `
      <p style="opacity:.7;">
        Unable to load products. Please refresh the page.
      </p>
    `;
  }
}

// ===============================
// SCROLL ANIMATION
// ===============================

function observeProducts() {
  const io = new IntersectionObserver(
    entries =>
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add("show");
          io.unobserve(e.target);
        }
      }),
    { threshold: .12 }
  );

  document
    .querySelectorAll(".product,.reveal")
    .forEach(x => io.observe(x));
}

// ===============================
// CART / BUY NOW
// ===============================

function buyNow(id) {
  cart = [
    {
      productId: id,
      quantity: 1
    }
  ];

  updateCart();
  openCheckout();
}

function updateCart() {
  const item = cart[0];

  const p = products.find(
    x => x.id === item?.productId
  );

  $("cartCount").textContent =
    item ? item.quantity : 0;

  if (!p) {
    $("cartItems").innerHTML =
      "<p>Your bag is empty.</p>";

    $("cartTotal").textContent = "";

    $("checkoutBtn").disabled = true;

    return;
  }

  $("cartItems").innerHTML = `
    <div class="cart-line">

      <img src="${esc(p.image)}">

      <div>
        <b>${esc(p.name)}</b>
        <br>
        ${money(p.price)}
      </div>

      <div class="qty">
        <button onclick="changeQty(-1)">−</button>
        ${item.quantity}
        <button onclick="changeQty(1)">+</button>
      </div>

    </div>
  `;

  $("cartTotal").textContent =
    "Total: " +
    money(p.price * item.quantity);

  $("checkoutBtn").disabled = false;
}

function changeQty(d) {
  if (!cart[0]) return;

  const p = products.find(
    x => x.id === cart[0].productId
  );

  if (!p) return;

  cart[0].quantity =
    Math.min(
      Math.max(
        cart[0].quantity + d,
        1
      ),
      p.stock
    );

  updateCart();
}

// ===============================
// CART MODAL
// ===============================

function openCart() {
  $("cartModal").classList.remove("hidden");
  updateCart();
}

function closeCart() {
  $("cartModal").classList.add("hidden");
}

// ===============================
// CHECKOUT
// ===============================

function closeCheckout() {
  $("checkoutModal").classList.add("hidden");
}

function openCheckout() {
  const p = products.find(
    x => x.id === cart[0]?.productId
  );

  if (!p) return;

  closeCart();

  $("checkoutSummary").innerHTML = `
    <b>${esc(p.name)}</b>
    × ${cart[0].quantity}
    <br>
    Total:
    <b>${money(p.price * cart[0].quantity)}</b>
  `;

  $("checkoutModal").classList.remove("hidden");
}

// ===============================
// PLACE COD ORDER
// ===============================

$("checkoutForm").addEventListener(
  "submit",
  async e => {

    e.preventDefault();

    const data =
      Object.fromEntries(
        new FormData(e.target)
      );

    data.productId =
      cart[0].productId;

    data.quantity =
      cart[0].quantity;

    const btn =
      e.target.querySelector(
        "button[type=submit]"
      );

    btn.disabled = true;

    btn.innerHTML =
      "PLACING ORDER...";

    try {

      const r = await fetch(
        "/api/orders",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json"
          },

          body: JSON.stringify(data)
        }
      );

      const x = await r.json();

      if (!r.ok) {
        throw Error(
          x.error || "Order failed"
        );
      }

      closeCheckout();

      $("successText").innerHTML = `
        Your order
        <b>${x.orderId}</b>
        is confirmed.
        <br>
        Pay
        ${money(x.total)}
        when it arrives.
      `;

      $("successModal")
        .classList
        .remove("hidden");

      cart = [];

      updateCart();

    } catch (err) {

      alert(err.message);

    } finally {

      btn.disabled = false;

      btn.innerHTML =
        "Place COD Order <span>→</span>";
    }
  }
);

// ===============================
// SCROLL PROGRESS
// ===============================

window.addEventListener(
  "scroll",
  () => {

    const h =
      document.documentElement
        .scrollHeight -
      innerHeight;

    if (h > 0) {
      $("progress").style.width =
        (scrollY / h * 100) + "%";
    }
  }
);

// ===============================
// START
// ===============================

createProductModal();
loadProducts();
