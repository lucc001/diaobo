// 当前步骤
let currentStep = 1;
// 当前用户信息
let currentUser = null;
// 调拨类型 (out: 借出, in: 借进)
let transferType = '';
// 选择的门店
let selectedStore = null;
// 产品列表
let products = [];
// 调拨记录
let transferRecords = [];
// 中文输入法状态
let isComposing = false;

// 门店数据
let stores = [];
// 产品数据库
let productDatabase = [];
let editingRecordId = null;
let isEditMode = false;
let inputTimer;
// 加载门店数据
async function loadStores() {
    try {
        const response = await fetch('stores.json');
        stores = await response.json();
        populateStoreSelectors();
    } catch (error) {
        console.error('加载门店数据失败:', error);
        // 使用默认数据
        stores = [
              {"id": 1, "name": "锦绣店", "address": ""},
    {"id": 2, "name": "美一城店", "address": ""},
    {"id": 3, "name": "万达店", "address": ""},
    {"id": 4, "name": "吾悦店", "address": ""},
    {"id": 5, "name": "宝龙店", "address": ""},
    {"id": 6, "name": "22楼", "address": ""},
    {"id": 7, "name": "DZB", "address": ""},
    {"id": 8, "name": "古城", "address": ""}
        ];
        populateStoreSelectors();
    }
}

// 加载产品数据
async function loadProducts() {
    try {
        const response = await fetch('products.json');
        productDatabase = await response.json();
    } catch (error) {
        console.error('加载产品数据失败:', error);
        // 使用默认数据
        productDatabase = [
    {"id": 1, "name": "小黄鸭", "unit": "斤", "regularPrice": 25.5, "externalPrice": 30.0, "isExternal": false},
    {"id": 2, "name": "600ml高透杯", "unit": "个", "regularPrice": 45.0, "externalPrice": 52.0, "isExternal": false},
    {"id": 3, "name": "500ml高透杯", "unit": "个", "regularPrice": 22.0, "externalPrice": 26.0, "isExternal": false},
    {"id": 4, "name": "果糖25kg", "unit": "桶", "regularPrice": 15.8, "externalPrice": 18.5, "isExternal": false},
    {"id": 5, "name": "红茶", "unit": "包", "regularPrice": 68.0, "externalPrice": 75.0, "isExternal": true},
    {"id": 6, "name": "鸭屎香", "unit": "包", "regularPrice": 38.5, "externalPrice": 42.0, "isExternal": false},
    {"id": 7, "name": "茉莉花茶", "unit": "包", "regularPrice": 88.0, "externalPrice": 95.0, "isExternal": true}
        ];
    }
}

// 填充门店选择器
function populateStoreSelectors() {
    // 填充超级账号门店选择器
    const superStoreSelect = document.getElementById('superStoreSelect');
    if (superStoreSelect) {
        superStoreSelect.innerHTML = '';
        stores.forEach(store => {
            superStoreSelect.innerHTML += `<option value="${store.name}">${store.name}</option>`;
        });
    }
    
    // 填充门店筛选器
    const storeFilter = document.getElementById('storeFilter');
    if (storeFilter) {
        storeFilter.innerHTML = '<option value="">所有门店</option>';
        stores.forEach(store => {
            storeFilter.innerHTML += `<option value="${store.name}">${store.name}</option>`;
        });
    }
}

// 选择账号类型
function selectAccountType(type) {
    document.querySelectorAll('.account-type').forEach(el => {
        el.classList.remove('active');
    });
    document.querySelector(`.account-type[data-type="${type}"]`).classList.add('active');
    
    // 显示超级账号门店选择
    if (type === 'super') {
        document.getElementById('superStoreSection').style.display = 'block';
    } else {
        document.getElementById('superStoreSection').style.display = 'none';
    }
}

// 登录系统
function login() {
    const accountType = document.querySelector('.account-type.active').dataset.type;
    
    currentUser = {
        type: accountType,
        name: accountType === 'jinxiu' ? '锦绣账号' : '超级账号',
        store: accountType === 'jinxiu' ? '锦绣店' : document.getElementById('superStoreSelect').value
    };
    
    // 更新UI
    document.getElementById('currentUser').textContent = currentUser.name;
    document.getElementById('currentStoreBadge').textContent = currentUser.store;
    
    // 切换界面
    document.getElementById('loginContainer').classList.add('d-none');
    document.getElementById('appContainer').classList.remove('d-none');
    
    // 初始化门店列表
    initStoreList();
    // 加载记录
    loadRecords();
    
    showMessage(`欢迎回来，${currentUser.name}`, 'success');
}

// 退出登录
function logout() {
    // 重置数据
    transferType = '';
    selectedStore = null;
    products = [];
    isEditMode = false;
    editingRecordId = null;
    
    currentUser = null;
    document.getElementById('appContainer').classList.add('d-none');
    document.getElementById('loginContainer').classList.remove('d-none');
    goToStep(1);
    
    showMessage('已成功退出系统', 'info');
}

// 添加批量删除功能
function batchDeleteRecords() {
    const selectedRecords = transferRecords.filter(record => {
        const checkbox = document.querySelector(`input[type="checkbox"][value="${record.id}"]`);
        return checkbox ? checkbox.checked : false;
    });
    
    if (selectedRecords.length === 0) {
        showMessage('请先选择要删除的记录', 'warning');
        return;
    }
    
    if (!confirm(`确定要删除选中的 ${selectedRecords.length} 条调拨记录吗？此操作不可恢复！`)) {
        return;
    }
    
    const recordIds = selectedRecords.map(r => r.id);
    transferRecords = transferRecords.filter(r => !recordIds.includes(r.id));
    saveRecords();
    applyFilters();
    
    showMessage(`已成功删除 ${selectedRecords.length} 条调拨记录`, 'success');
}
// 添加全选功能
function selectAllRecords(selectAll) {
    const checkboxes = document.querySelectorAll('input[type="checkbox"][name="recordCheckbox"]');
    checkboxes.forEach(checkbox => {
        checkbox.checked = selectAll;
    });
}

// 初始化门店列表
function initStoreList() {
    const storeListEl = document.getElementById('storeList');
    storeListEl.innerHTML = '';
    
    // 排除当前门店
    const filteredStores = stores.filter(store => store.name !== currentUser.store);
    
    filteredStores.forEach(store => {
        storeListEl.innerHTML += `
            <div class="store-card" data-id="${store.id}" onclick="selectStore(this)">
                <div class="d-flex justify-content-between align-items-center">
                    <div>
                        <h5 class="mb-1">${store.name}</h5>
                        <p class="text-muted small mb-0">${store.address}</p>
                    </div>
                    <i class="fas fa-chevron-right"></i>
                </div>
            </div>
        `;
    });
}

// 选择门店
function selectStore(element) {
    // 移除之前的选择
    document.querySelectorAll('.store-card').forEach(card => {
        card.classList.remove('selected');
    });
    // 添加新选择
    element.classList.add('selected');
    selectedStore = stores.find(store => store.id == element.dataset.id);
    
    showMessage(`已选择 ${selectedStore.name}`, 'info');
    
    // 自动进入下一步
    setTimeout(() => {
        goToStep(3);
    }, 500);
}

