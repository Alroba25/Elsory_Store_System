const Sale = require("../models/sales.model");
const Return = require("../models/returns.model");
const Purchase = require("../models/purchase.model");
const { getReportDateRange } = require("../utils/reportDates");

const roundMoney = (amount) => Number((Number(amount) || 0).toFixed(2));

/**
 * Computes net profit excluding gifts:
 *   netSales = max(0, unitPrice * effectiveQty - proRatedDiscount)
 *   totalCost = unitCost * effectiveQty
 *   netProfit = netSales - totalCost
 * Gifts (item.isGift or sale.isGift) are completely excluded from revenue,
 * cost, and net profit, and tracked only in giftUnits for transparency.
 */
const computeSalesProfitReport = (itemRows = []) => {
  const typeOrder = ["phone", "accessory", "maintenance"];
  const byTypeMap = new Map(
    typeOrder.map((productType) => [
      productType,
      {
        productType,
        soldUnits: 0,
        giftUnits: 0,
        grossSales: 0,
        discounts: 0,
        netSales: 0,
        totalCost: 0,
        netProfit: 0,
      },
    ]),
  );
  const byProductMap = new Map();

  let totalSoldUnits = 0;
  let totalGiftUnits = 0;
  let grossSalesExcludingGifts = 0;
  let discountsExcludingGifts = 0;
  let netSalesExcludingGifts = 0;
  let totalCostOfGoodsSold = 0;

  for (const row of itemRows) {
    const productType = typeOrder.includes(row.productType)
      ? row.productType
      : "accessory";
    const quantity = Math.max(0, Number(row.quantity) || 0);
    const returnedQuantity = Math.min(
      quantity,
      Math.max(0, Number(row.returnedQuantity) || 0),
    );
    const effectiveQuantity = Math.max(0, quantity - returnedQuantity);
    if (effectiveQuantity <= 0) continue;

    const isGift = Boolean(row.isGift || row.saleIsGift);
    const typeBucket = byTypeMap.get(productType);
    const productId = row.productId ? String(row.productId) : "";
    const productName = String(row.productName || "منتج");
    const brand = String(row.brand || "");
    const productKey = `${productId}|${productName}|${productType}|${brand}`;

    if (!byProductMap.has(productKey)) {
      byProductMap.set(productKey, {
        productId,
        productName,
        productType,
        brand,
        soldUnits: 0,
        giftUnits: 0,
        unitCost: 0,
        grossSales: 0,
        discounts: 0,
        netSales: 0,
        totalCost: 0,
        netProfit: 0,
      });
    }
    const prodBucket = byProductMap.get(productKey);

    if (isGift) {
      totalGiftUnits += effectiveQuantity;
      typeBucket.giftUnits += effectiveQuantity;
      prodBucket.giftUnits += effectiveQuantity;
      continue;
    }

    const unitPrice = Math.max(0, Number(row.unitPrice) || 0);
    const resolvedUnitCost =
      typeof row.unitCost === "number" &&
      Number.isFinite(row.unitCost) &&
      row.unitCost >= 0
        ? row.unitCost
        : Math.max(0, Number(row.productCostPrice) || 0);
    const rawDiscount = Math.max(0, Number(row.discountAmount) || 0);
    const effectiveDiscount =
      quantity > 0
        ? roundMoney((rawDiscount * effectiveQuantity) / quantity)
        : 0;

    const gross = roundMoney(unitPrice * effectiveQuantity);
    const discount = roundMoney(Math.min(gross, effectiveDiscount));
    const net = roundMoney(Math.max(0, gross - discount));
    const cost = roundMoney(resolvedUnitCost * effectiveQuantity);
    const profit = roundMoney(net - cost);

    totalSoldUnits += effectiveQuantity;
    grossSalesExcludingGifts = roundMoney(grossSalesExcludingGifts + gross);
    discountsExcludingGifts = roundMoney(discountsExcludingGifts + discount);
    netSalesExcludingGifts = roundMoney(netSalesExcludingGifts + net);
    totalCostOfGoodsSold = roundMoney(totalCostOfGoodsSold + cost);

    typeBucket.soldUnits += effectiveQuantity;
    typeBucket.grossSales = roundMoney(typeBucket.grossSales + gross);
    typeBucket.discounts = roundMoney(typeBucket.discounts + discount);
    typeBucket.netSales = roundMoney(typeBucket.netSales + net);
    typeBucket.totalCost = roundMoney(typeBucket.totalCost + cost);
    typeBucket.netProfit = roundMoney(typeBucket.netProfit + profit);

    prodBucket.soldUnits += effectiveQuantity;
    prodBucket.grossSales = roundMoney(prodBucket.grossSales + gross);
    prodBucket.discounts = roundMoney(prodBucket.discounts + discount);
    prodBucket.netSales = roundMoney(prodBucket.netSales + net);
    prodBucket.totalCost = roundMoney(prodBucket.totalCost + cost);
    prodBucket.netProfit = roundMoney(prodBucket.netProfit + profit);
    prodBucket.unitCost =
      prodBucket.soldUnits > 0
        ? roundMoney(prodBucket.totalCost / prodBucket.soldUnits)
        : 0;
  }

  const netProfit = roundMoney(netSalesExcludingGifts - totalCostOfGoodsSold);
  const profitMarginPercent =
    netSalesExcludingGifts > 0
      ? roundMoney((netProfit / netSalesExcludingGifts) * 100)
      : 0;

  const byProduct = Array.from(byProductMap.values())
    .filter((p) => p.soldUnits > 0 || p.giftUnits > 0)
    .sort((a, b) => b.netProfit - a.netProfit || b.soldUnits - a.soldUnits);

  return {
    totalSoldUnits,
    totalGiftUnits,
    grossSalesExcludingGifts,
    discountsExcludingGifts,
    netSalesExcludingGifts,
    totalCostOfGoodsSold,
    netProfit,
    profitMarginPercent,
    byType: typeOrder.map((t) => byTypeMap.get(t)),
    byProduct,
  };
};

