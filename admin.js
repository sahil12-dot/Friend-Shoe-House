import {
    auth,
    db,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    collection,
    addDoc,
    doc,
    getDoc,
    updateDoc,
    deleteDoc,
    onSnapshot,
    serverTimestamp
} from "./firebase.js";

// Cloudinary settings
const CLOUD_NAME = "muorhog2";
const UPLOAD_PRESET = "Friend Shoe";

// HTML elements
const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginError = document.getElementById("login-error");
const logoutBtn = document.getElementById("logout-btn");

const productForm = document.getElementById("product-form");
const productIdInput = document.getElementById("product-id");
const productNameInput = document.getElementById("product-name");
const productCategoryInput = document.getElementById("product-category");
const productPriceInput = document.getElementById("product-price");
const productImagesInput = document.getElementById("product-images");
const imagePreview = document.getElementById("image-preview");
const saveBtn = document.getElementById("save-btn");
const cancelEditBtn = document.getElementById("cancel-edit");
const productMessage = document.getElementById("product-message");
const productList = document.getElementById("admin-product-list");
const totalProducts = document.getElementById("total-products");
const formHeading = document.getElementById("form-heading");

// Stop early if HTML and JS do not match
const requiredElements = {
    loginSection,
    dashboardSection,
    loginForm,
    emailInput,
    passwordInput,
    loginError,
    logoutBtn,
    productForm,
    productIdInput,
    productNameInput,
    productCategoryInput,
    productPriceInput,
    productImagesInput,
    imagePreview,
    saveBtn,
    cancelEditBtn,
    productMessage,
    productList,
    totalProducts,
    formHeading
};

const missingElements = Object.entries(requiredElements)
    .filter(([, element]) => !element)
    .map(([name]) => name);

if (missingElements.length) {
    document.body.innerHTML =
        "<h2 style='padding:20px;color:#b00020'>Admin page setup error. Missing HTML elements: " +
        missingElements.join(", ") +
        ". Please check that admin.html and admin.js are the matching versions.</h2>";
    throw new Error("Missing HTML elements: " + missingElements.join(", "));
}

let currentProducts = [];
let existingImages = [];
let unsubscribeProducts = null;

// Show a message
function showProductMessage(message, type = "") {
    productMessage.textContent = message;
    productMessage.className = "message " + type;
}

// Show image previews
function renderImagePreview() {
    imagePreview.replaceChildren();

    const urls = [
        ...existingImages,
        ...Array.from(productImagesInput.files || []).map(file =>
            URL.createObjectURL(file)
        )
    ];

    urls.forEach(url => {
        const img = document.createElement("img");
        img.src = url;
        img.alt = "Product photo preview";
        imagePreview.appendChild(img);
    });
}

productImagesInput.addEventListener("change", () => {
    const selectedFiles = Array.from(productImagesInput.files || []);

    if (selectedFiles.length + existingImages.length > 5) {
        showProductMessage("Maximum 5 photos allowed per product.", "error");
        productImagesInput.value = "";
    }

    renderImagePreview();
});

// Upload one image to Cloudinary
async function uploadImage(file) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", UPLOAD_PRESET);
    formData.append("folder", "friend-shoes-products");

    const response = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
            method: "POST",
            body: formData
        }
    );

    const result = await response.json();

    if (!response.ok || !result.secure_url) {
        throw new Error(
            (result.error && result.error.message) || "Image upload failed."
        );
    }

    return result.secure_url;
}

// Reset the product form
function resetProductForm() {
    productForm.reset();
    productIdInput.value = "";
    existingImages = [];
    productImagesInput.value = "";
    imagePreview.replaceChildren();

    formHeading.textContent = "Add New Product";
    saveBtn.textContent = "Save Product";
    cancelEditBtn.classList.add("hidden");
    showProductMessage("");
}

// Display products
function renderProducts() {
    productList.replaceChildren();
    totalProducts.textContent = currentProducts.length;

    if (currentProducts.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 5;
        cell.textContent = "No products added yet.";
        row.appendChild(cell);
        productList.appendChild(row);
        return;
    }

    currentProducts.forEach(product => {
        const row = document.createElement("tr");

        const photoCell = document.createElement("td");
        const photo = document.createElement("img");
        const images = Array.isArray(product.images) ?
            product.images :
            (product.image ? [product.image] : []);

        photo.src = images[0] || "";
        photo.alt = product.name || "Product";
        photo.className = "product-thumb";
        photoCell.appendChild(photo);

        const nameCell = document.createElement("td");
        nameCell.textContent = product.name || "";

        const categoryCell = document.createElement("td");
        categoryCell.textContent = product.category || "";

        const priceCell = document.createElement("td");
        priceCell.textContent = "₹" + (product.price || "");

        const actionsCell = document.createElement("td");
        const actions = document.createElement("div");
        actions.className = "action-buttons";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn secondary";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", () => editProduct(product));

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "btn danger";
        deleteBtn.textContent = "Delete";
        deleteBtn.addEventListener("click", () => removeProduct(product.id));

        actions.append(editBtn, deleteBtn);
        actionsCell.appendChild(actions);

        row.append(photoCell, nameCell, categoryCell, priceCell, actionsCell);
        productList.appendChild(row);
    });
}