// 选择调拨类型
function selectTransferType(type) {
    transferType = type;
    goToStep(2);
    
    const typeText = type === 'out' ? '借出' : '借进';
    showMessage(`已选择 ${typeText} 操作`, 'info');
}

// 添加产品条目
function addProductEntry() {
    const id = Date.now();
    products.push({
        id: id,
        name: '',
        quantity: 1,
        unit: '',
        price: 0,
        isExternal: false
    });
    renderProductEntries();
    
    showMessage('已添加新产品条目', 'info');
}

// 渲染产品条目
function renderProductEntries() {
    const container = document.getElementById('productEntries');
    if (!container) return;
    
    // 保存当前焦点元素
    const activeElement = document.activeElement;
    let focusProductId = null;
    let focusElementType = null;
    
    if (activeElement && activeElement.classList.contains('product-name')) {
        focusProductId = activeElement.dataset.id;
        focusElementType = 'name';
    } else if (activeElement && activeElement.classList.contains('product-quantity')) {
        focusProductId = activeElement.dataset.id;
        focusElementType = 'quantity';
    } else if (activeElement && activeElement.classList.contains('product-unit')) {
        focusProductId = activeElement.dataset.id;
        focusElementType = 'unit';
    } else if (activeElement && activeElement.classList.contains('product-price')) {
        focusProductId = activeElement.dataset.id;
        focusElementType = 'price';
    }
    
    container.innerHTML = '';
    
    products.forEach(product => {
        const productData = productDatabase.find(p => p.name === product.name);
        const unit = productData ? productData.unit : product.unit;
        const price = productData ? (product.isExternal ? productData.externalPrice : productData.regularPrice) : product.price;
        
        container.innerHTML += `
            <div class="product-card" id="product_${product.id}">
                <div class="delete-product-btn" onclick="removeProduct(${product.id})">
                    <i class="fas fa-times"></i>
                </div>
                
                <div class="mb-3">
                    <label class="form-label fw-medium mb-2">产品名称</label>
                    <div class="autocomplete-container">
                        <input type="text" class="form-control product-name mobile-optimized-input" 
                               value="${product.name}" 
                               placeholder="输入产品名称..." 
                               autocomplete="off"
                               data-id="${product.id}"
                               oninput="handleProductInput(${product.id}, this.value)"
                               onkeydown="handleProductKeydown(event, ${product.id})"
                               oncompositionstart="handleCompositionStart(${product.id})"
                               oncompositionend="handleCompositionEnd(${product.id})"
                               onfocus="handleProductFocus(${product.id})">
                        <div class="autocomplete-results d-none" id="productResults_${product.id}"></div>
                    </div>
                </div>
                
                <div class="row">
                    <div class="col-md-${currentUser.type === 'super' ? '3' : '6'} mb-3">
                        <label class="form-label fw-medium mb-2">数量</label>
                        <input type="number" class="form-control product-quantity mobile-optimized-input" 
                               min="1" value="${product.quantity}"
                               data-id="${product.id}"
                               oninput="updateProductQuantity(${product.id}, this.value)"
                               onfocus="handleProductFocus(${product.id})">
                    </div>
                    <div class="col-md-${currentUser.type === 'super' ? '3' : '6'} mb-3">
                        <label class="form-label fw-medium mb-2">单位</label>
                        <input type="text" class="form-control product-unit mobile-optimized-input" 
                               value="${unit || product.unit}" placeholder="输入单位"
                               data-id="${product.id}"
                               oninput="updateProductUnit(${product.id}, this.value)"
                               onfocus="handleProductFocus(${product.id})">
                    </div>
                    ${currentUser.type === 'super' ? `
                    <div class="col-md-3 mb-3">
                        <label class="form-label fw-medium mb-2">${product.isExternal ? '外采' : '常规'}单价 (元)</label>
                        <div class="position-relative">
                            <input type="number" class="form-control product-price price-input ${product.isExternal ? 'external-price-input' : ''} mobile-optimized-input" 
                                   min="0" step="0.01" value="${price}" 
                                   data-id="${product.id}"
                                   oninput="updateProductPrice(${product.id}, this.value)"
                                   onfocus="handleProductFocus(${product.id})">
                            <span class="position-absolute" style="right: 12px; top: 50%; transform: translateY(-50%);">¥</span>
                        </div>
                        <div class="price-hint">${product.isExternal ? '外采' : '常规'}价格</div>
                    </div>
                    <div class="col-md-3 mb-3">
                        <label class="form-label fw-medium mb-2">小计</label>
                        <div class="form-control bg-light">
                            ¥${(product.quantity * price).toFixed(2)}
                        </div>
                    </div>
                    ` : ''}
                </div>
                
                <div class="external-check">
                    <div class="form-check">
                        <input class="form-check-input" type="checkbox" id="isExternal_${product.id}" 
                            ${product.isExternal ? 'checked' : ''}
                            onchange="toggleProductExternal(${product.id}, this.checked)">
                        <label class="form-check-label" for="isExternal_${product.id}">
                            是否外采产品
                        </label>
                    </div>
                </div>
                
                <div class="unit-hint" id="unitHint_${product.id}">
                    <!-- 单位提示信息 -->
                </div>
            </div>
        `;
    });
    
    // 恢复焦点
    if (focusProductId && focusElementType) {
        setTimeout(() => {
            const productCard = document.getElementById(`product_${focusProductId}`);
            if (productCard) {
                let focusElement = null;
                switch (focusElementType) {
                    case 'name':
                        focusElement = productCard.querySelector('.product-name');
                        break;
                    case 'quantity':
                        focusElement = productCard.querySelector('.product-quantity');
                        break;
                    case 'unit':
                        focusElement = productCard.querySelector('.product-unit');
                        break;
                    case 'price':
                        focusElement = productCard.querySelector('.product-price');
                        break;
                }
                if (focusElement) {
                    focusElement.focus();
                    // 尝试恢复光标位置（如果可能）
                    if (focusElementType === 'name' && focusElement.setSelectionRange) {
                        const length = focusElement.value.length;
                        focusElement.setSelectionRange(length, length);
                    }
                }
            }
        }, 10);
    }
}
function handleProductFocus(productId) {
    // 保存当前焦点状态
    window.currentFocusProductId = productId;
}

// 切换产品外采状态
function toggleProductExternal(id, isExternal) {
    const product = products.find(p => p.id === id);
    if (product) {
        product.isExternal = isExternal;
        
        // 更新产品价格
        const productData = productDatabase.find(p => p.name === product.name);
        if (productData) {
            product.price = isExternal ? productData.externalPrice : productData.regularPrice;
        }
        
        // 只更新当前产品卡片
        updateProductCard(id);
    }
}

// 处理中文输入法
function handleCompositionStart(productId) {
    isComposing = true;
}

