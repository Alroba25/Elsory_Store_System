const HAS_ARABIC_REGEX = /[\u0600-\u06FF]/;

const EXACT_ARABIC_MESSAGES = {
  // General & System
  "Elsory Store API is running": "خادم السوري ستور يعمل بنجاح",
  "Elsory Store API is running 🚀": "خادم السوري ستور يعمل بنجاح 🚀",
  "Internal server error": "حدث خطأ داخلي في الخادم، يرجى المحاولة لاحقاً",
  "Server error": "حدث خطأ في الخادم، يرجى المحاولة لاحقاً",
  "Malformed JSON request body": "صيغة البيانات المرسلة غير صالحة",
  "Not allowed by CORS": "غير مسموح بالوصول من هذا النطاق",
  "Too many registration attempts. Please try again later.":
    "تم تجاوز عدد محاولات التسجيل المسموح بها، يرجى المحاولة لاحقاً",
  "Too many login attempts. Please try again later.":
    "تم تجاوز عدد محاولات تسجيل الدخول، يرجى المحاولة بعد قليل",
  "Too many password recovery attempts. Please try again later.":
    "تم تجاوز عدد محاولات استعادة كلمة المرور، يرجى المحاولة لاحقاً",

  // Auth & Users
  "Login successful": "تم تسجيل الدخول بنجاح",
  "Logout successful": "تم تسجيل الخروج بنجاح",
  "User registered successfully": "تم إنشاء الحساب بنجاح",
  "Profile updated successfully": "تم تحديث الملف الشخصي بنجاح",
  "Password changed successfully. Please login again.":
    "تم تغيير كلمة المرور بنجاح، يرجى تسجيل الدخول مرة أخرى",
  "Password reset successfully. Please login again.":
    "تم إعادة تعيين كلمة المرور بنجاح، يرجى تسجيل الدخول مرة أخرى",
  "If the account exists, reset instructions will be sent":
    "إذا كان البريد الإلكتروني مسجلاً لدينا فسيتم إرسال تعليمات استعادة كلمة المرور",
  "Password recovery is temporarily unavailable":
    "خدمة استعادة كلمة المرور غير متاحة مؤقتاً",
  "Email and password are required": "البريد الإلكتروني وكلمة المرور مطلوبان",
  "Email is required": "البريد الإلكتروني مطلوب",
  "Name, email, and password are required":
    "الاسم والبريد الإلكتروني وكلمة المرور مطلوبة",
  "Please provide a valid email": "يرجى إدخال بريد إلكتروني صالح",
  "Email already exists": "البريد الإلكتروني مستخدم بالفعل",
  "Email already registered": "البريد الإلكتروني مسجل بالفعل",
  "Email or phone number already exists":
    "البريد الإلكتروني أو رقم الهاتف مستخدم بالفعل",
  "Invalid email or password": "البريد الإلكتروني أو كلمة المرور غير صحيحة",
  "Name must be at least 3 characters": "يجب أن لا يقل الاسم عن 3 أحرف",
  "Name must be 3 to 50 characters and password must be 8 to 72 bytes":
    "الاسم يجب أن يكون بين 3 و50 حرفاً وكلمة المرور بين 8 و72 حرفاً",
  "Password must be 8 to 72 bytes": "كلمة المرور يجب أن تكون بين 8 و72 حرفاً",
  "New password must be 8 to 72 bytes":
    "كلمة المرور الجديدة يجب أن تكون بين 8 و72 حرفاً",
  "Current password and new password are required":
    "كلمة المرور الحالية والجديدة مطلوبتان",
  "Current password is incorrect": "كلمة المرور الحالية غير صحيحة",
  "New password must be different from current password":
    "كلمة المرور الجديدة يجب أن تختلف عن كلمة المرور الحالية",
  "Token and new password are required": "رمز التحقق وكلمة المرور الجديدة مطلوبان",
  "Invalid or expired reset token": "رمز استعادة كلمة المرور غير صالح أو منتهي الصلاحية",
  "Not authenticated": "يرجى تسجيل الدخول أولاً",
  "Not authorized, please login": "غير مصرح بالوصول، يرجى تسجيل الدخول",
  "Unauthorized": "غير مصرح بالوصول",
  "Invalid or expired token, please login again":
    "انتهت صلاحية الجلسة، يرجى تسجيل الدخول مرة أخرى",
  "Session is no longer valid, please login again":
    "لم تعد الجلسة صالحة، يرجى تسجيل الدخول مرة أخرى",
  "You do not have permission to access this resource":
    "ليس لديك صلاحية للوصول إلى هذا القسم",
  "Your account is disabled": "تم إيقاف حسابك، يرجى التواصل مع المالك",
  "User no longer exists": "المستخدم لم يعد موجوداً",
  "User not found": "المستخدم غير موجود",
  "Invalid user ID": "معرّف المستخدم غير صالح",
  "User role updated successfully": "تم تحديث الدور الوظيفي للمستخدم بنجاح",
  "User status updated successfully": "تم تحديث حالة حساب المستخدم بنجاح",
  "User already has this role": "المستخدم يمتلك هذا الدور بالفعل",
  "You cannot deactivate your own account": "لا يمكنك إيقاف حسابك الشخصي",
  "You cannot update your own role": "لا يمكنك تعديل دورك الوظيفي بنفسك",
  "Cannot deactivate the last active owner": "لا يمكن إيقاف آخر حساب مالك نشط",
  "Cannot remove the last active owner": "لا يمكن إزالة صلاحية آخر مالك نشط",
  "Owner update is busy; please try again":
    "تحديث بيانات المالك قيد التنفيذ، يرجى المحاولة مرة أخرى",
  "Please provide name or email to update":
    "يرجى إدخال الاسم أو البريد الإلكتروني للتحديث",
  "Please provide at least one field to update":
    "يرجى إدخال حقل واحد على الأقل للتحديث",
  "No changes detected in the provided fields": "لم يتم رصد أي تغييرات جديدة",
  "No valid fields provided for update": "لا توجد حقول صالحة للتحديث",
  "isActive must be a boolean value": "قيمة الحالة (isActive) غير صالحة",
  "Authenticated cashier information is missing":
    "بيانات الكاشير المسجّل غير مكتملة",

  // Pagination & Query
  "Invalid pagination values": "قيم التصفح (الصفحة أو العدد) غير صالحة",
  "Invalid page or limit value": "رقم الصفحة أو عدد العناصر غير صالح",
  "Limit cannot exceed 100": "الحد الأقصى للعرض هو 100 عنصر",
  "Invalid sort option": "خيار الترتيب غير صالح",
  "Search must be text up to 100 characters":
    "نص البحث يجب ألا يتجاوز 100 حرف",
  "Name and brand filters must be text up to 100 characters":
    "فلتر الاسم أو الماركة يجب ألا يتجاوز 100 حرف",
  "Prices must be valid non-negative numbers": "الأسعار يجب أن تكون أرقاماً غير سالبة",
  "minPrice cannot be greater than maxPrice":
    "الحد الأدنى للسعر لا يمكن أن يتجاوز الحد الأقصى",
  "maxQuantity must be a non-negative integer":
    "الحد الأقصى للكمية يجب أن يكون عدداً صحيحاً غير سالب",
  "Start date and end date are required": "تاريخ البداية وتاريخ النهاية مطلوبان",
  "Invalid start date": "تاريخ البداية غير صالح",
  "Invalid end date": "تاريخ النهاية غير صالح",
  "Start date must be before end date": "تاريخ البداية يجب أن يكون قبل تاريخ النهاية",
  "Dates must be valid YYYY-MM-DD values and from must not be after to":
    "يرجى إدخال تواريخ صالحة بحيث لا يكون تاريخ البداية بعد تاريخ النهاية",

  // Products & Inventory
  "Phone created successfully": "تمت إضافة الهاتف بنجاح",
  "Accessory registered successfully": "تم تسجيل الصنف في المخزون بنجاح",
  "Phone registered successfully": "تم تسجيل الهاتف في المخزون بنجاح",
  "Product updated successfully": "تم تحديث بيانات المنتج بنجاح",
  "Product deactivated successfully": "تم إيقاف المنتج بنجاح",
  "Product restored successfully": "تم استعادة المنتج بنجاح",
  "Product found successfully": "تم العثور على المنتج",
  "Product not found": "المنتج غير موجود",
  "Product not found in inventory": "المنتج غير موجود في المخزون",
  "Product not found or inactive": "المنتج غير موجود أو غير نشط",
  "Product is unavailable or inactive": "المنتج غير متاح أو غير نشط",
  "Product is out of stock in store": "المنتج غير متوفر حالياً في رصيد المحل",
  "Product is already active": "المنتج نشط بالفعل",
  "Product is already inactive": "المنتج متوقف بالفعل",
  "Invalid product ID": "معرّف المنتج غير صالح",
  "Name, type, brand, and selling price are required":
    "اسم المنتج والنوع والماركة وسعر البيع مطلوبة",
  "Type must be phone, accessory, or maintenance":
    "نوع المنتج يجب أن يكون هاتف أو إكسسوار أو صيانة",
  "Selling price must be a positive number": "سعر البيع يجب أن يكون رقماً موجباً",
  "Invalid selling price": "سعر البيع غير صالح",
  "Cost price must be a non-negative number": "سعر التكلفة يجب أن يكون رقماً غير سالب",
  "Product quantity must be a positive integer": "كمية المنتج يجب أن تكون عدداً صحيحاً موجباً",
  "Quantity must be a positive integer": "الكمية يجب أن تكون عدداً صحيحاً موجباً",
  "Quantity must be an integer": "الكمية يجب أن تكون عدداً صحيحاً",
  "IMEI and condition are required for phones":
    "رقم IMEI وحالة الهاتف مطلوبان للهواتف",
  "IMEI must contain exactly 15 digits":
    "رقم IMEI يجب أن يتكون من 15 رقماً بالضبط",
  "Condition must be new or used": "حالة الهاتف يجب أن تكون جديد أو مستعمل",
  "Battery health must be between 0 and 100":
    "صحة البطارية يجب أن تكون بين 0 و100",
  "Battery health must be an integer between 0 and 100":
    "صحة البطارية يجب أن تكون عدداً صحيحاً بين 0 و100",
  "Barcode is required": "الباركود مطلوب",
  "Barcode already exists": "الباركود مسجل لمنتج آخر بالفعل",
  "IMEI or barcode already exists": "رقم IMEI أو الباركود مسجل بالفعل",
  "Model and notes must be text": "الموديل والملاحظات يجب أن تكون نصاً",
  "Specifications must be an object": "المواصفات يجب أن تكون كائناً صالحاً",
  "One or more product fields have an invalid value":
    "يوجد حقل أو أكثر بقيمة غير صالحة في بيانات المنتج",
  "Cannot deactivate a product with available stock":
    "لا يمكن إيقاف منتج ما زال له رصيد في المخزون",
  "Cannot update stock of an inactive product":
    "لا يمكن تعديل رصيد منتج غير نشط",
  "Cannot allocate stock of an inactive product":
    "لا يمكن تخصيص رصيد منتج غير نشط",
  "Could not update product stock": "تعذر تحديث رصيد المنتج",
  "Insufficient stock": "الرصيد المتاح غير كافٍ",
  "Adjustment reason is required": "يرجى إدخال سبب تعديل الرصيد",
  "Allocation reason is required": "يرجى إدخال سبب التخصيص",
  "Location must be store or warehouse": "الموقع يجب أن يكون المحل أو المخزن",
  "Unallocated stock allocated successfully": "تم تخصيص المخزون بنجاح",
  "Allocations must be a non-empty array": "يرجى تحديد توزيع واحد على الأقل",
  "Allocation quantity must be an integer": "كمية التخصيص يجب أن تكون عدداً صحيحاً",
  "Idempotency key (at least 8 characters) is required":
    "مفتاح منع التكرار (Idempotency-Key) مطلوب",
  "Stock increased successfully": "تمت زيادة الرصيد بنجاح",
  "Stock decreased successfully": "تم إنقاص الرصيد بنجاح",

  // Suppliers
  "Supplier added successfully": "تمت إضافة المورد بنجاح",
  "Supplier updated successfully": "تم تحديث بيانات المورد بنجاح",
  "Supplier status updated successfully": "تم تحديث حالة المورد بنجاح",
  "Supplier deactivated; purchase history is preserved":
    "تم إيقاف المورد مع الحفاظ على سجل مشترياته",
  "Supplier is required": "يرجى اختيار المورد",
  "Supplier not found": "المورد غير موجود",
  "Supplier not found or inactive": "المورد غير موجود أو غير نشط",
  "Invalid supplier ID": "معرّف المورد غير صالح",
  "Supplier is already inactive": "المورد متوقف بالفعل",
  "Supplier with this email or phone already exists":
    "يوجد مورد آخر مسجل بنفس البريد الإلكتروني أو رقم الهاتف",

  // Purchases
  "Purchase invoice created successfully": "تم إنشاء فاتورة الشراء بنجاح",
  "Purchase cancelled successfully": "تم إلغاء فاتورة الشراء بنجاح",
  "Purchase not found": "فاتورة الشراء غير موجودة",
  "Invalid purchase ID": "معرّف فاتورة الشراء غير صالح",
  "Invalid purchase or item ID": "معرّف فاتورة الشراء أو الصنف غير صالح",
  "Purchase item not found": "الصنف غير موجود في فاتورة الشراء",
  "Purchase invoice must contain at least one item":
    "يجب أن تحتوي فاتورة الشراء على صنف واحد على الأقل",
  "Purchase must contain at least one item":
    "يجب أن تحتوي فاتورة الشراء على صنف واحد على الأقل",
  "One or more purchase items have invalid data":
    "توجد بيانات غير صالحة في أحد أصناف فاتورة الشراء",
  "Paid amount must be a valid non-negative number":
    "المبلغ المدفوع يجب أن يكون رقماً غير سالب",
  "Purchase is cancelled": "فاتورة الشراء ملغاة",
  "Purchase is already cancelled": "فاتورة الشراء ملغاة بالفعل",
  "Cannot cancel a completed purchase": "لا يمكن إلغاء فاتورة شراء مكتملة",
  "Cannot cancel a purchase after registering items":
    "لا يمكن إلغاء فاتورة الشراء بعد تسجيل أصنافها في المخزون",
  "Cannot cancel a purchase with existing payments":
    "لا يمكن إلغاء فاتورة شراء مسجل عليها مدفوعات",
  "Purchase changed while cancellation was being processed":
    "تم تعديل فاتورة الشراء أثناء محاولة الإلغاء، يرجى المحاولة مرة أخرى",
  "This item is not a phone": "هذا الصنف ليس هاتفاً",
  "This item is not an accessory": "هذا الصنف ليس إكسسواراً أو صيانة",
  "All accessories have already been registered":
    "تم تسجيل كامل كمية هذا الصنف بالمخزون بالفعل",
  "Registered quantity cannot exceed purchased quantity":
    "الكمية المسجلة لا يمكن أن تتجاوز الكمية المشتراة",
  "Total allocated quantity cannot exceed purchased quantity":
    "إجمالي الكمية الموزعة لا يمكن أن يتجاوز الكمية المشتراة",

  // Sales
  "Sale created successfully": "تم إصدار فاتورة البيع بنجاح",
  "Sale not found": "فاتورة البيع غير موجودة",
  "Invalid sale ID": "معرّف الفاتورة غير صالح",
  "Sale must contain at least one product":
    "يجب أن تحتوي فاتورة البيع على منتج واحد على الأقل",
  "Sale must contain at least one item":
    "يجب أن تحتوي فاتورة البيع على صنف واحد على الأقل",
  "Customer name or phone has an invalid format":
    "صيغة اسم العميل أو رقم الهاتف غير صالحة",
  "Customer name is required (2 to 100 characters)":
    "اسم العميل مطلوب (من حرفين إلى 100 حرف)",
  "Valid customer phone number is required":
    "رقم هاتف العميل مطلوب وبصيغة صحيحة",
  "Invoice notes are required (up to 1000 characters)":
    "ملاحظات الفاتورة مطلوبة ولا يمكن تركها فارغة",
  "Accessory category must be iphone or android":
    "تصنيف الإكسسوار يجب أن يكون آيفون (iphone) أو أندرويد (android)",
  "Payments must be an array": "بيانات الدفع يجب أن تكون قائمة صالحة",
  "Invalid payment data": "بيانات الدفع غير صالحة",
  "Invalid or duplicated product IDs":
    "توجد معرّفات منتجات غير صالحة أو مكررة في الفاتورة",
  "Invalid sale item data": "بيانات أحد أصناف الفاتورة غير صالحة",
  "Each phone must be sold individually": "كل هاتف يُباع كوحدة واحدة فقط",
  "Discount cannot exceed product total":
    "الخصم لا يمكن أن يتجاوز إجمالي سعر المنتج",
  "Invoice number already exists": "رقم الفاتورة موجود بالفعل، يرجى المحاولة مرة أخرى",
  "You must have an open shift to create a sale":
    "يجب فتح وردية أولاً قبل إصدار فاتورة بيع",
  "Invalid phone seller ID": "معرّف بائع الهواتف غير صالح",
  "Invalid maintenance seller ID": "معرّف بائع الصيانة غير صالح",
  "Selected phone seller is invalid or inactive":
    "بائع الهواتف المختار غير صالح أو غير نشط",
  "Selected maintenance seller is invalid or inactive":
    "بائع الصيانة المختار غير صالح أو غير نشط",

  // Returns & Refunds
  "Return created successfully": "تم تسجيل المرتجع بنجاح",
  "Refund processed successfully": "تم صرف المبلغ المسترد بنجاح",
  "Return not found": "سجل المرتجع غير موجود",
  "Invalid return ID": "معرّف المرتجع غير صالح",
  "Original sale not found": "فاتورة البيع الأصلية غير موجودة",
  "Invoice number and return items are required":
    "رقم الفاتورة والأصناف المرتجعة مطلوبة",
  "Return must contain at least one item":
    "يجب اختيار صنف واحد على الأقل للإرجاع",
  "Invalid return item data": "بيانات الصنف المرتجع غير صالحة",
  "Duplicate sale item in return": "لا يمكن تكرار نفس الصنف في نفس عملية الإرجاع",
  "Product not found in original invoice":
    "الصنف غير موجود في فاتورة البيع الأصلية",
  "Returned quantity cannot exceed sold quantity":
    "الكمية المرتجعة لا يمكن أن تتجاوز الكمية المباعة",
  "Phone is not currently in sold state": "هذا الهاتف ليس في حالة مباع حالياً",
  "Damaged return items cannot be routed to store or warehouse":
    "المرتجعات التالفة لا يمكن إعادتها إلى المحل أو المخزن",
  "Refund amount must be a positive number":
    "المبلغ المسترد يجب أن يكون رقماً موجباً",
  "Invalid refund payment method": "وسيلة صرف الاسترداد غير صالحة",
  "You must have an open shift to create a return":
    "يجب فتح وردية أولاً قبل تسجيل مرتجع",
  "You must have an open shift to process a refund":
    "يجب فتح وردية أولاً قبل صرف استرداد",

  // Shifts
  "Shift opened successfully": "تم فتح الوردية بنجاح",
  "Shift closed successfully": "تم إغلاق الوردية بنجاح",
  "Current shift retrieved successfully": "تم جلب بيانات الوردية الحالية",
  "Shift summary retrieved successfully": "تم جلب ملخص الوردية بنجاح",
  "Cash movement recorded successfully": "تم تسجيل حركة الخزينة بنجاح",
  "Shift not found": "الوردية غير موجودة",
  "Invalid shift ID": "معرّف الوردية غير صالح",
  "You already have an open shift": "لديك وردية مفتوحة بالفعل",
  "This shift has already been closed": "تم إغلاق هذه الوردية بالفعل",
  "Opening cash must be a valid non-negative number":
    "الرصيد الافتتاحي يجب أن يكون رقماً غير سالب",
  "Closing cash must be a valid non-negative number":
    "رصيد الإغلاق يجب أن يكون رقماً غير سالب",
  "Amount must be a valid positive number": "المبلغ يجب أن يكون رقماً موجباً",
  "Movement type must be deposit or withdrawal":
    "نوع الحركة يجب أن يكون إيداعاً أو سحباً",
  "Movement reason is required": "يرجى إدخال سبب حركة الخزينة",
  "Insufficient cash in the drawer": "الرصيد النقدي في الدرج غير كافٍ",
  "Failed to open shift": "تعذر فتح الوردية",
  "Failed to close shift": "تعذر إغلاق الوردية",
  "Failed to record cash movement": "تعذر تسجيل حركة الخزينة",
  "Failed to retrieve current shift": "تعذر جلب بيانات الوردية الحالية",
  "Failed to retrieve shift summary": "تعذر جلب ملخص الوردية",
  "Failed to retrieve shift history": "تعذر جلب سجل الورديات",
  "Failed to retrieve active shifts": "تعذر جلب الورديات النشطة",
  "Failed to retrieve shift": "تعذر جلب تفاصيل الوردية",
  "Failed to retrieve shift reports": "تعذر جلب تقارير الورديات",

  // Transfers & Inventory Audits
  "Stock transfer completed successfully": "تم تنفيذ تحويل المخزون بنجاح",
  "Transfer not found": "عملية التحويل غير موجودة",
  "Invalid transfer ID": "معرّف التحويل غير صالح",
  "Invalid transfer direction": "اتجاه التحويل غير صالح",
  "Invalid transfer item": "بيانات أحد أصناف التحويل غير صالحة",
  "Transfer must contain at least one item":
    "يجب إضافة صنف واحد على الأقل للتحويل",
  "Duplicate product or IMEI in transfer items":
    "يوجد منتج أو رقم IMEI مكرر في طلب التحويل",
  "Each transfer item must include a valid product ID or 15-digit IMEI":
    "كل صنف في التحويل يجب أن يحتوي على منتج صالح أو رقم IMEI من 15 رقماً",
  "Transfer quantity must be a positive integer":
    "كمية التحويل يجب أن تكون عدداً صحيحاً موجباً",
  "Inventory audit completed successfully": "تم حفظ واعتماد جرد المخزون بنجاح",
  "Inventory audit not found": "تقرير الجرد غير موجود",
  "Invalid audit ID": "معرّف الجرد غير صالح",
  "Audit must contain at least one item":
    "يجب أن يحتوي الجرد على صنف واحد على الأقل",
  "Inventory audit must contain at least one item":
    "يجب أن يحتوي الجرد على صنف واحد على الأقل",
  "Duplicate product in audit items": "يوجد منتج مكرر في قائمة الجرد",
  "Each audit item must include valid product ID, non-negative integer snapshotQuantity, and actualQuantity":
    "بيانات أحد أصناف الجرد غير صالحة",
};