// Edit a product
function editProduct(product) {
    productIdInput.value = product.id;
    productNameInput.value = product.name || "";
    productCategoryInput.value = product.category || "";
    productPriceInput.value = product.price || "";

    existingImages = Array.isArray(product.images) ?
        [...product.images] :
        (product.image ? [product.image] : []);

    productImagesInput.value = "";
    renderImagePreview();

    formHeading.textContent = "Edit Product";
    saveBtn.textContent = "Update Product";
    cancelEditBtn.classList.remove("hidden");
    showProductMessage("You can select extra photos or keep the existing ones.", "");

    productForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

// Delete a product
async function removeProduct(productId) {
    const confirmed = confirm("Are you sure you want to delete this product?");
    if (!confirmed) return;

    try {
        await deleteDoc(doc(db, "products", productId));
        showProductMessage("Product deleted successfully.", "success");
    } catch (error) {
        console.error(error);
        showProductMessage("Delete failed: " + error.message, "error");
    }
}

// Save or update product
productForm.addEventListener("submit", async event => {
    event.preventDefault();

    const isEditing = Boolean(productIdInput.value);
    const selectedFiles = Array.from(productImagesInput.files || []);

    if (selectedFiles.length + existingImages.length > 5) {
        showProductMessage("Maximum 5 photos allowed per product.", "error");
        return;
    }

    if (!isEditing && selectedFiles.length === 0) {
        showProductMessage("Please select at least one product photo.", "error");
        return;
    }

    if (isEditing && existingImages.length + selectedFiles.length === 0) {
        showProductMessage("Please keep or select at least one photo.", "error");
        return;
    }

    const name = productNameInput.value.trim();
    const category = productCategoryInput.value;
    const price = Number(productPriceInput.value);

    if (!name || !category || !Number.isFinite(price) || price <= 0) {
        showProductMessage("Please enter valid product details.", "error");
        return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = "Please wait...";
    showProductMessage("Saving product and uploading photos...");

    try {
        const uploadedImages = [];

        for (const file of selectedFiles) {
            const imageUrl = await uploadImage(file);
            uploadedImages.push(imageUrl);
        }

        const allImages = [...existingImages, ...uploadedImages];

        const productData = {
            name,
            category,
            price,
            images: allImages,
            image: allImages[0],
            updatedAt: serverTimestamp()
        };

        if (isEditing) {
            await updateDoc(doc(db, "products", productIdInput.value), productData);
        } else {
            productData.createdAt = serverTimestamp();
            await addDoc(collection(db, "products"), productData);
        }

        resetProductForm();
        showProductMessage(
            isEditing ? "Product updated successfully!" : "Product added successfully!",
            "success"
        );
    } catch (error) {
        console.error(error);
        showProductMessage("Error: " + error.message, "error");
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = productIdInput.value ? "Update Product" : "Save Product";
    }
});

// Cancel editing
cancelEditBtn.addEventListener("click", resetProductForm);

// Admin login
loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    loginError.textContent = "Logging in...";

    try {
        await signInWithEmailAndPassword(
            auth,
            emailInput.value.trim(),
            passwordInput.value
        );
        loginError.textContent = "";
    } catch (error) {
        console.error(error);
        loginError.textContent = "Login failed: " + error.message;
    }
});

// Logout
logoutBtn.addEventListener("click", async() => {
    try {
        await signOut(auth);
    } catch (error) {
        console.error(error);
        alert("Logout failed: " + error.message);
    }
});

// Check whether the logged-in user is an admin
onAuthStateChanged(auth, async user => {
    if (unsubscribeProducts) {
        unsubscribeProducts();
        unsubscribeProducts = null;
    }

    loginSection.classList.remove("hidden");
    dashboardSection.classList.add("hidden");
    logoutBtn.classList.add("hidden");

    if (!user) return;

    try {
        const adminDocument = await getDoc(doc(db, "admins", user.uid));

        if (!adminDocument.exists()) {
            loginError.textContent = "This account is not registered as an admin.";
            await signOut(auth);
            return;
        }

        loginError.textContent = "";
        loginSection.classList.add("hidden");
        dashboardSection.classList.remove("hidden");
        logoutBtn.classList.remove("hidden");

        unsubscribeProducts = onSnapshot(
            collection(db, "products"),
            snapshot => {
                currentProducts = snapshot.docs.map(item => ({
                    id: item.id,
                    ...item.data()
                }));

                renderProducts();
            },
            error => {
                console.error(error);
                productList.textContent = "Could not load products: " + error.message;
            }
        );
    } catch (error) {
        console.error(error);
        loginError.textContent = "Admin check failed: " + error.message;

        if (auth.currentUser) {
            await signOut(auth);
        }
    }
});