function handleCompositionEnd(productId) {
    isComposing = false;
    // 在输入法组合结束后，立即触发一次搜索
    const input = document.querySelector(`#product_${productId} .product-name`);
    if (input) {
        updateProductName(productId, input.value);
        searchProducts(productId, input.value);
    }
}

function handleProductInput(productId, value) {
    // 如果正在输入法组合，则不搜索
    if (!isComposing) {
        // 立即更新产品名称，但不重新渲染
        const product = products.find(p => p.id === productId);
        if (product) {
            product.name = value;
        }
        
        // 延迟搜索，避免频繁重新渲染
        clearTimeout(window.searchTimeout);
        window.searchTimeout = setTimeout(() => {
            searchProducts(productId, value);
        }, 300);
    }
}

// 更新产品名称
function updateProductName(id, value) {
    const product = products.find(p => p.id === id);
    if (product) {
        product.name = value;
        
        // 尝试从数据库获取单位信息
        const productData = productDatabase.find(p => p.name.toLowerCase() === value.toLowerCase());
        if (productData) {
            const unitInput = document.querySelector(`#product_${id} .product-unit`);
            if (unitInput) unitInput.value = productData.unit;
            product.unit = productData.unit;
            product.price = product.isExternal ? productData.externalPrice : productData.regularPrice;
            product.isExternal = productData.isExternal;
            
            // 更新UI
            const externalCheck = document.querySelector(`#product_${id} #isExternal_${id}`);
            if (externalCheck) externalCheck.checked = productData.isExternal;
            
            if (currentUser.type === 'super') {
                const priceInput = document.querySelector(`#product_${id} .product-price`);
                if (priceInput) priceInput.value = product.isExternal ? productData.externalPrice : productData.regularPrice;
            }
        }
        
        // 重新渲染以更新小计
        if (currentUser.type === 'super') {
            renderProductEntries();
        }
    }
}

// 搜索产品
function searchProducts(productId, value) {
    const resultsContainer = document.getElementById(`productResults_${productId}`);
    
    if (!value) {
        if (resultsContainer) resultsContainer.classList.add('d-none');
        return;
    }
    
    // 过滤匹配的产品
    const matchedProducts = productDatabase.filter(product => 
        product.name.toLowerCase().includes(value.toLowerCase())
    );
    
    // 显示结果
    if (resultsContainer && matchedProducts.length > 0) {
        let html = '';
        matchedProducts.forEach((product, index) => {
            const isSelected = index === 0 ? 'selected' : '';
            const externalBadge = product.isExternal ? '<span class="external-product-badge">外采</span>' : '';
            
            html += `
                <div class="product-item ${isSelected}" 
                     data-id="${product.id}" 
                     onclick="selectProduct(${productId}, ${product.id})">
                    ${product.name} ${externalBadge}
                    <span class="unit-badge">${product.unit}</span>
                </div>
            `;
        });
        resultsContainer.innerHTML = html;
        resultsContainer.classList.remove('d-none');
    } else if (resultsContainer) {
        // 没有匹配结果
        resultsContainer.innerHTML = `
            <div class="product-item selected" 
                 onclick="createNewProduct(${productId}, '${value.replace(/'/g, "\\'")}')">
                没有找到匹配的产品，点击创建新产品
            </div>
        `;
        resultsContainer.classList.remove('d-none');
    }
}

// 处理产品输入框键盘事件
function handleProductKeydown(event, productId) {
    // 如果正在输入法组合，则忽略这些按键
    if (isComposing) {
        return;
    }

    const resultsContainer = document.getElementById(`productResults_${productId}`);
    if (!resultsContainer || resultsContainer.classList.contains('d-none')) {
        return;
    }
    
    const items = resultsContainer.querySelectorAll('.product-item');
    if (items.length === 0) return;
    
    let selectedItem = resultsContainer.querySelector('.product-item.selected');
    let selectedIndex = Array.from(items).indexOf(selectedItem);
    
    switch (event.key) {
        case 'ArrowDown':
            event.preventDefault();
            if (selectedIndex < items.length - 1) {
                selectedItem.classList.remove('selected');
                items[selectedIndex + 1].classList.add('selected');
            }
            break;
        case 'ArrowUp':
            event.preventDefault();
            if (selectedIndex > 0) {
                selectedItem.classList.remove('selected');
                items[selectedIndex - 1].classList.add('selected');
            }
            break;
        case 'Enter':
            event.preventDefault();
            if (selectedItem) {
                const productIdAttr = selectedItem.getAttribute('data-id');
                if (productIdAttr) {
                    selectProduct(productId, parseInt(productIdAttr));
                } else {
                    const text = selectedItem.textContent;
                    if (text.includes('创建新产品')) {
                        const input = document.querySelector(`#product_${productId} .product-name`);
                        createNewProduct(productId, input.value);
                    }
                }
            }
            break;
        case 'Escape':
            resultsContainer.classList.add('d-none');
            break;
        case 'Tab':
            resultsContainer.classList.add('d-none');
            break;
    }
}

// 选择产品
function selectProduct(productId, selectedProductId) {
    const product = products.find(p => p.id === productId);
    const selectedProduct = productDatabase.find(p => p.id === selectedProductId);
    
    if (product && selectedProduct) {
        product.name = selectedProduct.name;
        product.unit = selectedProduct.unit;
        product.price = selectedProduct.isExternal ? selectedProduct.externalPrice : selectedProduct.regularPrice;
        product.isExternal = selectedProduct.isExternal;
        
        // 更新UI而不完全重新渲染
        updateProductCard(productId);
        
        // 隐藏结果
        const resultsContainer = document.getElementById(`productResults_${productId}`);
        if (resultsContainer) resultsContainer.classList.add('d-none');
        
        showMessage(`已选择产品: ${selectedProduct.name}`, 'success');
    }
}
function updateProductCard(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    const productCard = document.getElementById(`product_${productId}`);
    if (!productCard) return;
    
    const productData = productDatabase.find(p => p.name === product.name);
    const unit = productData ? productData.unit : product.unit;
    const price = productData ? (product.isExternal ? productData.externalPrice : productData.regularPrice) : product.price;
    
    // 只更新必要的元素
    const nameInput = productCard.querySelector('.product-name');
    const unitInput = productCard.querySelector('.product-unit');
    const priceInput = productCard.querySelector('.product-price');
    const externalCheck = productCard.querySelector(`#isExternal_${productId}`);
    const subtotalDisplay = productCard.querySelector('.form-control.bg-light');
    
    if (nameInput) nameInput.value = product.name;
    if (unitInput) unitInput.value = unit;
    
    if (currentUser.type === 'super') {
        if (priceInput) {
            priceInput.value = price;
            priceInput.className = `form-control product-price price-input ${product.isExternal ? 'external-price-input' : ''} mobile-optimized-input`;
        }
        if (externalCheck) externalCheck.checked = product.isExternal;
        if (subtotalDisplay) subtotalDisplay.textContent = `¥${(product.quantity * price).toFixed(2)}`;
        
        // 更新价格提示
        const priceHint = productCard.querySelector('.price-hint');
        if (priceHint) priceHint.textContent = `${product.isExternal ? '外采' : '常规'}价格`;
    }
}