const invalidDateRange = (res) =>
  res.status(400).json({
    success: false,
    message: "Dates must be valid YYYY-MM-DD values and from must not be after to",
  });

const getRangeOrRespond = (from, to, res) => {
  if (!from || !to) {
    res.status(400).json({
      success: false,
      message: "Start date and end date are required",
    });
    return null;
  }

  const range = getReportDateRange(from, to);
  if (!range) {
    invalidDateRange(res);
    return null;
  }
  return range;
};

const getSalesReport = async (req, res) => {
  try {
    const { from, to } = req.query;
    const range = getRangeOrRespond(from, to, res);
    if (!range) return;

    const saleFilter = {
      status: "completed",
      saleDate: { $gte: range.start, $lt: range.endExclusive },
    };
    const returnFilter = {
      status: "completed",
      returnDate: { $gte: range.start, $lt: range.endExclusive },
    };

    const [
      sales,
      returns,
      refunds,
      dailySalesRows,
      dailyReturnsRows,
      dailyRefundsRows,
      salesByMethodRows,
      refundsByMethodRows,
      soldItemsForProfitRows,
    ] = await Promise.all([
      Sale.aggregate([
        { $match: saleFilter },
        {
          $group: {
            _id: null,
            totalInvoices: { $sum: 1 },
            grossSales: { $sum: { $ifNull: ["$totalAmount", 0] } },
            totalDiscounts: { $sum: { $ifNull: ["$discountAmount", 0] } },
            netSales: { $sum: { $ifNull: ["$finalAmount", 0] } },
            collectedAmount: { $sum: { $ifNull: ["$paidAmount", 0] } },
            outstandingAmount: {
              $sum: {
                $max: [
                  0,
                  {
                    $subtract: [
                      { $ifNull: ["$finalAmount", 0] },
                      { $ifNull: ["$paidAmount", 0] },
                    ],
                  },
                ],
              },
            },
            currentOutstandingAmount: {
              $sum: { $ifNull: ["$remainingAmount", 0] },
            },
            giftInvoices: {
              $sum: { $cond: ["$isGift", 1, 0] },
            },
            fullyPaidInvoices: {
              $sum: {
                $cond: [
                  {
                    $gte: [
                      { $ifNull: ["$paidAmount", 0] },
                      { $ifNull: ["$finalAmount", 0] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            partiallyPaidInvoices: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gt: [{ $ifNull: ["$paidAmount", 0] }, 0] },
                      {
                        $lt: [
                          { $ifNull: ["$paidAmount", 0] },
                          { $ifNull: ["$finalAmount", 0] },
                        ],
                      },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            unpaidInvoices: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: [{ $ifNull: ["$paidAmount", 0] }, 0] },
                      { $gt: [{ $ifNull: ["$finalAmount", 0] }, 0] },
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
      Return.aggregate([
        { $match: returnFilter },
        {
          $group: {
            _id: null,
            totalReturns: { $sum: 1 },
            totalReturnedAmount: {
              $sum: { $ifNull: ["$totalRefundAmount", 0] },
            },
            pendingRefundAmount: {
              $sum: { $ifNull: ["$refundRemainingAmount", 0] },
            },
            totalReturnedItems: {
              $sum: {
                $reduce: {
                  input: { $ifNull: ["$items", []] },
                  initialValue: 0,
                  in: { $add: ["$$value", "$$this.quantity"] },
                },
              },
            },
          },
        },
      ]),
      Return.aggregate([
        { $match: { status: "completed" } },
        { $unwind: "$refundPayments" },
        {
          $match: {
            "refundPayments.refundedAt": {
              $gte: range.start,
              $lt: range.endExclusive,
            },
          },
        },
        {
          $group: {
            _id: null,
            actualRefundedAmount: { $sum: "$refundPayments.amount" },
          },
        },
      ]),
      Sale.aggregate([
        { $match: saleFilter },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$saleDate",
                timezone: range.timeZone,
              },
            },
            invoicesCount: { $sum: 1 },
            grossSales: { $sum: { $ifNull: ["$totalAmount", 0] } },
            discounts: { $sum: { $ifNull: ["$discountAmount", 0] } },
            netSales: { $sum: { $ifNull: ["$finalAmount", 0] } },
            collectedAmount: { $sum: { $ifNull: ["$paidAmount", 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Return.aggregate([
        { $match: returnFilter },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$returnDate",
                timezone: range.timeZone,
              },
            },
            returnsCount: { $sum: 1 },
            returnedAmount: { $sum: { $ifNull: ["$totalRefundAmount", 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Return.aggregate([
        { $match: { status: "completed" } },
        { $unwind: "$refundPayments" },
        {
          $match: {
            "refundPayments.refundedAt": {
              $gte: range.start,
              $lt: range.endExclusive,
            },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$refundPayments.refundedAt",
                timezone: range.timeZone,
              },
            },
            refundedAmount: { $sum: "$refundPayments.amount" },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Sale.aggregate([
        { $match: saleFilter },
        { $unwind: "$payments" },
        {
          $group: {
            _id: "$payments.method",
            collected: { $sum: { $ifNull: ["$payments.amount", 0] } },
          },
        },
      ]),
      Return.aggregate([
        { $match: { status: "completed" } },
        { $unwind: "$refundPayments" },
        {
          $match: {
            "refundPayments.refundedAt": {
              $gte: range.start,
              $lt: range.endExclusive,
            },
          },
        },
        {
          $group: {
            _id: "$refundPayments.method",
            refunded: { $sum: { $ifNull: ["$refundPayments.amount", 0] } },
          },
        },
      ]),
      Sale.aggregate([
        { $match: saleFilter },
        { $unwind: "$items" },
        {
          $lookup: {
            from: "products",
            localField: "items.product",
            foreignField: "_id",
            pipeline: [{ $project: { costPrice: 1 } }],
            as: "productDoc",
          },
        },
        {
          $project: {
            saleIsGift: { $ifNull: ["$isGift", false] },
            productId: "$items.product",
            productName: "$items.productName",
            productType: "$items.productType",
            brand: { $ifNull: ["$items.brand", ""] },
            quantity: { $ifNull: ["$items.quantity", 0] },
            returnedQuantity: { $ifNull: ["$items.returnedQuantity", 0] },
            unitPrice: { $ifNull: ["$items.unitPrice", 0] },
            unitCost: "$items.unitCost",
            productCostPrice: {
              $ifNull: [{ $arrayElemAt: ["$productDoc.costPrice", 0] }, 0],
            },
            discountAmount: { $ifNull: ["$items.discountAmount", 0] },
            isGift: { $ifNull: ["$items.isGift", false] },
          },
        },
      ]),
    ]);

    const salesData = sales[0] || {
      totalInvoices: 0,
      grossSales: 0,
      totalDiscounts: 0,
      netSales: 0,
      collectedAmount: 0,
      outstandingAmount: 0,
      currentOutstandingAmount: 0,
      giftInvoices: 0,
      fullyPaidInvoices: 0,
      partiallyPaidInvoices: 0,
      unpaidInvoices: 0,
    };
    const returnsData = returns[0] || {
      totalReturns: 0,
      totalReturnedAmount: 0,
      pendingRefundAmount: 0,
      totalReturnedItems: 0,
    };
    const refundsData = refunds[0] || { actualRefundedAmount: 0 };

    const timelineMap = new Map();
    const ensureBucket = (dateKey) => {
      if (!timelineMap.has(dateKey)) {
        timelineMap.set(dateKey, {
          date: dateKey,
          invoicesCount: 0,
          grossSales: 0,
          discounts: 0,
          netSales: 0,
          collectedAmount: 0,
          returnsCount: 0,
          returnedAmount: 0,
          refundedAmount: 0,
          netSalesAfterReturns: 0,
          netCashFlow: 0,
        });
      }
      return timelineMap.get(dateKey);
    };

    for (const row of dailySalesRows) {
      if (!row._id) continue;
      const bucket = ensureBucket(row._id);
      bucket.invoicesCount = row.invoicesCount || 0;
      bucket.grossSales = row.grossSales || 0;
      bucket.discounts = row.discounts || 0;
      bucket.netSales = row.netSales || 0;
      bucket.collectedAmount = row.collectedAmount || 0;
    }

    for (const row of dailyReturnsRows) {
      if (!row._id) continue;
      const bucket = ensureBucket(row._id);
      bucket.returnsCount = row.returnsCount || 0;
      bucket.returnedAmount = row.returnedAmount || 0;
    }

    for (const row of dailyRefundsRows) {
      if (!row._id) continue;
      const bucket = ensureBucket(row._id);
      bucket.refundedAmount = row.refundedAmount || 0;
    }

    const timeline = Array.from(timelineMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((entry) => ({
        ...entry,
        netSalesAfterReturns: entry.netSales - entry.returnedAmount,
        netCashFlow: entry.collectedAmount - entry.refundedAmount,
      }));

    const paymentMethods = {
      cash: { collected: 0, refunded: 0, net: 0 },
      visa: { collected: 0, refunded: 0, net: 0 },
      instapay: { collected: 0, refunded: 0, net: 0 },
      wallet: { collected: 0, refunded: 0, net: 0 },
    };

    for (const row of salesByMethodRows) {
      if (row._id && paymentMethods[row._id]) {
        paymentMethods[row._id].collected = Number(
          (row.collected || 0).toFixed(2),
        );
      }
    }
    for (const row of refundsByMethodRows) {
      if (row._id && paymentMethods[row._id]) {
        paymentMethods[row._id].refunded = Number(
          (row.refunded || 0).toFixed(2),
        );
      }
    }
    for (const methodKey of Object.keys(paymentMethods)) {
      paymentMethods[methodKey].net = Number(
        (
          paymentMethods[methodKey].collected -
          paymentMethods[methodKey].refunded
        ).toFixed(2),
      );
    }

    const profit = computeSalesProfitReport(soldItemsForProfitRows);

    return res.status(200).json({
      success: true,
      period: {
        from,
        to,
        timeZone: range.timeZone,
        basis:
          "Sales use saleDate, returned merchandise uses returnDate, and cash refunds use refundedAt",
      },
      report: {
        sales: {
          totalInvoices: salesData.totalInvoices,
          grossSales: salesData.grossSales,
          totalDiscounts: salesData.totalDiscounts,
          netSales: salesData.netSales,
          collectedAmount: salesData.collectedAmount,
          outstandingAmount: salesData.outstandingAmount,
          currentOutstandingAmount: salesData.currentOutstandingAmount,
        },
        paymentStatistics: {
          fullyPaidInvoices: salesData.fullyPaidInvoices,
          partiallyPaidInvoices: salesData.partiallyPaidInvoices,
          unpaidInvoices: salesData.unpaidInvoices,
          giftInvoices: salesData.giftInvoices,
        },
        returns: {
          totalReturns: returnsData.totalReturns,
          totalReturnedItems: returnsData.totalReturnedItems,
          totalReturnedAmount: returnsData.totalReturnedAmount,
          actualRefundedAmount: refundsData.actualRefundedAmount,
          pendingRefundAmount: returnsData.pendingRefundAmount,
        },
        netSalesAfterReturns:
          salesData.netSales - returnsData.totalReturnedAmount,
        netCashFlow:
          salesData.collectedAmount - refundsData.actualRefundedAmount,
        profit,
        paymentMethods,
        timeline,
      },
    });
  } catch (error) {
    console.error("Sales Report Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const getPurchasesReport = async (req, res) => {
  try {
    const { from, to } = req.query;
    const range = getRangeOrRespond(from, to, res);
    if (!range) return;

    const matchStage = {
      createdAt: { $gte: range.start, $lt: range.endExclusive },
    };

    const [purchases, dailyPurchasesRows] = await Promise.all([
      Purchase.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalInvoices: { $sum: 1 },
            cancelled: {
              $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
            },
            completed: {
              $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
            },
            draft: {
              $sum: { $cond: [{ $eq: ["$status", "draft"] }, 1, 0] },
            },
            totalPurchases: {
              $sum: {
                $cond: [
                  { $ne: ["$status", "cancelled"] },
                  { $ifNull: ["$totalAmount", 0] },
                  0,
                ],
              },
            },
            totalPaid: {
              $sum: {
                $cond: [
                  { $ne: ["$status", "cancelled"] },
                  { $ifNull: ["$paidAmount", 0] },
                  0,
                ],
              },
            },
            totalRemaining: {
              $sum: {
                $cond: [
                  { $ne: ["$status", "cancelled"] },
                  { $ifNull: ["$remainingAmount", 0] },
                  0,
                ],
              },
            },
            fullyPaid: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ["$status", "cancelled"] },
                      { $eq: ["$paymentStatus", "paid"] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            partiallyPaid: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ["$status", "cancelled"] },
                      { $eq: ["$paymentStatus", "partially_paid"] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            unpaid: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ["$status", "cancelled"] },
                      { $eq: ["$paymentStatus", "unpaid"] },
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
      Purchase.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: range.timeZone,
              },
            },
            invoicesCount: { $sum: 1 },
            completedCount: {
              $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
            },
            draftCount: {
              $sum: { $cond: [{ $eq: ["$status", "draft"] }, 1, 0] },
            },
            cancelledCount: {
              $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
            },
            totalPurchases: {
              $sum: {
                $cond: [
                  { $ne: ["$status", "cancelled"] },
                  { $ifNull: ["$totalAmount", 0] },
                  0,
                ],
              },
            },
            totalPaid: {
              $sum: {
                $cond: [
                  { $ne: ["$status", "cancelled"] },
                  { $ifNull: ["$paidAmount", 0] },
                  0,
                ],
              },
            },
            totalRemaining: {
              $sum: {
                $cond: [
                  { $ne: ["$status", "cancelled"] },
                  { $ifNull: ["$remainingAmount", 0] },
                  0,
                ],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const data = purchases[0] || {
      totalInvoices: 0,
      totalPurchases: 0,
      totalPaid: 0,
      totalRemaining: 0,
      fullyPaid: 0,
      partiallyPaid: 0,
      unpaid: 0,
      completed: 0,
      draft: 0,
      cancelled: 0,
    };

    const timeline = dailyPurchasesRows
      .filter((row) => Boolean(row._id))
      .map((row) => ({
        date: row._id,
        invoicesCount: row.invoicesCount || 0,
        completedCount: row.completedCount || 0,
        draftCount: row.draftCount || 0,
        cancelledCount: row.cancelledCount || 0,
        totalPurchases: row.totalPurchases || 0,
        totalPaid: row.totalPaid || 0,
        totalRemaining: row.totalRemaining || 0,
      }));

    const profit = computeSalesProfitReport(soldItemsForProfitRows);

    return res.status(200).json({
      success: true,
      period: { from, to, timeZone: range.timeZone },
      report: {
        ...data,
        timeline,
      },
    });
  } catch (error) {
    console.error("Purchases Report Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const getReturnsReport = async (req, res) => {
  try {
    const { from, to } = req.query;
    const range = getRangeOrRespond(from, to, res);
    if (!range) return;

    const dateFilter = {
      status: "completed",
      returnDate: { $gte: range.start, $lt: range.endExclusive },
    };

    const [
      returns,
      totalReturns,
      money,
      refundPayments,
      dailyReturnItemsRows,
      dailyReturnsMoneyRows,
      dailyRefundPaymentsRows,
    ] = await Promise.all([
      Return.aggregate([
        { $match: dateFilter },
        { $unwind: "$items" },
        {
          $group: {
            _id: null,
            totalReturnItems: { $sum: "$items.quantity" },
            totalReturnedMerchandiseAmount: {
              $sum: "$items.refundAmount",
            },
            phonesReturned: {
              $sum: {
                $cond: [
                  { $eq: ["$items.productType", "phone"] },
                  "$items.quantity",
                  0,
                ],
              },
            },
            accessoriesReturned: {
              $sum: {
                $cond: [
                  { $eq: ["$items.productType", "accessory"] },
                  "$items.quantity",
                  0,
                ],
              },
            },
          },
        },
      ]),
      Return.countDocuments(dateFilter),
      Return.aggregate([
        { $match: dateFilter },
        {
          $group: {
            _id: null,
            pendingRefundAmount: {
              $sum: { $ifNull: ["$refundRemainingAmount", 0] },
            },
            refundDue: { $sum: { $ifNull: ["$refundDue", 0] } },
          },
        },
      ]),
      Return.aggregate([
        { $match: { status: "completed" } },
        { $unwind: "$refundPayments" },
        {
          $match: {
            "refundPayments.refundedAt": {
              $gte: range.start,
              $lt: range.endExclusive,
            },
          },
        },
        {
          $group: {
            _id: null,
            actualRefundedAmount: { $sum: "$refundPayments.amount" },
          },
        },
      ]),
      Return.aggregate([
        { $match: dateFilter },
        { $unwind: "$items" },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$returnDate",
                timezone: range.timeZone,
              },
            },
            returnedItemsCount: { $sum: "$items.quantity" },
            returnedMerchandiseAmount: { $sum: "$items.refundAmount" },
            phonesReturned: {
              $sum: {
                $cond: [
                  { $eq: ["$items.productType", "phone"] },
                  "$items.quantity",
                  0,
                ],
              },
            },
            accessoriesReturned: {
              $sum: {
                $cond: [
                  { $eq: ["$items.productType", "accessory"] },
                  "$items.quantity",
                  0,
                ],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Return.aggregate([
        { $match: dateFilter },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$returnDate",
                timezone: range.timeZone,
              },
            },
            returnsCount: { $sum: 1 },
            pendingRefundAmount: {
              $sum: { $ifNull: ["$refundRemainingAmount", 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Return.aggregate([
        { $match: { status: "completed" } },
        { $unwind: "$refundPayments" },
        {
          $match: {
            "refundPayments.refundedAt": {
              $gte: range.start,
              $lt: range.endExclusive,
            },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$refundPayments.refundedAt",
                timezone: range.timeZone,
              },
            },
            actualRefundedAmount: { $sum: "$refundPayments.amount" },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const itemData = returns[0] || {
      totalReturnItems: 0,
      totalReturnedMerchandiseAmount: 0,
      phonesReturned: 0,
      accessoriesReturned: 0,
    };
    const moneyData = money[0] || {
      pendingRefundAmount: 0,
      refundDue: 0,
    };
    const refundPaymentData = refundPayments[0] || {
      actualRefundedAmount: 0,
    };

    const timelineMap = new Map();
    const ensureBucket = (dateKey) => {
      if (!timelineMap.has(dateKey)) {
        timelineMap.set(dateKey, {
          date: dateKey,
          returnsCount: 0,
          returnedItemsCount: 0,
          phonesReturned: 0,
          accessoriesReturned: 0,
          returnedMerchandiseAmount: 0,
          actualRefundedAmount: 0,
          pendingRefundAmount: 0,
        });
      }
      return timelineMap.get(dateKey);
    };

    for (const row of dailyReturnItemsRows) {
      if (!row._id) continue;
      const bucket = ensureBucket(row._id);
      bucket.returnedItemsCount = row.returnedItemsCount || 0;
      bucket.returnedMerchandiseAmount = row.returnedMerchandiseAmount || 0;
      bucket.phonesReturned = row.phonesReturned || 0;
      bucket.accessoriesReturned = row.accessoriesReturned || 0;
    }

    for (const row of dailyReturnsMoneyRows) {
      if (!row._id) continue;
      const bucket = ensureBucket(row._id);
      bucket.returnsCount = row.returnsCount || 0;
      bucket.pendingRefundAmount = row.pendingRefundAmount || 0;
    }

    for (const row of dailyRefundPaymentsRows) {
      if (!row._id) continue;
      const bucket = ensureBucket(row._id);
      bucket.actualRefundedAmount = row.actualRefundedAmount || 0;
    }

    const timeline = Array.from(timelineMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date),
    );

    const profit = computeSalesProfitReport(soldItemsForProfitRows);

    return res.status(200).json({
      success: true,
      period: {
        from,
        to,
        timeZone: range.timeZone,
        basis:
          "Returned merchandise uses returnDate; cash refunds use refundedAt",
      },
      report: {
        totalReturns,
        totalReturnItems: itemData.totalReturnItems,
        totalReturnedMerchandiseAmount: itemData.totalReturnedMerchandiseAmount,
        phonesReturned: itemData.phonesReturned,
        accessoriesReturned: itemData.accessoriesReturned,
        totalRefundAmount: itemData.totalReturnedMerchandiseAmount,
        pendingRefundAmount: moneyData.pendingRefundAmount,
        refundDue: moneyData.refundDue,
        actualRefundedAmount: refundPaymentData.actualRefundedAmount,
        timeline,
      },
    });
  } catch (error) {
    console.error("Returns Report Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

module.exports = {
  getSalesReport,
  getPurchasesReport,
  getReturnsReport,
  computeSalesProfitReport,
};
