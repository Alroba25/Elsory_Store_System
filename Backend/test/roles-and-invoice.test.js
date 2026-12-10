const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const User = require("../src/models/user.model");
const Product = require("../src/models/products.model");
const Purchase = require("../src/models/purchase.model");
const Sale = require("../src/models/sales.model");
const { authorize } = require("../src/middleware/auth");
const { createSale } = require("../src/controllers/sales.controllers");
const {
  registerPurchasedAccessory,
} = require("../src/controllers/purchase.controllers");
const {
  computeSalesProfitReport,
} = require("../src/controllers/reports.controllers");
const {
  translateMessageToArabic,
} = require("../src/middleware/arabic-response.middleware");

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test("User model supports new roles and preserves existing roles", async () => {
  const roles = [
    "owner",
    "purchasing_manager",
    "cashier",
    "iphone_accessories_manager",
    "android_accessories_manager",
    "phone_seller",
    "maintenance_seller",
    "general",
  ];

  for (const role of roles) {
    const u = new User({
      name: `Test ${role}`,
      email: `${role}@elsory.test`,
      password: "Password123!",
      role,
    });
    await u.validate();
    assert.equal(u.role, role);
  }

  // Legacy accessories_seller role is removed and rejected
  const legacyRemoved = new User({
    name: "Legacy Accessories Seller",
    email: "legacy_acc@elsory.test",
    password: "Password123!",
    role: "accessories_seller",
  });
  await assert.rejects(() => legacyRemoved.validate());

  const invalid = new User({
    name: "Bad Role",
    email: "bad@elsory.test",
    password: "Password123!",
    role: "nonexistent_role",
  });
  await assert.rejects(() => invalid.validate());
});

test("Product model supports optional accessoryCategory (iphone/android) with backward compatibility", async () => {
  const iphoneAcc = new Product({
    name: "MagSafe Case",
    type: "accessory",
    accessoryCategory: "iphone",
    brand: "Apple",
    sellingPrice: 500,
    storeQuantity: 10,
  });
  await iphoneAcc.validate();
  assert.equal(iphoneAcc.accessoryCategory, "iphone");

  const androidAcc = new Product({
    name: "Type-C 45W Charger",
    type: "accessory",
    accessoryCategory: "android",
    brand: "Samsung",
    sellingPrice: 900,
    storeQuantity: 8,
  });
  await androidAcc.validate();
  assert.equal(androidAcc.accessoryCategory, "android");

  // Backward compatibility: older accessory without accessoryCategory remains valid
  const legacyAcc = new Product({
    name: "Legacy Cable",
    type: "accessory",
    brand: "Anker",
    sellingPrice: 300,
    storeQuantity: 5,
  });
  await legacyAcc.validate();
  assert.equal(legacyAcc.accessoryCategory, undefined);

  // Invalid category rejected
  const badCat = new Product({
    name: "Bad Category",
    type: "accessory",
    accessoryCategory: "windows",
    brand: "Generic",
    sellingPrice: 100,
    storeQuantity: 2,
  });
  await assert.rejects(() => badCat.validate());
});

test("Sale model stores invoiceNotes and remains backward-compatible with old invoices", async () => {
  const baseSale = {
    invoiceNumber: "INV-TEST-001",
    customerName: "أحمد علي",
    customerPhone: "01012345678",
    cashier: new mongoose.Types.ObjectId(),
    cashierName: "حازم",
    items: [
      {
        product: new mongoose.Types.ObjectId(),
        productName: "شاحن 20W",
        productType: "accessory",
        accessoryCategory: "iphone",
        brand: "Apple",
        quantity: 1,
        unitPrice: 1000,
      },
    ],
    payments: [{ method: "cash", amount: 1000 }],
  };

  // New invoice with invoiceNotes
  const withNotes = new Sale({
    ...baseSale,
    invoiceNotes: "ضمان 14 يوم استبدال ضد عيوب الصناعة",
  });
  await withNotes.validate();
  assert.equal(withNotes.invoiceNotes, "ضمان 14 يوم استبدال ضد عيوب الصناعة");

  // Old invoice without invoiceNotes still validates cleanly (default "")
  const legacySale = new Sale(baseSale);
  await legacySale.validate();
  assert.equal(legacySale.invoiceNotes, "");
});