// 创建新产品
function createNewProduct(productId, name) {
    const product = products.find(p => p.id === productId);
    if (product) {
        product.name = name;
        
        // 检查产品是否已存在
        const exists = productDatabase.some(p => p.name.toLowerCase() === name.toLowerCase());
        if (!exists) {
            // 添加到产品数据库
            const newId = Math.max(...productDatabase.map(p => p.id), 0) + 1;
            const newProduct = {
                id: newId,
                name: name,
                unit: '',
                regularPrice: 0,
                externalPrice: 0,
                isExternal: false
            };
            productDatabase.push(newProduct);
            saveProducts();
            
            showMessage(`新产品 "${name}" 已添加到数据库`, 'success');
        }
        
        // 更新UI
        const nameInput = document.querySelector(`#product_${productId} .product-name`);
        if (nameInput) nameInput.value = name;
        
        // 聚焦到单位输入框
        const unitInput = document.querySelector(`#product_${productId} .product-unit`);
        if (unitInput) unitInput.focus();
        
        // 隐藏结果
        document.getElementById(`productResults_${productId}`).classList.add('d-none');
    }
}

// 移除产品
function removeProduct(id) {
    if (products.length > 1) {
        products = products.filter(p => p.id !== id);
        renderProductEntries();
        showMessage('产品条目已移除', 'info');
    } else {
        showMessage("至少需要保留一个产品条目", 'warning');
    }
}

// 更新产品数量
function updateProductQuantity(id, value) {
    const product = products.find(p => p.id === id);
    if (product) {
        // 允许小数输入
        product.quantity = parseFloat(value) || 0;
        
        // 只更新小计，不重新渲染整个产品卡片
        if (currentUser.type === 'super') {
            const productCard = document.getElementById(`product_${id}`);
            if (productCard) {
                const subtotalDisplay = productCard.querySelector('.form-control.bg-light');
                if (subtotalDisplay) {
                    const price = typeof product.price === 'number' ? product.price : 0;
                    subtotalDisplay.textContent = `¥${(product.quantity * price).toFixed(2)}`;
                }
            }
        }
    }
}

// 更新产品单位
function updateProductUnit(id, value) {
    const product = products.find(p => p.id === id);
    if (product) {
        product.unit = value;
    }
}

// 更新产品价格
function updateProductPrice(id, value) {
    const product = products.find(p => p.id === id);
    if (product && currentUser.type === 'super') {
        const newPrice = parseFloat(value) || 0;
        product.price = newPrice;
        
        // 立即更新小计
        const productCard = document.getElementById(`product_${id}`);
        if (productCard) {
            const subtotalDisplay = productCard.querySelector('.form-control.bg-light');
            if (subtotalDisplay) {
                subtotalDisplay.textContent = `¥${(product.quantity * newPrice).toFixed(2)}`;
            }
        }
        
        // 延迟更新产品数据库
        clearTimeout(window.priceUpdateTimeout);
        window.priceUpdateTimeout = setTimeout(() => {
            const productInDb = productDatabase.find(p => p.name === product.name);
            if (productInDb) {
                if (product.isExternal) {
                    productInDb.externalPrice = newPrice;
                } else {
                    productInDb.regularPrice = newPrice;
                }
                saveProducts();
                
                // 更新当前会话中所有相同产品的价格
                products.forEach(p => {
                    if (p.name === product.name && p.isExternal === product.isExternal) {
                        p.price = newPrice;
                    }
                });
                
                showMessage(`产品 "${product.name}" 的${product.isExternal ? '外采' : '常规'}价格已更新为 ¥${newPrice.toFixed(2)}`, 'success');
            }
        }, 1000);
    }
}

// 跳转到指定步骤
function goToStep(step) {
    // 处理步骤2的特殊情况
    if (step === 2) {
        initStoreList();
    }
    
    // 处理步骤3的特殊情况
    if (step === 3 && products.length === 0) {
        // 自动添加一个产品条目
        addProductEntry();
    }
    
    // 处理步骤5的特殊情况
    if (step === 5) {
        // 初始化筛选器
        initFilters();
        // 应用默认筛选
        applyFilters();
        // 显示未定价产品列表（仅超级账号）
        if (currentUser.type === 'super') {
            document.getElementById('priceManagementSection').classList.remove('d-none');
            displayUnpricedProducts();
        } else {
            document.getElementById('priceManagementSection').classList.add('d-none');
        }
    }
    
    // 隐藏所有步骤
    document.querySelectorAll('.step-container').forEach(el => {
        el.classList.remove('active-step');
    });
    
    // 显示当前步骤
    document.getElementById(`step${step}`).classList.add('active-step');
    currentStep = step;
}

