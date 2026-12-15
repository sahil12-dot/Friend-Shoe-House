import {
    db,
    collection,
    onSnapshot
} from "./firebase.js";

// BUSINESS WHATSAPP NUMBER
const WHATSAPP_NUMBER = "916280172514";

// PRODUCTS
let products = [];

// CART
let cart = JSON.parse(localStorage.getItem("friendShoesCart")) || [];

let selectedCategory = "All";

// HTML SAFETY
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// VALIDATE IMAGE URL
function safeImageURL(url) {
    try {
        const parsed = new URL(url);
        return ["https:", "http:"].includes(parsed.protocol)
            ? parsed.href
            : "";
    } catch {
        return "";
    }
}

// GET PRODUCT IMAGES
function getProductImages(product) {
    const images = Array.isArray(product.images)
        ? product.images
        : [];

    const allImages = images.length
        ? images
        : (product.image ? [product.image] : []);

    return [...new Set(allImages.map(safeImageURL).filter(Boolean))];
}

// GET AVAILABLE SIZES
function getProductSizes(product) {
    return Array.isArray(product.sizes)
        ? product.sizes.map(String)
        : [];
}

// SAVE CART
function saveCart() {
    localStorage.setItem("friendShoesCart", JSON.stringify(cart));
}

// LOAD PRODUCTS
function loadProducts() {
    const list = document.getElementById("product-list");

    if (!list) return;

    list.innerHTML = "<p>Loading products...</p>";

    onSnapshot(
        collection(db, "products"),
        snapshot => {
            products = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            displayProducts(selectedCategory);
        },
        error => {
            console.error("Product loading error:", error);
            list.innerHTML = "<p>Unable to load products. Please try again.</p>";
        }
    );
}

// DISPLAY PRODUCTS
function displayProducts(category = "All") {
    selectedCategory = category;

    const list = document.getElementById("product-list");

    if (!list) return;

    const filtered = category === "All"
        ? products
        : products.filter(p => p.category === category);

    if (filtered.length === 0) {
        list.innerHTML = "<p>No products available in this collection.</p>";
        return;
    }

    list.innerHTML = filtered.map(p => {
        const id = escapeHTML(p.id);
        const name = escapeHTML(p.name);
        const categoryName = escapeHTML(p.category);
        const price = Number(p.price) || 0;

        const images = getProductImages(p);
        const imageURL = images[0] || "https://placehold.co/600x400?text=Shoe";

        const sizes = getProductSizes(p);

        return `
            <div class="product-card" data-open-product="${id}">

                <img
                    src="${escapeHTML(imageURL)}"
                    alt="${name}"
                    loading="lazy"
                    onerror="this.src='https://placehold.co/600x400?text=Shoe'"
                >

                <div class="product-info">

                    <span class="category">${categoryName}</span>

                    <h3>${name}</h3>

                    <div class="price">
                        ₹${price.toLocaleString("en-IN")}
                    </div>

                    <select
                        id="size-${id}"
                        class="size-select"
                        aria-label="Select shoe size"
                        ${sizes.length ? "" : "disabled"}
                    >
                        <option value="">
                            ${sizes.length ? "Select Size" : "Sizes unavailable"}
                        </option>

                        ${sizes.map(size =>
                            `<option value="${escapeHTML(size)}">UK ${escapeHTML(size)}</option>`
                        ).join("")}
                    </select>

                    <button
                        type="button"
                        class="add-btn"
                        data-product-id="${id}"
                        ${sizes.length ? "" : "disabled"}
                    >
                        ADD TO CART +
                    </button>

                    <button
                        type="button"
                        class="view-details-btn"
                        data-view-product="${id}"
                    >
                        VIEW DETAILS
                    </button>

                </div>
            </div>
        `;
    }).join("");

    // OPEN PRODUCT DETAILS
    list.querySelectorAll("[data-open-product]").forEach(card => {
        card.addEventListener("click", event => {
            if (event.target.closest("button, select")) return;

            openProductDetails(card.dataset.openProduct);
        });
    });

    // VIEW DETAILS BUTTON
    list.querySelectorAll("[data-view-product]").forEach(button => {
        button.addEventListener("click", () => {
            openProductDetails(button.dataset.viewProduct);
        });
    });

    // ADD TO CART
    list.querySelectorAll(".add-btn").forEach(button => {
        button.addEventListener("click", () => {
            addToCart(button.dataset.productId);
        });
    });
}