const PATTERN_TRANSLATORS = [
  [
    /^Location must be/i,
    () => "الموقع يجب أن يكون المحل (store) أو المخزن (warehouse)",
  ],
  [
    /^targetLocation must be/i,
    () => "موقع الاستلام يجب أن يكون المحل (store) أو المخزن (warehouse)",
  ],
  [
    /^Direction must be/i,
    () => "اتجاه التحويل يجب أن يكون من المخزن للمحل أو من المحل للمخزن",
  ],
  [
    /^Operation must be either/i,
    () => "نوع العملية يجب أن يكون زيادة (increase) أو إنقاص (decrease)",
  ],
  [
    /^Role must be one of:/i,
    () => "الدور الوظيفي المختار غير صالح",
  ],
  [
    /^Supplier is already/i,
    () => "المورد بالفعل على هذه الحالة",
  ],
  [
    /^You don't have permission/i,
    () => "ليس لديك صلاحية للقيام بهذه العملية",
  ],
  [
    /^Each return item must explicitly specify condition/i,
    () => "يجب تحديد حالة كل صنف مرتجع (سليم أو تالف)",
  ],
  [
    /^Salable return items must explicitly specify returnTo/i,
    () => "يجب تحديد وجهة إعادة الصنف السليم (المحل أو المخزن)",
  ],
  [
    /^Each allocation must specify location/i,
    () => "يجب تحديد الموقع (المحل أو المخزن) وكمية صحيحة موجبة لكل توزيع",
  ],
  [
    /^Provide either allocations array or targetLocation/i,
    () => "يرجى تحديد موقع الاستلام أو تقسيم الكمية بين المحل والمخزن",
  ],
  [
    /^Query parameter/i,
    () => "أحد معاملات البحث غير صالح",
  ],
  [
    /must be a valid non-negative number$/i,
    () => "يجب إدخال رقم صالح غير سالب",
  ],
  [
    /^Idempotency key/i,
    () => "تم استخدام نفس مفتاح الطلب مع بيانات مختلفة (تعارض طلب مكرر)",
  ],
  [
    /^Inventory changed since snapshot/i,
    () => "تغيّر رصيد بعض المنتجات منذ أخذ اللقطة، يرجى إعادة تحميل لقطة الجرد",
  ],
  [
    /Insufficient stock/i,
    () => "الرصيد المتاح غير كافٍ لإتمام العملية",
  ],
  [
    /^Welcome Owner/i,
    () => "مرحباً بك أيها المالك، تم التحقق من صلاحيتك بنجاح",
  ],
];

function translateMessageToArabic(message) {
  if (typeof message !== "string") return message;
  const trimmed = message.trim();
  if (!trimmed || HAS_ARABIC_REGEX.test(trimmed)) {
    return message;
  }

  if (EXACT_ARABIC_MESSAGES[trimmed]) {
    return EXACT_ARABIC_MESSAGES[trimmed];
  }

  for (const [regex, formatter] of PATTERN_TRANSLATORS) {
    if (regex.test(trimmed)) {
      return formatter(trimmed);
    }
  }

  return message;
}

function arabicResponseMiddleware(req, res, next) {
  const originalJson = res.json.bind(res);

  res.json = (body) => {
    if (
      body &&
      typeof body === "object" &&
      !Array.isArray(body) &&
      typeof body.message === "string"
    ) {
      return originalJson({
        ...body,
        message: translateMessageToArabic(body.message),
      });
    }
    return originalJson(body);
  };

  next();
}

module.exports = {
  arabicResponseMiddleware,
  translateMessageToArabic,
};