// 完成调拨
function completeTransfer() {
    // 验证产品信息
    let hasEmptyProduct = false;
    let emptyProductNames = [];
    let hasInvalidQuantity = false;
    
    products.forEach((product, index) => {
        if (!product.name.trim()) {
            hasEmptyProduct = true;
            emptyProductNames.push(`第${index + 1}个产品的名称`);
        }
        if (!product.unit.trim()) {
            hasEmptyProduct = true;
            emptyProductNames.push(`第${index + 1}个产品的单位`);
        }
        // 修改数量验证，允许小数
        if (product.quantity <= 0 || isNaN(product.quantity)) {
            hasInvalidQuantity = true;
        }
    });
    
    if (hasEmptyProduct) {
        showMessage(`请填写完整的产品信息: ${emptyProductNames.join(', ')}`, 'error');
        return;
    }
    
    if (hasInvalidQuantity) {
        showMessage('产品数量必须大于0', 'error');
        return;
    }
    
    // 检查是否选择了门店
    if (!selectedStore) {
        showMessage('请选择调拨门店', 'error');
        return;
    }
    
    // 添加新产品到数据库
    products.forEach(product => {
        // 检查产品是否已存在
        const exists = productDatabase.some(p => p.name.toLowerCase() === product.name.toLowerCase());
        if (!exists) {
            // 添加到产品数据库
            const newId = Math.max(...productDatabase.map(p => p.id), 0) + 1;
            const newProduct = {
                id: newId,
                name: product.name,
                unit: product.unit,
                regularPrice: product.isExternal ? 0 : product.price,
                externalPrice: product.isExternal ? product.price : 0,
                isExternal: product.isExternal
            };
            productDatabase.push(newProduct);
            saveProducts();
        }
    });
    
    // 生成调拨单号
    const now = new Date();
    const transferId = `TR${now.getFullYear()}${(now.getMonth() + 1).toString().padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}-${Math.floor(Math.random() * 1000).toString().padStart(4, '0')}`;
    
    // 格式化时间
    const timeStr = now.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
    
    // 确定调出门店和调入门店
    let fromStore, toStore;
    if (transferType === 'out') {
        fromStore = currentUser.store;
        toStore = selectedStore.name;
    } else {
        fromStore = selectedStore.name;
        toStore = currentUser.store;
    }
    
    // 创建调拨记录
    const record = {
        id: transferId,
        date: timeStr,
        timestamp: now.getTime(),
        type: transferType,
        from: fromStore,
        to: toStore,
        products: [...products]
    };
    
    // 保存记录
    transferRecords.push(record);
    saveRecords();
    
    // 更新摘要信息
    document.getElementById('summaryTypeCell').textContent = transferType === 'out' ? '借出' : '借进';
    document.getElementById('summaryFromCell').textContent = fromStore;
    document.getElementById('summaryToCell').textContent = toStore;
    document.getElementById('transferIdCell').textContent = transferId;
    document.getElementById('transferTimeCell').textContent = timeStr;
    
    // 更新产品表格
    const productTableEl = document.getElementById('productSummaryTable');
    productTableEl.innerHTML = '';
    
    let totalPrice = 0;
    
    products.forEach(product => {
        // 确保price是数字，否则视为0
        const price = typeof product.price === 'number' ? product.price : 0;
        const subtotal = product.quantity * price;
        totalPrice += subtotal;
        
        productTableEl.innerHTML += `
            <tr>
                <td>${product.name} ${product.isExternal ? '<span class="external-product-badge">外采</span>' : ''}</td>
                <td>${product.quantity}</td>
                <td>${product.unit}</td>
                <td class="price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">¥${price.toFixed(2)}</td>
                <td class="price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">¥${subtotal.toFixed(2)}</td>
            </tr>
        `;
    });
    
    // 添加总价行
    if (currentUser.type === 'super') {
        document.getElementById('priceSummaryRow').innerHTML = `
            <tr>
                <td colspan="3"></td>
                <td class="total-price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">总价</td>
                <td class="total-price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">¥${totalPrice.toFixed(2)}</td>
            </tr>
        `;
    }
    
    // 前往完成页面
    goToStep(4);
    
    showMessage('调拨操作已完成', 'success');
}

// 新建调拨
function newTransfer() {
    // 重置数据
    transferType = '';
    selectedStore = null;
    products = [];
    isEditMode = false;
    editingRecordId = null;
    
    // 重置UI
    document.querySelectorAll('.store-card').forEach(card => {
        card.classList.remove('selected');
    });
    
    // 回到第一步
    goToStep(1);
    
    showMessage('已开始新的调拨操作', 'info');
}

// 保存记录到localStorage
function saveRecords() {
    try {
        localStorage.setItem('transferRecords', JSON.stringify(transferRecords));
    } catch (error) {
        console.error('保存调拨记录失败:', error);
        showMessage('保存调拨记录失败', 'error');
    }
}

// 保存产品到localStorage
function saveProducts() {
    try {
        localStorage.setItem('productDatabase', JSON.stringify(productDatabase));
    } catch (error) {
        console.error('保存产品数据库失败:', error);
        showMessage('保存产品数据库失败', 'error');
    }
}

// 从localStorage加载记录
function loadRecords() {
    const savedRecords = localStorage.getItem('transferRecords');
    const savedProducts = localStorage.getItem('productDatabase');
    
    if (savedRecords) {
        transferRecords = JSON.parse(savedRecords);
    }
    
    if (savedProducts) {
        productDatabase = JSON.parse(savedProducts);
    }
}

// 初始化筛选器
function initFilters() {
    // 设置日期范围
    const today = new Date();
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(today.getMonth() - 1);
    
    const startDateEl = document.getElementById('startDate');
    const endDateEl = document.getElementById('endDate');
    
    if (startDateEl && endDateEl) {
        startDateEl.valueAsDate = oneMonthAgo;
        endDateEl.valueAsDate = today;
    }
    
    // 填充产品筛选器
    const productFilter = document.getElementById('productFilter');
    if (productFilter) {
        productFilter.innerHTML = '<option value="">所有产品</option>';
        
        productDatabase.forEach(product => {
            productFilter.innerHTML += `<option value="${product.name}">${product.name}</option>`;
        });
    }
}

// 应用筛选
function applyFilters() {
    const startDateEl = document.getElementById('startDate');
    const endDateEl = document.getElementById('endDate');
    
    if (!startDateEl || !endDateEl) {
        console.error('日期筛选器元素未找到');
        return;
    }
    
    const startDate = startDateEl.valueAsDate;
    const endDate = endDateEl.valueAsDate;
    const storeFilter = document.getElementById('storeFilter').value;
    const productFilter = document.getElementById('productFilter').value;
    
    // 转换日期为时间戳
    const startTimestamp = startDate ? startDate.getTime() : 0;
    const endTimestamp = endDate ? endDate.getTime() + 86400000 : Date.now() + 86400000; // 加一天
    
    // 筛选记录
    const filteredItems = [];
    
    transferRecords.forEach(record => {
        // 时间筛选
        if (record.timestamp < startTimestamp || record.timestamp > endTimestamp) {
            return; // 跳过
        }
        
        // 门店筛选
        if (storeFilter && record.from !== storeFilter && record.to !== storeFilter) {
            return; // 跳过
        }
        
        // 遍历产品
        record.products.forEach(product => {
            // 产品筛选
            if (productFilter && product.name !== productFilter) {
                return; // 跳过
            }
            
            // 如果所有筛选条件都满足，则添加到结果数组
            filteredItems.push({
                record: record,
                product: product
            });
        });
    });
    
    // 显示筛选后的记录
    displayRecords(filteredItems);
}