test("createSale strictly rejects missing customerName, customerPhone, or invoiceNotes", async () => {
  const validItem = {
    product: new mongoose.Types.ObjectId().toString(),
    quantity: 1,
  };
  const cashierUser = {
    _id: new mongoose.Types.ObjectId(),
    name: "Cashier Test",
    role: "cashier",
  };

  // 1. Missing customerName
  const res1 = createMockRes();
  await createSale(
    {
      user: cashierUser,
      headers: {},
      body: {
        customerName: " ",
        customerPhone: "01012345678",
        invoiceNotes: "ملاحظة اختبار",
        items: [validItem],
        payments: [{ method: "cash", amount: 100 }],
      },
    },
    res1,
  );
  assert.equal(res1.statusCode, 400);
  assert.match(res1.body.message, /Customer name is required/i);
  assert.equal(
    translateMessageToArabic(res1.body.message),
    "اسم العميل مطلوب (من حرفين إلى 100 حرف)",
  );

  // 2. Missing / invalid customerPhone
  const res2 = createMockRes();
  await createSale(
    {
      user: cashierUser,
      headers: {},
      body: {
        customerName: "أحمد محمد",
        customerPhone: "123",
        invoiceNotes: "ملاحظة اختبار",
        items: [validItem],
        payments: [{ method: "cash", amount: 100 }],
      },
    },
    res2,
  );
  assert.equal(res2.statusCode, 400);
  assert.match(res2.body.message, /customer phone/i);
  assert.equal(
    translateMessageToArabic(res2.body.message),
    "رقم هاتف العميل مطلوب وبصيغة صحيحة",
  );

  // 3. Missing invoiceNotes
  const res3 = createMockRes();
  await createSale(
    {
      user: cashierUser,
      headers: {},
      body: {
        customerName: "أحمد محمد",
        customerPhone: "01012345678",
        invoiceNotes: "   ",
        items: [validItem],
        payments: [{ method: "cash", amount: 100 }],
      },
    },
    res3,
  );
  assert.equal(res3.statusCode, 400);
  assert.match(res3.body.message, /Invoice notes are required/i);
  assert.equal(
    translateMessageToArabic(res3.body.message),
    "ملاحظات الفاتورة مطلوبة ولا يمكن تركها فارغة",
  );
});

test("RBAC authorize middleware enforces strict role isolation", () => {
  const runAuth = (allowedRoles, userRole) => {
    let calledNext = false;
    const res = createMockRes();
    authorize(...allowedRoles)(
      { user: { _id: "u1", role: userRole } },
      res,
      () => {
        calledNext = true;
      },
    );
    return { calledNext, statusCode: res.statusCode };
  };

  // Purchasing Manager: allowed on purchasing/suppliers/products, blocked on Owner-only settings
  assert.equal(runAuth(["owner", "purchasing_manager"], "purchasing_manager").calledNext, true);
  assert.equal(runAuth(["owner"], "purchasing_manager").statusCode, 403);

  // iPhone Accessories Manager: allowed on iPhone dashboard ONLY, blocked on Android & Owner routes
  assert.equal(
    runAuth(["owner", "iphone_accessories_manager"], "iphone_accessories_manager").calledNext,
    true,
  );
  assert.equal(
    runAuth(["owner", "android_accessories_manager"], "iphone_accessories_manager").statusCode,
    403,
  );
  assert.equal(runAuth(["owner"], "iphone_accessories_manager").statusCode, 403);

  // Android Accessories Manager: allowed on Android dashboard ONLY, blocked on iPhone & Owner routes
  assert.equal(
    runAuth(["owner", "android_accessories_manager"], "android_accessories_manager").calledNext,
    true,
  );
  assert.equal(
    runAuth(["owner", "iphone_accessories_manager"], "android_accessories_manager").statusCode,
    403,
  );
  assert.equal(runAuth(["owner"], "android_accessories_manager").statusCode, 403);

  // Owner retains full access everywhere
  assert.equal(runAuth(["owner", "purchasing_manager"], "owner").calledNext, true);
  assert.equal(runAuth(["owner", "iphone_accessories_manager"], "owner").calledNext, true);
  assert.equal(runAuth(["owner", "android_accessories_manager"], "owner").calledNext, true);
  assert.equal(runAuth(["owner"], "owner").calledNext, true);
});