// PRODUCT DETAIL MODAL
function createProductModal() {
    if (document.getElementById("product-detail-modal")) return;

    const modal = document.createElement("div");

    modal.id = "product-detail-modal";
    modal.className = "product-detail-modal";

    modal.innerHTML = `
        <div class="product-detail-content">

            <button type="button" class="detail-close" aria-label="Close">
                &times;
            </button>

            <div id="detail-gallery"></div>

            <div class="detail-information">
                <span id="detail-category"></span>

                <h2 id="detail-name"></h2>

                <h3 id="detail-price"></h3>

                <h4>Product Description</h4>

                <p id="detail-description"></p>

                <h4>Available Sizes</h4>

                <div id="detail-sizes"></div>

                <button type="button" id="detail-add-cart" class="add-btn">
                    ADD TO CART +
                </button>
            </div>

        </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector(".detail-close").addEventListener("click", closeProductDetails);

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closeProductDetails();
        }
    });
}

// OPEN PRODUCT DETAILS
function openProductDetails(id) {
    const product = products.find(p => p.id === id);

    if (!product) return;

    createProductModal();

    const modal = document.getElementById("product-detail-modal");
    const gallery = document.getElementById("detail-gallery");

    const images = getProductImages(product);
    const sizes = getProductSizes(product);

    const mainImage = images[0] || "https://placehold.co/600x400?text=Shoe";

    gallery.innerHTML = `
        <div class="detail-main-image">
            <img
                id="detail-main-photo"
                src="${escapeHTML(mainImage)}"
                alt="${escapeHTML(product.name)}"
            >
        </div>

        <div class="detail-thumbnails">
            ${images.map((image, index) => `
                <img
                    src="${escapeHTML(image)}"
                    alt="Product photo ${index + 1}"
                    data-gallery-image="${index}"
                    class="${index === 0 ? "active" : ""}"
                >
            `).join("")}
        </div>
    `;

    document.getElementById("detail-category").textContent =
        product.category || "";

    document.getElementById("detail-name").textContent =
        product.name || "";

    document.getElementById("detail-price").textContent =
        "₹" + (Number(product.price) || 0).toLocaleString("en-IN");

    document.getElementById("detail-description").textContent =
        product.description || "No description available.";

    const sizesContainer = document.getElementById("detail-sizes");

    sizesContainer.innerHTML = sizes.length
        ? sizes.map(size => `
            <button
                type="button"
                class="detail-size"
                data-detail-size="${escapeHTML(size)}"
            >
                UK ${escapeHTML(size)}
            </button>
        `).join("")
        : "<p>Sizes not available.</p>";

    let selectedSize = "";

    sizesContainer.querySelectorAll(".detail-size").forEach(button => {
        button.addEventListener("click", () => {
            sizesContainer.querySelectorAll(".detail-size").forEach(btn => {
                btn.classList.remove("active");
            });

            button.classList.add("active");
            selectedSize = button.dataset.detailSize;
        });
    });

    // THUMBNAIL IMAGE SWITCH
    gallery.querySelectorAll("[data-gallery-image]").forEach(thumb => {
        thumb.addEventListener("click", () => {
            const index = Number(thumb.dataset.galleryImage);

            document.getElementById("detail-main-photo").src = images[index];

            gallery.querySelectorAll(".detail-thumbnails img").forEach(img => {
                img.classList.remove("active");
            });

            thumb.classList.add("active");
        });
    });

    // IMAGE ZOOM
    document.getElementById("detail-main-photo").addEventListener("click", () => {
        openImageZoom(document.getElementById("detail-main-photo").src);
    });

    // ADD TO CART FROM DETAILS
    document.getElementById("detail-add-cart").onclick = () => {
        if (!selectedSize) {
            alert("Please select shoe size first!");
            return;
        }

        addToCart(id, selectedSize);
        closeProductDetails();
    };

    modal.classList.add("show");
    document.body.style.overflow = "hidden";
}

// CLOSE PRODUCT DETAILS
function closeProductDetails() {
    const modal = document.getElementById("product-detail-modal");

    if (modal) {
        modal.classList.remove("show");
    }

    document.body.style.overflow = "";
}

// IMAGE ZOOM
function openImageZoom(imageURL) {
    let zoom = document.getElementById("image-zoom-modal");

    if (!zoom) {
        zoom = document.createElement("div");

        zoom.id = "image-zoom-modal";
        zoom.className = "image-zoom-modal";

        zoom.innerHTML = `
            <button type="button" class="zoom-close">&times;</button>
            <img id="zoom-image" alt="Full size product image">
        `;

        document.body.appendChild(zoom);

        zoom.querySelector(".zoom-close").addEventListener("click", () => {
            zoom.classList.remove("show");
        });

        zoom.addEventListener("click", event => {
            if (event.target === zoom) {
                zoom.classList.remove("show");
            }
        });
    }

    document.getElementById("zoom-image").src = imageURL;

    zoom.classList.add("show");
}

// FILTER PRODUCTS
function filterProducts(category, button) {
    document.querySelectorAll(".filter").forEach(btn => {
        btn.classList.remove("active");
    });

    if (button) {
        button.classList.add("active");
    }

    displayProducts(category);
}

// ADD TO CART
function addToCart(id, selectedSize = "") {
    const product = products.find(p => p.id === id);

    if (!product) return;

    let size = selectedSize;

    if (!size) {
        const sizeElement = document.getElementById(`size-${id}`);

        if (!sizeElement) return;

        size = sizeElement.value;
    }

    const availableSizes = getProductSizes(product);

    if (!size || !availableSizes.includes(String(size))) {
        alert("Please select an available shoe size!");
        return;
    }

    const existing = cart.find(
        item => item.id === id && item.size === String(size)
    );

    if (existing) {
        existing.quantity++;
    } else {
        const images = getProductImages(product);

        cart.push({
            id: product.id,
            name: product.name,
            category: product.category,
            price: Number(product.price),
            image: images[0] || "",
            size: String(size),
            quantity: 1
        });
    }

    saveCart();
    updateCart();

    alert("Product added to cart!");
}

// UPDATE CART
function updateCart() {
    const items = document.getElementById("cart-items");
    const countElement = document.getElementById("cart-count");
    const totalElement = document.getElementById("cart-total");

    if (!items || !countElement || !totalElement) return;

    const count = cart.reduce(
        (sum, item) => sum + Number(item.quantity), 0
    );

    const total = cart.reduce(
        (sum, item) => sum + Number(item.price) * Number(item.quantity), 0
    );

    countElement.innerText = count;

    totalElement.innerText = total.toLocaleString("en-IN");

    if (cart.length === 0) {
        items.innerHTML = "<p>Your cart is empty.</p>";
        return;
    }

    items.innerHTML = cart.map((item, index) => `
        <div class="cart-item">

            <div>
                <h4>${escapeHTML(item.name)}</h4>

                <small>UK Size: ${escapeHTML(item.size)}</small>

                <p>₹${Number(item.price)} × ${Number(item.quantity)}</p>

                <div class="quantity">

                    <button type="button" data-action="decrease" data-index="${index}">−</button>

                    <span>${item.quantity}</span>

                    <button type="button" data-action="increase" data-index="${index}">+</button>

                </div>
            </div>

            <button
                type="button"
                class="remove-btn"
                data-action="remove"
                data-index="${index}"
            >
                Remove
            </button>

        </div>
    `).join("");

    items.querySelectorAll("[data-action]").forEach(button => {
        button.addEventListener("click", () => {
            const index = Number(button.dataset.index);
            const item = cart[index];

            if (!item) return;

            const action = button.dataset.action;

            if (action === "increase") {
                changeQuantity(item.id, item.size, 1);
            } else if (action === "decrease") {
                changeQuantity(item.id, item.size, -1);
            } else if (action === "remove") {
                removeItem(item.id, item.size);
            }
        });
    });
}

// CHANGE QUANTITY
function changeQuantity(id, size, change) {
    const item = cart.find(
        p => p.id === id && p.size === size
    );

    if (!item) return;

    item.quantity += change;

    if (item.quantity <= 0) {
        cart = cart.filter(
            p => !(p.id === id && p.size === size)
        );
    }

    saveCart();
    updateCart();
}

// REMOVE ITEM
function removeItem(id, size) {
    cart = cart.filter(
        p => !(p.id === id && p.size === size)
    );

    saveCart();
    updateCart();
}

// CART OPEN/CLOSE
function toggleCart() {
    document.getElementById("cart-panel").classList.toggle("open");
    document.getElementById("overlay").classList.toggle("open");
}

// CHECKOUT
function openCheckout() {
    if (cart.length === 0) {
        alert("Your cart is empty!");
        return;
    }

    document.getElementById("cart-panel").classList.remove("open");
    document.getElementById("overlay").classList.remove("open");
    document.getElementById("checkout-modal").classList.add("show");
}

function closeCheckout() {
    document.getElementById("checkout-modal").classList.remove("show");
}

// WHATSAPP ORDER
const checkoutForm = document.getElementById("checkout-form");

if (checkoutForm) {
    checkoutForm.addEventListener("submit", function(e) {
        e.preventDefault();

        if (cart.length === 0) {
            alert("Your cart is empty!");
            return;
        }

        if (!/^91[6-9]\d{9}$/.test(WHATSAPP_NUMBER)) {
            alert("Please set your correct WhatsApp business number.");
            return;
        }

        const name = document.getElementById("customer-name").value.trim();
        const phone = document.getElementById("customer-phone").value.trim();
        const address = document.getElementById("customer-address").value.trim();
        const payment = document.getElementById("payment-method").value;

        if (!name || !phone || !address || !payment) {
            alert("Please complete all details.");
            return;
        }

        const total = cart.reduce(
            (sum, item) => sum + item.price * item.quantity, 0
        );

        let message = `*NEW ORDER - FRIEND SHOES HOUSE*\n\n`;

        message += `*Customer Details*\n`;
        message += `Name: ${name}\n`;
        message += `Phone: ${phone}\n`;
        message += `Address: ${address}\n\n`;
        message += `*ORDER ITEMS*\n`;

        cart.forEach((item, index) => {
            message += `\n${index + 1}. ${item.name}\n`;
            message += `Size: UK ${item.size}\n`;
            message += `Price: Rs. ${item.price}\n`;
            message += `Quantity: ${item.quantity}\n`;
            message += `Subtotal: Rs. ${item.price * item.quantity}\n`;
        });

        message += `\n*TOTAL: Rs. ${total}*\n`;
        message += `Payment: ${payment}\n`;
        message += `\nPlease confirm my order.`;

        const whatsappURL =
            `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

        window.open(whatsappURL, "_blank");

        document.getElementById("checkout-modal").classList.remove("show");
    });
}

// CONTACT WHATSAPP
function contactWhatsApp() {
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
        "Hello Friend Shoes House! I want to know more about your shoes."
    )}`;

    window.open(url, "_blank");
}

// MAKE FUNCTIONS AVAILABLE TO HTML
window.filterProducts = filterProducts;
window.toggleCart = toggleCart;
window.openCheckout = openCheckout;
window.closeCheckout = closeCheckout;
window.changeQuantity = changeQuantity;
window.removeItem = removeItem;
window.contactWhatsApp = contactWhatsApp;
window.openProductDetails = openProductDetails;
window.closeProductDetails = closeProductDetails;

// INITIAL LOAD
updateCart();
loadProducts();