// 显示记录
function displayRecords(items) {
    const tableEl = document.getElementById('recordsTable');
    
    if (items.length === 0) {
        tableEl.innerHTML = `
            <tr>
                <td colspan="${currentUser.type === 'super' ? '12' : '10'}" class="text-center py-4">
                    <i class="fas fa-inbox fa-2x mb-3 text-muted"></i>
                    <h4 class="text-muted">没有找到调拨记录</h4>
                    <p>请尝试调整筛选条件</p>
                </td>
            </tr>
        `;
        document.getElementById('totalPriceRow').innerHTML = '';
        return;
    }
    
    tableEl.innerHTML = '';
    items.sort((a, b) => b.record.timestamp - a.record.timestamp);
    
    let totalPrice = 0;
    let currentTransferId = null;
    let rowSpanCount = 0;
    let firstRowIndex = 0;
    
    // 计算每个调拨单的行数
    const transferRowCounts = {};
    items.forEach(item => {
        transferRowCounts[item.record.id] = (transferRowCounts[item.record.id] || 0) + 1;
    });
    
    items.forEach((item, index) => {
        const record = item.record;
        const product = item.product;
        const price = typeof product.price === 'number' ? product.price : 0;
        const subtotal = product.quantity * price;
        totalPrice += subtotal;
        
        // 判断是否是当前调拨单的第一行
        const isFirstRow = currentTransferId !== record.id;
        if (isFirstRow) {
            currentTransferId = record.id;
            rowSpanCount = transferRowCounts[record.id];
            firstRowIndex = index;
        }
        
        tableEl.innerHTML += `
            <tr>
                ${isFirstRow ? `<td rowspan="${rowSpanCount}" class="transfer-id-hidden">${record.id}</td>` : ''}
                ${isFirstRow ? `<td rowspan="${rowSpanCount}">${record.date}</td>` : ''}
                ${isFirstRow ? `<td rowspan="${rowSpanCount}">${record.type === 'out' ? '借出' : '借进'}</td>` : ''}
                ${isFirstRow ? `<td rowspan="${rowSpanCount}">${record.from}</td>` : ''}
                ${isFirstRow ? `<td rowspan="${rowSpanCount}">${record.to}</td>` : ''}
                <td>${product.name} ${product.isExternal ? '<span class="external-product-badge">外采</span>' : ''}</td>
                <td>${product.quantity}</td>
                <td>${product.unit}</td>
                <td class="price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">
                    ${currentUser.type === 'super' ? 
                        `<input type="number" class="editable-price ${product.isExternal ? 'external-price-input' : ''}" value="${price.toFixed(2)}" 
                            data-product="${product.name}"
                            data-external="${product.isExternal}"
                            onchange="updateProductPriceGlobally('${product.name}', ${product.isExternal}, this.value)">` : 
                        `¥${price.toFixed(2)}`}
                </td>
                <td class="price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">¥${subtotal.toFixed(2)}</td>
                ${isFirstRow ? `
                <td rowspan="${rowSpanCount}" class="action-buttons">
                    <button class="btn btn-sm btn-outline-primary me-1 mb-1" onclick="editTransferRecord('${record.id}')" title="编辑">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-sm btn-outline-danger mb-1" onclick="deleteTransferRecord('${record.id}')" title="删除">
                        <i class="fas fa-trash"></i>
                    </button>
                    <br>
                    <small class="text-muted">${record.id}</small>
                </td>
                ` : ''}
            </tr>
        `;
    });
    
    // 更新总价行
    if (currentUser.type === 'super') {
        document.getElementById('totalPriceRow').innerHTML = `
            <tr>
                <td colspan="8"></td>
                <td class="total-price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">总价</td>
                <td class="total-price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">¥${totalPrice.toFixed(2)}</td>
                <td></td>
            </tr>
        `;
    }
}

// 显示未定价产品列表
function displayUnpricedProducts() {
    if (currentUser.type !== 'super') return;
    
    const container = document.getElementById('unpricedProductsList');
    
    // 获取所有未定价产品（去重）
    const unpricedProducts = [];
    const seen = new Set();
    
    productDatabase.forEach(product => {
        const key = `${product.name}-${product.isExternal}`;
        if (((product.regularPrice === 0 || !product.regularPrice) && !product.isExternal) || 
            ((product.externalPrice === 0 || !product.externalPrice) && product.isExternal) && 
            !seen.has(key)) {
            unpricedProducts.push(product);
            seen.add(key);
        }
    });
    
    if (unpricedProducts.length === 0) {
        container.innerHTML = `
            <div class="alert alert-success">
                <i class="fas fa-check-circle me-2"></i>
                所有产品都已定价
            </div>
        `;
        return;
    }
    
    container.innerHTML = '';
    
    unpricedProducts.forEach(product => {
        const priceType = product.isExternal ? '外采' : '常规';
        container.innerHTML += `
            <div class="unpriced-product-item">
                <div class="unpriced-product-info">
                    <div class="unpriced-product-name">${product.name}</div>
                    <div class="unpriced-product-unit">单位: ${product.unit} | 类型: ${priceType}</div>
                </div>
                <div class="d-flex align-items-center gap-2">
                    <input type="number" class="form-control unpriced-product-price-input ${product.isExternal ? 'external-price-input' : ''}" 
                           placeholder="输入${priceType}价格" min="0" step="0.01"
                           data-product="${product.name}"
                           data-external="${product.isExternal}">
                    <button class="price-update-btn" onclick="updateProductPriceFromList('${product.name}', ${product.isExternal})">
                        <i class="fas fa-save me-1"></i>保存
                    </button>
                </div>
            </div>
        `;
    });
}

// 从列表中更新产品价格
function updateProductPriceFromList(productName, isExternal) {
    const input = document.querySelector(`.unpriced-product-price-input[data-product="${productName}"][data-external="${isExternal}"]`);
    if (!input) return;
    
    const newPrice = parseFloat(input.value) || 0;
    if (newPrice <= 0) {
        showMessage('请输入有效的价格', 'error');
        return;
    }
    
    updateProductPriceGlobally(productName, isExternal, newPrice);
    
    // 清空输入框
    input.value = '';
    
    // 刷新未定价产品列表
    displayUnpricedProducts();
}

// 全局更新产品价格
function updateProductPriceGlobally(productName, isExternal, newPrice) {
    const price = parseFloat(newPrice) || 0;
    
    // 更新产品数据库
    const productInDb = productDatabase.find(p => p.name === productName);
    if (productInDb) {
        if (isExternal) {
            productInDb.externalPrice = price;
        } else {
            productInDb.regularPrice = price;
        }
        saveProducts();
        
        // 更新所有调拨记录中该产品的价格
        transferRecords.forEach(record => {
            record.products.forEach(product => {
                if (product.name === productName && product.isExternal === isExternal) {
                    product.price = price;
                }
            });
        });
        saveRecords();
        
        // 更新当前会话中所有相同产品的价格
        products.forEach(product => {
            if (product.name === productName && product.isExternal === isExternal) {
                product.price = price;
            }
        });
        
        showMessage(`产品 "${productName}" 的${isExternal ? '外采' : '常规'}价格已更新为 ¥${price.toFixed(2)}`, 'success');
        
        // 重新显示记录
        applyFilters();
    }
}

// 导出记录
async function exportRecords() {
    if (transferRecords.length === 0) {
        showMessage('没有可导出的调拨记录', 'warning');
        return;
    }
    
    // 动态加载 xlsx 库
    if (typeof XLSX === 'undefined') {
        showMessage('正在加载导出组件...', 'info');
        await loadXLSXLibrary();
    }
    
    // 准备数据
    const data = [];
    data.push(['调拨单号', '调拨时间', '类型', '调出门店', '调入门店', '产品', '数量', '单位', '单价', '小计', '是否外采']);
    
    transferRecords.forEach(record => {
        record.products.forEach(product => {
            const price = typeof product.price === 'number' ? product.price : 0;
            const subtotal = product.quantity * price;
            
            data.push([
                record.id,
                record.date,
                record.type === 'out' ? '借出' : '借进',
                record.from,
                record.to,
                product.name,
                product.quantity,
                product.unit,
                price,
                subtotal,
                product.isExternal ? '是' : '否'
            ]);
        });
    });
    
    try {
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(data);
        
        const colWidths = [
            { wch: 15 }, { wch: 20 }, { wch: 8 }, { wch: 15 }, 
            { wch: 15 }, { wch: 20 }, { wch: 8 }, { wch: 6 }, 
            { wch: 10 }, { wch: 10 }, { wch: 8 }
        ];
        ws['!cols'] = colWidths;
        
        XLSX.utils.book_append_sheet(wb, ws, '调拨记录');
        
        const dateStr = new Date().toISOString().slice(0, 10);
        XLSX.writeFile(wb, `调拨记录_${dateStr}.xlsx`);
        
        showMessage('调sss拨记录导出成功2', 'success');
    } catch (error) {
        console.error('导出失败:', error);
        showMessage('导出失败: ' + error.message, 'error');
    }
}