test("Purchase model supports accessoryCategory (iphone/android) on accessory items and clears it on non-accessories", async () => {
  const basePurchase = {
    supplier: new mongoose.Types.ObjectId(),
    createdBy: new mongoose.Types.ObjectId(),
  };

  const validPurchase = new Purchase({
    ...basePurchase,
    items: [
      {
        productName: "MagSafe Case",
        brand: "Apple",
        productType: "accessory",
        accessoryCategory: "iphone",
        quantity: 5,
        purchasePrice: 200,
      },
      {
        productName: "Type-C Cable",
        brand: "Anker",
        productType: "accessory",
        accessoryCategory: "android",
        quantity: 10,
        purchasePrice: 100,
      },
      {
        productName: "iPhone 15",
        brand: "Apple",
        productType: "phone",
        accessoryCategory: "iphone",
        quantity: 1,
        purchasePrice: 30000,
      },
    ],
  });

  await validPurchase.validate();
  assert.equal(validPurchase.items[0].accessoryCategory, "iphone");
  assert.equal(validPurchase.items[1].accessoryCategory, "android");
  assert.equal(validPurchase.items[2].accessoryCategory, undefined);

  const invalidCategoryPurchase = new Purchase({
    ...basePurchase,
    items: [
      {
        productName: "Bad Accessory",
        brand: "Generic",
        productType: "accessory",
        accessoryCategory: "windows",
        quantity: 2,
        purchasePrice: 50,
      },
    ],
  });
  await assert.rejects(() => invalidCategoryPurchase.validate());
});

test("registerPurchasedAccessory rejects invalid accessoryCategory", async () => {
  const res = createMockRes();
  await registerPurchasedAccessory(
    {
      params: {
        purchaseId: new mongoose.Types.ObjectId().toString(),
        itemId: new mongoose.Types.ObjectId().toString(),
      },
      headers: {},
      user: { _id: new mongoose.Types.ObjectId(), role: "purchasing_manager" },
      body: {
        sellingPrice: 150,
        accessoryCategory: "windows",
      },
    },
    res,
  );
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, "Accessory category must be iphone or android");
});

test("computeSalesProfitReport deducts cost and discounts, excludes gifts, and accounts for returns across all product types", () => {
  const report = computeSalesProfitReport([
    // 1. Phone sold with discount
    {
      productId: "p1",
      productName: "iPhone 15 Pro",
      productType: "phone",
      brand: "Apple",
      quantity: 1,
      returnedQuantity: 0,
      unitPrice: 50000,
      unitCost: 42000,
      discountAmount: 1000,
      isGift: false,
      saleIsGift: false,
    },
    // 2. Accessories sold (3 units, 1 returned -> 2 effective units, pro-rated discount)
    {
      productId: "p2",
      productName: "Anker 20W Charger",
      productType: "accessory",
      brand: "Anker",
      quantity: 3,
      returnedQuantity: 1,
      unitPrice: 500,
      productCostPrice: 300, // legacy fallback (no unitCost)
      discountAmount: 150, // 50 per unit -> 100 for 2 effective units
      isGift: false,
      saleIsGift: false,
    },
    // 3. Maintenance item sold
    {
      productId: "p3",
      productName: "Screen Replacement",
      productType: "maintenance",
      brand: "OEM",
      quantity: 2,
      returnedQuantity: 0,
      unitPrice: 1500,
      unitCost: 900,
      discountAmount: 0,
      isGift: false,
      saleIsGift: false,
    },
    // 4. Gift item (MUST NOT be counted in sales, cost, or net profit)
    {
      productId: "p4",
      productName: "Free Screen Protector",
      productType: "accessory",
      brand: "Generic",
      quantity: 2,
      returnedQuantity: 0,
      unitPrice: 200,
      unitCost: 50,
      discountAmount: 400,
      isGift: true,
      saleIsGift: false,
    },
  ]);

  // Effective sold units: 1 phone + 2 accessories + 2 maintenance = 5
  assert.equal(report.totalSoldUnits, 5);
  assert.equal(report.totalGiftUnits, 2);

  // Gross: 50000 + 1000 + 3000 = 54000
  assert.equal(report.grossSalesExcludingGifts, 54000);
  // Discounts: 1000 + 100 + 0 = 1100
  assert.equal(report.discountsExcludingGifts, 1100);
  // Net sales: 54000 - 1100 = 52900
  assert.equal(report.netSalesExcludingGifts, 52900);
  // Cost: 42000 + 600 + 1800 = 44400
  assert.equal(report.totalCostOfGoodsSold, 44400);
  // Net profit: 52900 - 44400 = 8500
  assert.equal(report.netProfit, 8500);

  const phoneBucket = report.byType.find((t) => t.productType === "phone");
  const accBucket = report.byType.find((t) => t.productType === "accessory");
  const maintBucket = report.byType.find((t) => t.productType === "maintenance");

  assert.equal(phoneBucket.netProfit, 7000); // 50000 - 1000 - 42000
  assert.equal(accBucket.netProfit, 300); // 1000 - 100 - 600 (gift excluded)
  assert.equal(accBucket.giftUnits, 2);
  assert.equal(maintBucket.netProfit, 1200); // 3000 - 1800
});
