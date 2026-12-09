const Product = require("../models/products.model");
const Purchase = require("../models/purchases.model");
const Supplier = require("../models/supplier.model");
const Sale = require("../models/sales.model");

const regexSpecialCharacters = new Set(Array.from(".*+?^$()|[]{}\\"));
const escapeRegex = (value) =>
  Array.from(value)
    .map((character) =>
      regexSpecialCharacters.has(character) ? "\\" + character : character,
    )
    .join("");

/**
 * Real-data dashboard overview for Purchasing Manager (and Owner).
 */
const getPurchasingDashboard = async (req, res) => {
  try {
    const [
      purchasesAgg,
      totalSuppliers,
      activeSuppliers,
      recentPurchases,
      recentProducts,
      recentSuppliers,
      inventoryAgg,
    ] = await Promise.all([
      Purchase.aggregate([
        {
          $group: {
            _id: null,
            totalPurchasesCount: { $sum: 1 },
            totalPurchasesValue: { $sum: "$totalAmount" },
            totalPaidAmount: { $sum: "$paidAmount" },
            totalRemainingAmount: { $sum: "$remainingAmount" },
            completedCount: {
              $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
            },
            draftCount: {
              $sum: { $cond: [{ $eq: ["$status", "draft"] }, 1, 0] },
            },
            cancelledCount: {
              $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
            },
          },
        },
      ]),
      Supplier.countDocuments({}),
      Supplier.countDocuments({ isActive: true }),
      Purchase.find({})
        .populate("supplier", "name phone")
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      Product.find({ isActive: true })
        .sort({ createdAt: -1 })
        .limit(8)
        .select(
          "name type accessoryCategory brand model sellingPrice costPrice storeQuantity warehouseQuantity createdAt",
        )
        .lean(),
      Supplier.find({ isActive: true })
        .sort({ createdAt: -1 })
        .limit(6)
        .select("name phone email address isActive createdAt")
        .lean(),
      Product.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: null,
            totalActiveProducts: { $sum: 1 },
            totalStoreUnits: { $sum: "$storeQuantity" },
            totalWarehouseUnits: { $sum: "$warehouseQuantity" },
            lowStockCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ["$type", "phone"] },
                      { $lte: [{ $add: ["$storeQuantity", "$warehouseQuantity"] }, 5] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
    ]);

    const pStats = purchasesAgg[0] || {
      totalPurchasesCount: 0,
      totalPurchasesValue: 0,
      totalPaidAmount: 0,
      totalRemainingAmount: 0,
      completedCount: 0,
      draftCount: 0,
      cancelledCount: 0,
    };
    const invStats = inventoryAgg[0] || {
      totalActiveProducts: 0,
      totalStoreUnits: 0,
      totalWarehouseUnits: 0,
      lowStockCount: 0,
    };

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalPurchasesCount: pStats.totalPurchasesCount,
          totalPurchasesValue: Number((pStats.totalPurchasesValue || 0).toFixed(2)),
          totalPaidAmount: Number((pStats.totalPaidAmount || 0).toFixed(2)),
          totalRemainingAmount: Number((pStats.totalRemainingAmount || 0).toFixed(2)),
          completedPurchasesCount: pStats.completedCount,
          draftPurchasesCount: pStats.draftCount,
          cancelledPurchasesCount: pStats.cancelledCount,
          totalSuppliers,
          activeSuppliers,
          totalActiveProducts: invStats.totalActiveProducts,
          totalStoreUnits: invStats.totalStoreUnits,
          totalWarehouseUnits: invStats.totalWarehouseUnits,
          lowStockCount: invStats.lowStockCount,
        },
        recentPurchases,
        recentProducts,
        suppliersOverview: recentSuppliers,
      },
    });
  } catch (error) {
    console.error("Purchasing Dashboard Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * Factory for strictly isolated iPhone / Android Accessories Manager dashboards.
 * Every product query and sales query is hard-scoped to `type: "accessory"` + `accessoryCategory: category`.
 */
const buildCategoryAccessoriesDashboardHandler = (category) => {
  return async (req, res) => {
    try {
      const { name, brand, sort } = req.query || {};
      let page = Number.parseInt(req.query.page, 10);
      let limit = Number.parseInt(req.query.limit, 10);
      if (!Number.isInteger(page) || page < 1) page = 1;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) limit = 50;

      // Strict database-level isolation filter
      const baseProductFilter = {
        type: "accessory",
        accessoryCategory: category,
        isActive: true,
      };

      const listFilter = { ...baseProductFilter };
      if (typeof name === "string" && name.trim()) {
        listFilter.name = {
          $regex: escapeRegex(name.trim()),
          $options: "i",
        };
      }
      if (typeof brand === "string" && brand.trim()) {
        listFilter.brand = {
          $regex: escapeRegex(brand.trim()),
          $options: "i",
        };
      }

      const sortMap = {
        price_asc: { sellingPrice: 1 },
        price_desc: { sellingPrice: -1 },
        newest: { createdAt: -1 },
      };
      const sortOption = sortMap[sort] || { createdAt: -1 };

      // 1. Query category-isolated products & summary stats
      const [allCategoryProducts, filteredProducts, totalFiltered] =
        await Promise.all([
          Product.find(baseProductFilter)
            .select(
              "_id name brand model barcode sellingPrice storeQuantity warehouseQuantity notes updatedAt createdAt",
            )
            .lean(),
          Product.find(listFilter)
            .sort(sortOption)
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
          Product.countDocuments(listFilter),
        ]);

      const categoryProductIds = allCategoryProducts.map((p) => p._id);
      const categoryProductIdSet = new Set(
        categoryProductIds.map((id) => String(id)),
      );

      let totalStoreUnits = 0;
      let totalWarehouseUnits = 0;
      let totalRetailValue = 0;
      const lowStockProducts = [];

      for (const prod of allCategoryProducts) {
        const s = Number(prod.storeQuantity) || 0;
        const w = Number(prod.warehouseQuantity) || 0;
        const price = Number(prod.sellingPrice) || 0;
        totalStoreUnits += s;
        totalWarehouseUnits += w;
        totalRetailValue += (s + w) * price;
        if (s <= 5) {
          lowStockProducts.push(prod);
        }
      }

      // 2. Query sales strictly isolated to products in THIS category
      const salesMatch =
        categoryProductIds.length > 0
          ? {
              status: { $ne: "cancelled" },
              $or: [
                {
                  items: {
                    $elemMatch: {
                      productType: "accessory",
                      accessoryCategory: category,
                    },
                  },
                },
                { "items.product": { $in: categoryProductIds } },
              ],
            }
          : {
              status: { $ne: "cancelled" },
              items: {
                $elemMatch: {
                  productType: "accessory",
                  accessoryCategory: category,
                },
              },
            };

      const matchedSales = await Sale.find(salesMatch)
        .sort({ saleDate: -1 })
        .limit(50)
        .select(
          "invoiceNumber customerName cashierName paymentStatus saleDate items",
        )
        .lean();

      let totalUnitsSold = 0;
      let totalSalesRevenue = 0;
      const recentSales = [];

      for (const sale of matchedSales) {
        // Strip out any items that do NOT belong to this exact category
        const isolatedItems = (sale.items || []).filter(
          (it) =>
            it.productType === "accessory" &&
            (it.accessoryCategory === category ||
              categoryProductIdSet.has(String(it.product))),
        );
        if (isolatedItems.length === 0) continue;

        const categorySubtotal = isolatedItems.reduce(
          (sum, it) => sum + (Number(it.lineTotal) || 0),
          0,
        );
        const categoryUnits = isolatedItems.reduce(
          (sum, it) => sum + (Number(it.quantity) || 0),
          0,
        );

        totalUnitsSold += categoryUnits;
        totalSalesRevenue += categorySubtotal;

        if (recentSales.length < 12) {
          recentSales.push({
            id: sale._id,
            invoiceNumber: sale.invoiceNumber,
            customerName: sale.customerName,
            cashierName: sale.cashierName,
            paymentStatus: sale.paymentStatus,
            saleDate: sale.saleDate,
            categoryUnits,
            categoryRevenue: Number(categorySubtotal.toFixed(2)),
            items: isolatedItems,
          });
        }
      }

      return res.status(200).json({
        success: true,
        category,
        data: {
          summary: {
            totalProducts: allCategoryProducts.length,
            totalStoreUnits,
            totalWarehouseUnits,
            totalAvailableUnits: totalStoreUnits + totalWarehouseUnits,
            lowStockCount: lowStockProducts.length,
            totalRetailValue: Number(totalRetailValue.toFixed(2)),
            totalSalesCount: matchedSales.length,
            totalUnitsSold,
            totalSalesRevenue: Number(totalSalesRevenue.toFixed(2)),
          },
          lowStockProducts: lowStockProducts.slice(0, 10),
          products: filteredProducts,
          pagination: {
            currentPage: page,
            totalPages: Math.max(1, Math.ceil(totalFiltered / limit)),
            totalProducts: totalFiltered,
          },
          recentSales,
        },
      });
    } catch (error) {
      console.error(`Category Accessories Dashboard (${category}) Error:`, error);
      return res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }
  };
};

const getIphoneAccessoriesDashboard =
  buildCategoryAccessoriesDashboardHandler("iphone");
const getAndroidAccessoriesDashboard =
  buildCategoryAccessoriesDashboardHandler("android");

module.exports = {
  getPurchasingDashboard,
  getIphoneAccessoriesDashboard,
  getAndroidAccessoriesDashboard,
};