function loadXLSXLibrary() {
    return new Promise((resolve, reject) => {
        if (typeof XLSX !== 'undefined') {
            resolve();
            return;
        }
        
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
}

// 显示消息
function showMessage(message, type = 'info') {
    // 创建消息元素
    const messageEl = document.createElement('div');
    messageEl.className = `alert alert-${type === 'error' ? 'danger' : type} alert-dismissible fade show position-fixed`;
    messageEl.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    messageEl.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    document.body.appendChild(messageEl);
    
    // 自动移除消息
    setTimeout(() => {
        if (messageEl.parentNode) {
            messageEl.remove();
        }
    }, 5000);
}
// 在现有代码基础上添加以下功能

// 编辑调拨记录
function editTransferRecord(transferId) {
    const record = transferRecords.find(r => r.id === transferId);
    if (!record) {
        showMessage('未找到调拨记录', 'error');
        return;
    }
    
    // 设置编辑模式
    isEditMode = true;
    editingRecordId = transferId;
    
    // 根据记录确定调拨类型
    if (record.from === currentUser.store) {
        transferType = 'out'; // 当前门店是调出门店，表示借出
    } else {
        transferType = 'in'; // 当前门店是调入门店，表示借进来
    }
    
    // 设置对方门店
    const otherStoreName = transferType === 'out' ? record.to : record.from;
    selectedStore = stores.find(s => s.name === otherStoreName);
    
    // 设置产品列表
    products = [...record.products.map(p => ({
        ...p,
        id: Date.now() + Math.random() // 重新生成ID避免冲突
    }))];
    
    // 跳转到步骤3进行编辑
    goToStep(3);
    
    showMessage('正在编辑调拨记录，修改后点击"完成调拨"保存', 'info');
}

// 删除调拨记录
function deleteTransferRecord(transferId) {
    if (!confirm('确定要删除这条调拨记录吗？此操作不可恢复！')) {
        return;
    }
    
    const originalLength = transferRecords.length;
    transferRecords = transferRecords.filter(r => r.id !== transferId);
    
    if (transferRecords.length < originalLength) {
        saveRecords();
        applyFilters();
        showMessage('调拨记录已删除', 'success');
    } else {
        showMessage('删除失败，未找到对应记录', 'error');
    }
}

// 修改 displayRecords 函数，添加操作列
function displayRecords(items) {
    const tableEl = document.getElementById('recordsTable');
    
    if (items.length === 0) {
        tableEl.innerHTML = `
            <tr>
                <td colspan="${currentUser.type === 'super' ? '11' : '9'}" class="text-center py-4">
                    <i class="fas fa-inbox fa-2x mb-3 text-muted"></i>
                    <h4 class="text-muted">没有找到调拨记录</h4>
                    <p>请尝试调整筛选条件</p>
                </td>
            </tr>
        `;
        document.getElementById('totalPriceRow').innerHTML = '';
        return;
    }
    
    tableEl.innerHTML = '';
    items.sort((a, b) => b.record.timestamp - a.record.timestamp);
    
    let totalPrice = 0;
    let currentTransferId = null;
    
    items.forEach((item, index) => {
        const record = item.record;
        const product = item.product;
        const price = typeof product.price === 'number' ? product.price : 0;
        const subtotal = product.quantity * price;
        totalPrice += subtotal;
        
        // 只在每个调拨单的第一行显示操作按钮
        const showActions = currentTransferId !== record.id;
        currentTransferId = record.id;
        
        tableEl.innerHTML += `
            <tr>
                <td class="transfer-id-hidden">${record.id}</td>
                <td>${record.date}</td>
                <td>${record.type === 'out' ? '借出' : '借进'}</td>
                <td>${record.from}</td>
                <td>${record.to}</td>
                <td>${product.name} ${product.isExternal ? '<span class="external-product-badge">外采</span>' : ''}</td>
                <td>${product.quantity}</td>
                <td>${product.unit}</td>
                <td class="price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">
                    ${currentUser.type === 'super' ? 
                        `<input type="number" class="editable-price ${product.isExternal ? 'external-price-input' : ''}" value="${price.toFixed(2)}" 
                            data-product="${product.name}"
                            data-external="${product.isExternal}"
                            onchange="updateProductPriceGlobally('${product.name}', ${product.isExternal}, this.value)">` : 
                        `¥${price.toFixed(2)}`}
                </td>
                <td class="price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">¥${subtotal.toFixed(2)}</td>
                ${showActions ? `
                <td class="action-buttons">
                    <button class="btn btn-sm btn-outline-primary me-1" onclick="editTransferRecord('${record.id}')" title="编辑">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-sm btn-outline-danger" onclick="deleteTransferRecord('${record.id}')" title="删除">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
                ` : '<td></td>'}
            </tr>
        `;
    });
    
    // 更新总价行
    if (currentUser.type === 'super') {
        document.getElementById('totalPriceRow').innerHTML = `
            <tr>
                <td colspan="8"></td>
                <td class="total-price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">总价</td>
                <td class="total-price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">¥${totalPrice.toFixed(2)}</td>
                <td></td>
            </tr>
        `;
    }
}

// 增强完成调拨函数的数据验证
function completeTransfer() {
    // 验证产品信息
    let hasEmptyProduct = false;
    let emptyProductNames = [];
    let hasInvalidQuantity = false;
    
    products.forEach((product, index) => {
        if (!product.name.trim()) {
            hasEmptyProduct = true;
            emptyProductNames.push(`第${index + 1}个产品的名称`);
        }
        if (!product.unit.trim()) {
            hasEmptyProduct = true;
            emptyProductNames.push(`第${index + 1}个产品的单位`);
        }
        if (product.quantity <= 0 || isNaN(product.quantity)) {
            hasInvalidQuantity = true;
        }
    });
    
    if (hasEmptyProduct) {
        showMessage(`请填写完整的产品信息: ${emptyProductNames.join(', ')}`, 'error');
        return;
    }
    
    if (hasInvalidQuantity) {
        showMessage('产品数量必须大于0', 'error');
        return;
    }
    
    if (!selectedStore) {
        showMessage('请选择调拨门店', 'error');
        return;
    }
    
    // 保存新产品到数据库
    products.forEach(product => {
        const exists = productDatabase.some(p => p.name.toLowerCase() === product.name.toLowerCase());
        if (!exists) {
            const newId = Math.max(...productDatabase.map(p => p.id), 0) + 1;
            const newProduct = {
                id: newId,
                name: product.name,
                unit: product.unit,
                regularPrice: product.isExternal ? 0 : (product.price || 0),
                externalPrice: product.isExternal ? (product.price || 0) : 0,
                isExternal: product.isExternal
            };
            productDatabase.push(newProduct);
        }
    });
    saveProducts();
    
    let transferId, timeStr, now;
    
    if (isEditMode && editingRecordId) {
        // 编辑模式：更新现有记录
        now = new Date();
        timeStr = now.toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
        
        // 查找并更新记录
        const recordIndex = transferRecords.findIndex(r => r.id === editingRecordId);
        if (recordIndex !== -1) {
            let fromStore, toStore;
            if (transferType === 'out') {
                fromStore = currentUser.store;
                toStore = selectedStore.name;
            } else {
                fromStore = selectedStore.name;
                toStore = currentUser.store;
            }
            
            transferRecords[recordIndex] = {
                id: editingRecordId,
                date: timeStr,
                timestamp: now.getTime(),
                type: transferType,
                from: fromStore,
                to: toStore,
                products: products.map(p => ({...p}))
            };
            
            saveRecords();
            transferId = editingRecordId;
        }
    } else {
        // 新建模式：创建新记录
        now = new Date();
        const dateStr = `${now.getFullYear()}${(now.getMonth() + 1).toString().padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}`;
        const existingIds = transferRecords.filter(r => r.id.includes(dateStr)).map(r => {
            const match = r.id.match(/TR\d+-(\d+)/);
            return match ? parseInt(match[1]) : 0;
        });
        const nextId = existingIds.length > 0 ? Math.max(...existingIds) + 1 : 1;
        transferId = `TR${dateStr}-${nextId.toString().padStart(4, '0')}`;
        
        timeStr = now.toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
        
        let fromStore, toStore;
        if (transferType === 'out') {
            fromStore = currentUser.store;
            toStore = selectedStore.name;
        } else {
            fromStore = selectedStore.name;
            toStore = currentUser.store;
        }
        
        const record = {
            id: transferId,
            date: timeStr,
            timestamp: now.getTime(),
            type: transferType,
            from: fromStore,
            to: toStore,
            products: products.map(p => ({...p}))
        };
        
        transferRecords.push(record);
        saveRecords();
    }
    
    // 更新UI显示
    let fromStore, toStore;
    if (transferType === 'out') {
        fromStore = currentUser.store;
        toStore = selectedStore.name;
    } else {
        fromStore = selectedStore.name;
        toStore = currentUser.store;
    }
    
    document.getElementById('summaryTypeCell').textContent = transferType === 'out' ? '借出' : '借进';
    document.getElementById('summaryFromCell').textContent = fromStore;
    document.getElementById('summaryToCell').textContent = toStore;
    document.getElementById('transferIdCell').textContent = transferId;
    document.getElementById('transferTimeCell').textContent = timeStr;
    
    // 更新产品表格
    const productTableEl = document.getElementById('productSummaryTable');
    productTableEl.innerHTML = '';
    
    let totalPrice = 0;
    
    products.forEach(product => {
        const price = typeof product.price === 'number' ? product.price : 0;
        const subtotal = product.quantity * price;
        totalPrice += subtotal;
        
        productTableEl.innerHTML += `
            <tr>
                <td>${product.name} ${product.isExternal ? '<span class="external-product-badge">外采</span>' : ''}</td>
                <td>${product.quantity}</td>
                <td>${product.unit}</td>
                <td class="price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">¥${price.toFixed(2)}</td>
                <td class="price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">¥${subtotal.toFixed(2)}</td>
            </tr>
        `;
    });
    
    if (currentUser.type === 'super') {
        document.getElementById('priceSummaryRow').innerHTML = `
            <tr>
                <td colspan="3"></td>
                <td class="total-price-cell">总价</td>
                <td class="total-price-cell">¥${totalPrice.toFixed(2)}</td>
            </tr>
        `;
    }
    
    // 重置编辑模式
    isEditMode = false;
    editingRecordId = null;
    
    // 前往完成页面
    goToStep(4);
    
    const message = isEditMode ? '调拨记录更新成功' : '调拨操作已完成';
    showMessage(message, 'success');
}

// 新增：更新摘要显示的函数
function updateSummaryDisplay(record) {
    document.getElementById('summaryTypeCell').textContent = record.type === 'out' ? '借出' : '借进';
    document.getElementById('summaryFromCell').textContent = record.from;
    document.getElementById('summaryToCell').textContent = record.to;
    document.getElementById('transferIdCell').textContent = record.id;
    document.getElementById('transferTimeCell').textContent = record.date;
    
    const productTableEl = document.getElementById('productSummaryTable');
    productTableEl.innerHTML = '';
    
    let totalPrice = 0;
    
    record.products.forEach(product => {
        const price = typeof product.price === 'number' ? product.price : 0;
        const subtotal = product.quantity * price;
        totalPrice += subtotal;
        
        productTableEl.innerHTML += `
            <tr>
                <td>${product.name} ${product.isExternal ? '<span class="external-product-badge">外采</span>' : ''}</td>
                <td>${product.quantity}</td>
                <td>${product.unit}</td>
                <td class="price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">¥${price.toFixed(2)}</td>
                <td class="price-cell ${currentUser.type === 'jinxiu' ? 'hidden' : ''}">¥${subtotal.toFixed(2)}</td>
            </tr>
        `;
    });
    
    if (currentUser.type === 'super') {
        document.getElementById('priceSummaryRow').innerHTML = `
            <tr>
                <td colspan="3"></td>
                <td class="total-price-cell">总价</td>
                <td class="total-price-cell">¥${totalPrice.toFixed(2)}</td>
            </tr>
        `;
    }
}

// 增强价格更新函数
function updateProductPriceGlobally(productName, isExternal, newPrice) {
    const price = parseFloat(newPrice) || 0;
    if (price < 0) {
        showMessage('价格不能为负数', 'error');
        return;
    }
    
    const productInDb = productDatabase.find(p => p.name === productName);
    if (productInDb) {
        if (isExternal) {
            productInDb.externalPrice = price;
        } else {
            productInDb.regularPrice = price;
        }
        saveProducts();
        
        showMessage(`产品 "${productName}" 的${isExternal ? '外采' : '常规'}价格已更新为 ¥${price.toFixed(2)}`, 'success');
        applyFilters();
    }
}

// 初始化
document.addEventListener('DOMContentLoaded', async function() {
    // 加载数据
    await loadStores();
    await loadProducts();
    
    // 默认选择锦绣账号
    selectAccountType('jinxiu');
    
    // 添加点击外部关闭自动补全的事件
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.autocomplete-container')) {
            document.querySelectorAll('.autocomplete-results').forEach(el => {
                el.classList.add('d-none');
            });
        }
    });
});