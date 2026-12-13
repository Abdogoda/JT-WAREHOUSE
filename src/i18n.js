/**
 * Full Internationalization (i18n) module for English (en), Arabic (ar), and Chinese (zh).
 * Translates every static label, dynamic message, template field name, parser/validator reason,
 * toast notification, and page direction (LTR / RTL), persisted in localStorage.
 */

const LANG_STORAGE_KEY = 'jnt_woc_lang_v1';
export const SUPPORTED_LANGS = ['en', 'ar', 'zh'];

export const TRANSLATIONS = {
  en: {
    _dir: 'ltr',
    _name: 'English',
    _short: 'EN',
    pageTitle: 'J&T Express — Warehouse Order Converter',
    brandSubtitle: 'Convert VIP or JMS orders to the warehouse outbound import sheet',
    brandTitle: 'Warehouse Order Converter',
    wmsBadge: 'WMS Tool',
    btnCustomersJson: 'customers.json',
    btnCustomersJsonTitle: 'Download customers.json with any customers or SKUs added during this session',
    btnSettings: 'Settings',
    langLabel: 'Language',
    themeLabel: 'Theme',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeSystem: 'Device',

    // Stepper
    step1Title: 'Customer',
    step1SubDefault: 'Select shipper code',
    step2Title: 'Upload Sheet',
    step2SubDefault: 'VIP or JMS .xlsx',
    step3Title: 'Review',
    step3SubDefault: 'Verify SKUs & errors',
    step3SubDone: 'Parsed & validated',
    step4Title: 'Download',
    step4SubDefault: 'Export warehouse .xlsx',
    step4SubReady: 'Ready to download',

    // Settings panel
    settingsTitle: 'Template & Export Settings',
    settingsSavedBadge: 'Saved locally',
    settingsSubtitle: 'All defaults from the warehouse template are pre-filled. Adjust only when needed.',
    btnResetDefaults: 'Reset to Defaults',
    btnSaveSettings: 'Save & Close',
    ariaCloseSettings: 'Close settings',

    // Persistent customers.json vs localStorage mismatch banner
    catalogMismatchTitle: 'Local customer data does not match customers.json — contact owner to update.',
    catalogMismatchDiffAdded: 'Added: {list}',
    catalogMismatchDiffModified: 'Modified: {list}',
    catalogMismatchDiffDeleted: 'Deleted: {list}',

    // Customer edit & delete
    btnEditCustomer: 'Edit',
    btnDeleteCustomer: 'Delete',
    editCustomerModalTitle: 'Edit Customer',
    btnSaveCustomer: 'Save Customer',
    editCustomerSkusLabel: 'Customer SKUs',
    btnAddSkuRow: '+ Add SKU',
    skuColCode: 'SKU Code',
    skuColLabel: 'Label (optional)',
    skuColAliases: 'Aliases (comma-separated)',
    editCustomerIgnoredLabel: 'Ignored Names (one per line — digital services with empty SKU)',
    confirmDeleteCustomer: 'Delete customer "{code}" ({name}) from local storage?',
    confirmDeleteCustomerCodeOnly: 'Delete customer "{code}" from local storage?',
    toggleMergeTitle: 'Merge duplicate SKUs within the same waybill',
    toggleMergeDesc: 'Combines repeated SKU rows inside a single waybill by summing quantities (default: off).',
    toggleValidOnlyTitle: 'Allow downloading valid rows when errors exist',
    toggleValidOnlyDesc: 'When off (default), blocking errors disable the Download button until fixed.',

    // Template field labels
    fields: {
      'Warehouse Code': 'Warehouse Code',
      'Outbound Order Type': 'Outbound Order Type',
      'Receiver': 'Receiver',
      'Phone No.': 'Phone No.',
      'Country': 'Country',
      'Province': 'Province',
      'City': 'City',
      'District': 'District',
      'Detailed Address': 'Detailed Address',
      'Short Address': 'Short Address',
      'Order Payment Time': 'Order Payment Time',
      'Promised Delivery Time': 'Promised Delivery Time',
      'Carrier': 'Carrier',
      'Inventory Status': 'Inventory Status',
      'Production Date': 'Production Date',
      'Expiry Date': 'Expiry Date',
      'Inbound Date': 'Inbound Date',
      'Production Batch No.': 'Production Batch No.',
      'Production Batch': 'Production Batch'
    },

    // Step 1: Customer
    customerHeading: 'Select Customer',
    customerSubtitle: 'Pick an existing customer or add a new one',
    btnNewCustomer: 'New Customer',
    customerSearchLabel: 'Search or select customer',
    customerSearchPlaceholder: 'Type customer code or name (e.g. EG01-EG021, Fayroz)...',
    ariaClearCustomer: 'Clear selected customer',
    noCustomerMatches: 'No customer matches "{query}"',
    btnAddNewInline: '+ Add New',
    badgeNew: 'New',
    skuCountShort: '{count} SKUs',
    customerMetaSkus: '{count} SKU',
    customerMetaSkusPlural: '{count} SKUs',
    customerMetaAliases: '{count} alias',
    customerMetaAliasesPlural: '{count} aliases',
    customerMetaIgnored: '{count} ignored',
    btnViewSkus: 'View SKUs',
    btnHideSkus: 'Hide SKUs',
    newCustomerFormTitle: 'Add New Customer (Session)',
    btnCancel: 'Cancel',
    newCustomerCodeLabel: 'Customer / Shipper Code *',
    newCustomerCodePlaceholder: 'e.g. EG01-EG099',
    newCustomerNameLabel: 'Customer Name *',
    newCustomerNamePlaceholder: 'e.g. Acme Store',
    newCustomerSkusLabel: 'Known SKUs (optional — one per line or comma-separated)',
    newCustomerSkusHint: 'Without SKUs, the parser uses pattern extraction and flags SKUs as unverified.',
    btnAddSelectCustomer: 'Add & Select Customer',
    skuPanelTitle: 'Registered Customer SKUs',
    skuCountRatio: '{shown} / {total} SKUs',
    skuFilterPlaceholder: 'Filter SKUs, labels, or aliases...',
    skuAliasTag: 'alias: {alias}',
    skuEmptyNone: 'No SKUs registered yet. Pattern fallback will be used.',
    skuEmptyFilter: 'No matching SKUs.',
    skuIgnoredCount: 'Ignored names: {count}',
    skuIgnoredNone: 'No ignored names',
    btnDownloadCustomers: 'Download customers.json',

    // Step 2: Upload
    uploadHeading: 'Upload Orders Sheet',
    uploadLockedNotice: 'Select a customer or add a new one in Step 1 first to upload a sheet.',
    uploadSubtitle: 'Supports J&T VIP (English, Arabic, Chinese) & JMS exports — auto-detected',
    dropZonePromptPrefix: 'Drag & drop your orders file here',
    dropZoneOr: 'or',
    dropZoneBrowse: 'Browse File',
    dropZoneSubAccepts: 'Supported format:',
    dropZoneSubAnd: ',',
    dropZoneSubColumns: 'From J&T VIP or JMS',
    stripFileLabel: 'File:',
    stripDetectedType: 'Detected Type:',
    stripTotalOrders: 'Total Orders:',
    stripTotalItems: 'Total Items:',
    stripValidation: 'Validation:',
    validationPassed: 'Passed',
    validationWarnings: 'Warnings',
    validationErrors: 'Errors',
    previewFirst10: 'Preview (First 10 Items)',
    previewAllItems: 'Review Items ({count})',
    btnShowAllItems: 'Show All Items',
    btnShowFirst10: 'Show First 10',
    btnShowDetails: 'Show Details',
    btnHideDetails: 'Hide Details',
    btnAddTableRow: '+ Add Row',
    btnResetTableEdits: 'Reset Edits',
    ariaDeleteRow: 'Delete row',
    tableWaybillPlaceholder: 'Waybill...',
    tableSkuPlaceholder: 'SKU...',
    issuesHeading: 'Issues ({count})',
    issuesErrorsPill: 'Errors ({count})',
    issuesWarningsPill: 'Warnings ({count})',
    issueRowLabel: 'Row {row}',
    issueWaybillLabel: 'Waybill: {waybill}',
    btnDownloadWarehouseSheet: 'Download Warehouse Sheet',
    ordersCountLabel: '{count} orders',
    detectedBadge: 'Detected: {type}',
    sheetTypeJms: 'JMS',
    sheetTypeVip: 'VIP ({lang})',
    langNameEnglish: 'English',
    langNameArabic: 'Arabic',
    langNameChinese: 'Chinese',

    // Progress & Fatal Errors
    progressReading: 'Reading {file}...',
    progressValidatingCols: 'Validating required columns...',
    progressParsing: 'Parsing {count} orders...',
    progressParsedCount: 'Parsed {done} / {total} orders...',
    progressValidatingOut: 'Validating output...',
    progressDone: 'Done',
    loaderInitializing: 'Loading converter...',
    loaderGeneratingSheet: 'Generating warehouse Excel sheet...',
    errInitTitle: 'Initialization Error',
    errInitMsg: 'Could not load app configuration. If opening directly via file://, please serve this folder over HTTP (e.g. GitHub Pages or a local static server). ({detail})',
    errInvalidFileTitle: 'Invalid File Format',
    errInvalidFileMsg: '"{file}" is not an Excel file. Please upload a .xlsx or .xls orders export from J&T VIP or JMS.',
    errMissingColsTitle: 'Missing Required Columns',
    errMissingColsMsg: 'The sheet must include the Waybill, Customer\'s pickup information, and Remarks columns. Missing: {missing}. Found headers: {found}.',
    errEmptySheetTitle: 'Empty Sheet',
    errEmptySheetMsg: 'The sheet contains headers but no non-empty order rows.',
    errReadTitle: 'Could Not Read Workbook',
    errReadGeneric: 'Unknown error while reading Excel file.',
    errMissingFieldWaybill: 'Waybill',
    errMissingFieldPickup: 'Customer\'s pickup information',
    errMissingFieldRemarks: 'Remarks',
    noHeadersFound: '(no headers found)',

    // KPIs & Download CTA
    kpiOrders: 'Orders',
    kpiOrdersSub: '{ok} OK • {warn} warn • {err} err',
    kpiItems: 'Item Rows',
    kpiItemsSub: '{units} total units',
    kpiItemsSubIgnored: '{units} total units • {ignored} ignored',
    kpiWarnings: 'Warnings',
    kpiWarningsSubUnknown: '{count} unknown/unverified SKU(s)',
    kpiWarningsSubNone: 'No unknown SKUs',
    kpiErrors: 'Errors',
    kpiErrorsSubZero: 'Zero blocking errors',
    kpiErrorsSubAffected: '{count} order(s) affected',
    exportCardTitle: '4. Export Sheet',
    btnDownloadXlsx: 'Download .xlsx',
    btnGeneratingXlsx: 'Generating .xlsx...',
    downloadHintNoRows: 'No valid item rows to export',
    downloadHintNeedCustomer: 'Select or add a customer in Step 1 before downloading',
    downloadHintBlocked: 'Blocked by {count} error(s) (or enable valid-rows toggle in Settings)',
    downloadHintInvalidEdits: 'Fix {count} empty or invalid row(s) in the table before downloading',
    downloadHintValidOnly: 'Exporting {count} valid rows (skipping errored orders)',
    downloadHintReady: 'Ready: {count} rows to export',

    // Unknown SKUs panel
    unknownSkusTitle: 'Unknown or Unverified SKUs Detected',
    unknownSkusDesc: 'The sheet can still be downloaded. Copy the JSON snippet below to add these SKUs to data/customers.json.',
    btnCopyJson: 'Copy as JSON',
    btnAddToSession: 'Add to Customer (Session)',
    btnAddToSessionNeedCustomer: 'Select or create a customer first',
    badgeUnknown: 'Unknown',
    badgeUnverified: 'Unverified',
    unknownWaybills: 'Waybills: {list}',
    unknownMoreWaybills: ' (+{count} more)',
    unitsLabel: '{count} units',

    // Manual SKU assignment for missing rows
    manualSkuPlaceholder: 'Enter SKU...',
    manualQtyPlaceholder: 'Qty',
    manualSkuAria: 'Manual SKU code',
    skuPickerToggleAria: 'Choose SKU from list',
    skuPickerEmpty: 'No matching SKUs',
    skuPickerSheetTag: 'In sheet',
    manualQtyAria: 'Quantity',
    btnAddManualSku: 'Add SKU',
    btnFixError: 'Fix',
    manualWaybillPlaceholder: 'Enter waybill...',
    toastManualWaybillAdded: 'Set waybill "{waybill}" for Row {row}',
    toastManualWaybillRequired: 'Please enter a waybill number',
    manualApplyMatching: 'Apply to all {count} matching rows',
    badgeManual: 'Manual',
    manualSkusTitle: 'Manually Added SKUs ({count})',
    btnClearManualSkus: 'Clear All',
    btnUndoManualSku: 'Undo',
    btnDiscardAllErrors: 'Discard All Errors',
    btnDiscardError: 'Discard',
    btnDiscardErrorsKeepValid: 'Discard Errors & Keep Valid',
    discardedErrorsBanner: '{count} error/missing row(s) discarded',
    btnRestoreDiscarded: 'Restore All',

    // Review workspace tabs, filters, tables
    tabPreview: 'Preview Items',
    tabIssues: 'Errors & Warnings',
    tableSearchPlaceholder: 'Search waybill, SKU, text...',
    filterAll: 'All statuses',
    filterOk: 'OK only',
    filterWarning: 'Warnings only',
    filterError: 'Errors only',
    btnExportCsv: 'Export Errors CSV',
    colRow: 'Row',
    colWaybill: 'Waybill',
    colSku: 'Goods Code (SKU)',
    colQty: 'Qty',
    colSource: 'Source',
    colStatus: 'Status',
    colOrigItemText: 'Original Item Text',
    colSeverity: 'Severity',
    colReason: 'Reason',
    colOrigText: 'Original Text',
    badgeOk: 'OK',
    badgeWarning: 'Warning',
    badgeOrderErr: 'Order Err',
    badgeError: 'Error',
    sourcePickup: 'Pickup',
    sourceRemarks: 'Remarks',
    aliasTooltip: 'Mapped from alias {alias}',
    emptyPreviewFilter: 'No items match the current filter.',
    emptyIssuesNone: 'No errors or warnings found!',
    emptyIssuesFilter: 'No issues match the current filter.',
    paginationInfo: 'Showing {start}–{end} of {total} item rows (Page {page} of {pages})',
    btnPrev: 'Previous',
    btnNext: 'Next',

    // Parser / Validator dynamic issue reasons
    issueReasons: {
      MISSING_WAYBILL: 'Missing waybill number',
      EMPTY_ORDER: 'No items found in pickup information or remarks',
      EMPTY_ALL_IGNORED: 'No shippable items found (all entries were ignored)',
      MISSING_SKU: 'Item has no SKU',
      INVALID_QTY: 'Quantity "{qty}" must be a positive integer',
      DEFAULT_QTY: 'Quantity missing; defaulted to 1',
      UNKNOWN_SKU: 'SKU "{sku}" is not in the customer\'s SKU list',
      UNVERIFIED_SKU: 'SKU "{sku}" is unverified (no customer SKU list)',
      MALFORMED_JSON_FALLBACK: 'Malformed or truncated JSON in pickup information; fell back to text parser',
      DUPLICATE_WAYBILL: 'Duplicate waybill in sheet (also on row(s) {rows})'
    },

    // CSV headers
    csvHeaders: ['Severity', 'Excel Row', 'Waybill', 'Code', 'Reason', 'Original Text'],

    // Toasts
    toastInvalidFile: 'Please upload a valid .xlsx or .xls file',
    toastSelectCustomerFirst: 'Please select or add a customer in Step 1 first',
    toastMissingCols: 'Required columns missing in sheet',
    toastParsedOk: 'Parsed {count} orders ({type})',
    toastReadFailed: 'Failed to read Excel file',
    toastSettingsReset: 'Settings reset to warehouse template defaults',
    toastSettingsSaved: 'Settings saved to local storage',
    toastSyncedFromBase: 'Customer catalog reloaded from base customers.json',
    toastCustomerExists: 'Customer "{code}" already exists — selecting it.',
    toastCustomerAdded: 'Added customer {code} ({count} SKUs)',
    toastCustomerUpdated: 'Updated customer {code} in local storage',
    toastCustomerDeleted: 'Deleted customer {code} from local storage',
    toastCustomerCodeConflict: 'Customer code "{code}" already exists',
    toastCopiedJson: 'Copied unknown SKUs JSON snippet to clipboard',
    toastCopyFailed: 'Copy failed — select and copy from the preview box',
    toastAddedUnknownSkus: 'Added {count} SKU(s) to {code} for this session',
    toastExportedCsv: 'Exported issues CSV',
    toastNoCustomerTip: 'Tip: No customer selected — Shipper Code column will be left empty.',
    toastDownloadedXlsx: 'Downloaded {file} ({count} item rows)',
    toastExportFailed: 'Export failed: {detail}',
    toastDownloadedCustomers: 'Downloaded updated customers.json',
    toastManualSkuAdded: 'Added SKU "{sku}" for Row {row}',
    toastManualSkuBulkAdded: 'Applied SKU "{sku}" to {count} matching rows',
    toastManualSkuRemoved: 'Removed manual SKU for Row {row}',
    toastManualSkusCleared: 'Cleared all manually added SKUs',
    toastManualSkuRequired: 'Please enter a SKU code',
    toastManualQtyInvalid: 'Quantity must be a positive whole number',
    toastTableRowAdded: 'Added a new row to the table',
    toastTableRowDeleted: 'Removed row from table',
    toastTableEditsReset: 'Table edits reset to original parsed data',
    toastDiscardedSingleError: 'Discarded error on Row {row}',
    toastDiscardedAllErrors: 'Discarded {count} error(s) — {valid} valid row(s) ready to download',
    toastRestoredDiscarded: 'Restored all discarded errors',

    // Footer
    footerBrand: '© J&T Express — Warehouse Outbound Converter',
    footerNote: 'All Excel processing runs 100% locally in your browser. No order data is uploaded or stored on any server.',

    // Floating Help Rabbit & Step-by-Step User Guide
    helpFabLabel: 'Need Help?',
    helpFabAria: 'Open step-by-step user guide and tutorial video',
    helpModalTitle: 'How to Use the Warehouse Order Converter',
    helpModalSubtitle: 'A complete step-by-step guide for converting VIP & JMS order sheets',
    helpCloseBtn: 'Got It',
    helpVideoTitle: 'Video Walkthrough',
    helpVideoSubtitle: 'Watch a quick demo of the full workflow',
    helpVideoEmptyTitle: 'Tutorial video not attached yet',
    helpVideoEmptyDesc: 'Place your video file at video/tutorial.mp4 (or video/tutorial.webm) and it will load here automatically — or preview a local video file now.',
    helpVideoPreviewLocal: 'Preview Local Video',
    helpVideoLoadedLocal: 'Previewing local video: {file}',
    helpStepsSectionTitle: 'Step-by-Step Guide',
    helpFormatsTitle: 'Supported Order Formats (Auto-Detected)',
    helpFormatsSubtitle: 'The converter automatically reads all of these formats from Pickup Info or Remarks:',
    helpSteps: [
      {
        title: 'Select or Add Your Customer (Required)',
        summary: 'Start by picking the customer in Step 1 so every exported row gets the right Shipper Code.',
        bullets: [
          'Click the customer search box and choose an existing customer by code or name (e.g., EG01-EG021).',
          'If the customer is not in the list, click "+ New Customer", enter the Customer / Shipper Code (and optional known SKUs), then click "Add & Select Customer".',
          'Step 2 (Upload) stays locked until a customer is selected so no sheet is exported with an empty Shipper Code.',
          'Use View SKUs, Edit, or Delete on the selected customer bar to manage registered SKUs, aliases, and ignored digital items.'
        ]
      },
      {
        title: 'Upload Your VIP or JMS Order Sheet',
        summary: 'Upload an Excel file (.xlsx or .xls) exported directly from J&T VIP (English, Arabic, or Chinese) or JMS.',
        bullets: [
          'Drag and drop the Excel file onto the dashed box, or click "Browse File" to choose it from your computer.',
          'The tool automatically detects whether the sheet is VIP (EN/AR/ZH) or JMS and validates the required columns (Waybill, Pickup Info, Remarks).',
          'Everything runs 100% locally inside your browser — your order data is never uploaded to any external server.'
        ]
      },
      {
        title: 'Review & Edit Every Row Directly in the Table',
        summary: 'All parsed items appear in the Review Table so you can verify and adjust any value before exporting.',
        bullets: [
          'Use the search box and status filter (All / OK / Warnings / Errors) to quickly find specific waybills or SKUs.',
          'Click directly inside any Waybill, SKU, or Quantity cell to edit it live — changes export automatically.',
          'Click the ▾ arrow inside any SKU cell to pick from the customer\'s registered SKUs or SKUs already found in the sheet.',
          'Use "+ Add Row" to insert a new row, × to delete a row, "Reset Edits" to revert table changes, and "Show Details" to inspect Status and Original Item Text.'
        ]
      },
      {
        title: 'Fix or Discard Errors & Warnings',
        summary: 'Warnings (amber) never block downloading. Errors (red) must be fixed or discarded before exporting.',
        bullets: [
          'To fix a missing SKU, invalid quantity, or missing waybill: type the correct value (or pick a SKU from ▾) directly on the red error card and click "Add SKU" / "Fix".',
          'When several rows share the same missing product, tick "Apply to all matching rows" to fix all of them in one click while keeping each row\'s own quantity.',
          'To skip broken rows and keep only the valid ones: click "Discard" on a single error, or click "Discard All Errors" / "Discard Errors & Keep Valid". You can undo anytime with "Restore All".',
          'Use "Add to Customer (Session)" in the Unknown SKUs box to save newly discovered SKUs to the selected customer, or click "Export Errors CSV" for an Excel-ready issue report.'
        ]
      },
      {
        title: 'Download the Warehouse Outbound Sheet',
        summary: 'Once errors are resolved (or discarded), click "Download Warehouse Sheet" to generate the WMS import file.',
        bullets: [
          'The exported .xlsx file uses the official 48-column warehouse template (出库单导入) with one row per SKU, exact styles, dates, and Excel dropdown validations.',
          'Open "Settings" in the top bar anytime to change default values (Warehouse Code, Receiver, Address, Carrier, Dates) or enable "Merge duplicate SKUs within the same waybill".',
          'If you added or edited customers/SKUs, an amber warning icon appears on the "customers.json" button in the top bar — download it and share with the owner to update the shared catalog.'
        ]
      }
    ],
    helpFormatExamples: [
      { label: 'VIP 3-part format', example: 'Book Name * 2 * Tb-6000' },
      { label: 'Compact pairs with * or separators', example: 'H6224001450129*1 - H6224001450051*1' },
      { label: 'Colon SKU-qty format', example: '411-1:Product Name,403-2:Product Name' },
      { label: 'Plus (+) fallback when no *', example: 'otaderol plus+3' },
      { label: 'JMS JSON pickup list', example: '[{"sku":"Tb-6000","quantity":2}]' }
    ]
  },

  ar: {
    _dir: 'rtl',
    _name: 'العربية',
    _short: 'عربي',
    pageTitle: 'J&T Express — محوّل طلبات المستودع',
    brandSubtitle: 'تحويل طلبات VIP أو JMS إلى شيت الصرف الجاهز للمستودع',
    brandTitle: 'محوّل طلبات المستودع',
    wmsBadge: 'أداة WMS',
    btnCustomersJson: 'customers.json',
    btnCustomersJsonTitle: 'تنزيل ملف customers.json متضمناً العملاء والرموز المضافة خلال هذه الجلسة',
    btnSettings: 'الإعدادات',
    langLabel: 'اللغة',
    themeLabel: 'المظهر',
    themeLight: 'فاتح',
    themeDark: 'داكن',
    themeSystem: 'الجهاز',

    // Stepper
    step1Title: 'العميل',
    step1SubDefault: 'اختر كود الشاحن',
    step2Title: 'رفع الملف',
    step2SubDefault: 'ملف VIP أو JMS',
    step3Title: 'المراجعة',
    step3SubDefault: 'تحقق من الـ SKU والأخطاء',
    step3SubDone: 'تم التحليل والتحقق',
    step4Title: 'التنزيل',
    step4SubDefault: 'تصدير ملف المستودع .xlsx',
    step4SubReady: 'جاهز للتنزيل',

    // Settings panel
    settingsTitle: 'إعدادات القالب والتصدير',
    settingsSavedBadge: 'محفوظة محلياً',
    settingsSubtitle: 'جميع القيم الافتراضية لقالب المستودع مُعبأة مسبقاً. عدّلها عند الحاجة فقط.',
    btnResetDefaults: 'استعادة الافتراضي',
    btnSaveSettings: 'حفظ وإغلاق',
    ariaCloseSettings: 'إغلاق الإعدادات',

    // Persistent customers.json vs localStorage mismatch banner
    catalogMismatchTitle: 'بيانات العملاء المحلية لا تطابق customers.json — يرجى التواصل مع المالك للتحديث.',
    catalogMismatchDiffAdded: 'مُضاف: {list}',
    catalogMismatchDiffModified: 'مُعدّل: {list}',
    catalogMismatchDiffDeleted: 'محذوف: {list}',

    // Customer edit & delete
    btnEditCustomer: 'تعديل',
    btnDeleteCustomer: 'حذف',
    editCustomerModalTitle: 'تعديل بيانات العميل',
    btnSaveCustomer: 'حفظ التعديلات',
    editCustomerSkusLabel: 'رموز SKU الخاصة بالعميل',
    btnAddSkuRow: '+ إضافة SKU',
    skuColCode: 'رمز SKU',
    skuColLabel: 'الوصف (اختياري)',
    skuColAliases: 'الأسماء البديلة (مفصولة بفاصلة)',
    editCustomerIgnoredLabel: 'الأسماء المتجاهلة (اسم في كل سطر — خدمات رقمية بدون SKU)',
    confirmDeleteCustomer: 'هل تريد حذف العميل "{code}" ({name}) من التخزين المحلي؟',
    confirmDeleteCustomerCodeOnly: 'هل تريد حذف العميل "{code}" من التخزين المحلي؟',
    toggleMergeTitle: 'دمج رموز SKU المكررة داخل نفس البوليصة',
    toggleMergeDesc: 'يجمع صفوف نفس الـ SKU داخل بوليصة واحدة بجمع الكميات (الافتراضي: إيقاف).',
    toggleValidOnlyTitle: 'السماح بتنزيل الصفوف الصالحة عند وجود أخطاء',
    toggleValidOnlyDesc: 'عند الإيقاف (الافتراضي)، تمنع الأخطاء زر التنزيل حتى يتم تصحيحها.',

    // Template field labels
    fields: {
      'Warehouse Code': 'كود المستودع',
      'Outbound Order Type': 'نوع أمر الصرف',
      'Receiver': 'المستلم',
      'Phone No.': 'رقم الهاتف',
      'Country': 'الدولة',
      'Province': 'المحافظة / المنطقة',
      'City': 'المدينة',
      'District': 'الحي / المركز',
      'Detailed Address': 'العنوان التفصيلي',
      'Short Address': 'العنوان المختصر',
      'Order Payment Time': 'وقت دفع الطلب',
      'Promised Delivery Time': 'وقت التسليم المتوقع',
      'Carrier': 'شركة الشحن',
      'Inventory Status': 'حالة المخزون',
      'Production Date': 'تاريخ الإنتاج',
      'Expiry Date': 'تاريخ الانتهاء',
      'Inbound Date': 'تاريخ الإدخال',
      'Production Batch No.': 'رقم تشغيلة الإنتاج',
      'Production Batch': 'دفعة الإنتاج'
    },

    // Step 1: Customer
    customerHeading: 'اختيار العميل',
    customerSubtitle: 'اختر عميلاً مسجلاً أو أضف عميلاً جديداً',
    btnNewCustomer: 'عميل جديد',
    customerSearchLabel: 'ابحث عن العميل أو اختره',
    customerSearchPlaceholder: 'اكتب كود العميل أو اسمه (مثل EG01-EG021، Fayroz)...',
    ariaClearCustomer: 'مسح العميل المحدد',
    noCustomerMatches: 'لا يوجد عميل مطابق لـ "{query}"',
    btnAddNewInline: '+ إضافة جديد',
    badgeNew: 'جديد',
    skuCountShort: '{count} SKU',
    customerMetaSkus: '{count} SKU',
    customerMetaSkusPlural: '{count} SKU',
    customerMetaAliases: '{count} اسم بديل',
    customerMetaAliasesPlural: '{count} أسماء بديلة',
    customerMetaIgnored: '{count} مُتجاهل',
    btnViewSkus: 'عرض الـ SKUs',
    btnHideSkus: 'إخفاء الـ SKUs',
    newCustomerFormTitle: 'إضافة عميل جديد (للجلسة)',
    btnCancel: 'إلغاء',
    newCustomerCodeLabel: 'كود العميل / الشاحن *',
    newCustomerCodePlaceholder: 'مثال: EG01-EG099',
    newCustomerNameLabel: 'اسم العميل *',
    newCustomerNamePlaceholder: 'مثال: متجر النور',
    newCustomerSkusLabel: 'رموز SKU المعروفة (اختياري — رمز في كل سطر أو مفصولة بفاصلة)',
    newCustomerSkusHint: 'بدون قائمة SKU، يستخدم المحلل الاستخراج التلقائي ويصنف الرموز كغير موثّقة.',
    btnAddSelectCustomer: 'إضافة واختيار العميل',
    skuPanelTitle: 'رموز SKU المسجلة للعميل',
    skuCountRatio: '{shown} / {total} SKU',
    skuFilterPlaceholder: 'ابحث في الرموز أو الوصف أو الأسماء البديلة...',
    skuAliasTag: 'بديل: {alias}',
    skuEmptyNone: 'لا توجد رموز SKU مسجلة بعد. سيتم استخدام التحليل التلقائي.',
    skuEmptyFilter: 'لا توجد رموز SKU مطابقة.',
    skuIgnoredCount: 'الأسماء المتجاهلة: {count}',
    skuIgnoredNone: 'لا توجد أسماء متجاهلة',
    btnDownloadCustomers: 'تنزيل customers.json',

    // Step 2: Upload
    uploadHeading: 'رفع شيت الطلبات',
    uploadLockedNotice: 'يرجى اختيار عميل أو إضافة عميل جديد في الخطوة 1 أولاً لتفعيل رفع الملف.',
    uploadSubtitle: 'يدعم تصديرات J&T VIP (إنجليزي، عربي، صيني) و JMS — يتم الكشف تلقائياً',
    dropZonePromptPrefix: 'اسحب وأفلت ملف الطلبات هنا',
    dropZoneOr: 'أو',
    dropZoneBrowse: 'تصفّح الملفات',
    dropZoneSubAccepts: 'الصيغ المدعومة:',
    dropZoneSubAnd: '،',
    dropZoneSubColumns: 'من J&T VIP أو JMS',
    stripFileLabel: 'الملف:',
    stripDetectedType: 'النوع المكتشف:',
    stripTotalOrders: 'إجمالي الطلبات:',
    stripTotalItems: 'إجمالي الأصناف:',
    stripValidation: 'التحقق:',
    validationPassed: 'سليم',
    validationWarnings: 'تحذيرات',
    validationErrors: 'أخطاء',
    previewFirst10: 'معاينة (أول 10 أصناف)',
    previewAllItems: 'مراجعة كل الأصناف ({count})',
    btnShowAllItems: 'عرض كل الأصناف',
    btnShowFirst10: 'عرض أول 10 فقط',
    btnShowDetails: 'عرض التفاصيل',
    btnHideDetails: 'إخفاء التفاصيل',
    btnAddTableRow: '+ إضافة صف',
    btnResetTableEdits: 'إلغاء التعديلات',
    ariaDeleteRow: 'حذف الصف',
    tableWaybillPlaceholder: 'رقم البوليصة...',
    tableSkuPlaceholder: 'رمز SKU...',
    issuesHeading: 'الملاحظات والأخطاء ({count})',
    issuesErrorsPill: 'الأخطاء ({count})',
    issuesWarningsPill: 'التحذيرات ({count})',
    issueRowLabel: 'صف {row}',
    issueWaybillLabel: 'البوليصة: {waybill}',
    btnDownloadWarehouseSheet: 'تنزيل شيت المستودع',
    ordersCountLabel: '{count} طلب',
    detectedBadge: 'النوع المكتشف: {type}',
    sheetTypeJms: 'JMS',
    sheetTypeVip: 'VIP ({lang})',
    langNameEnglish: 'إنجليزي',
    langNameArabic: 'عربي',
    langNameChinese: 'صيني',

    // Progress & Fatal Errors
    progressReading: 'جارٍ قراءة {file}...',
    progressValidatingCols: 'جارٍ التحقق من الأعمدة المطلوبة...',
    progressParsing: 'جارٍ تحليل {count} طلب...',
    progressParsedCount: 'تم تحليل {done} / {total} طلب...',
    progressValidatingOut: 'جارٍ التحقق من النتائج...',
    progressDone: 'تم',
    loaderInitializing: 'جارٍ تحميل المحوّل...',
    loaderGeneratingSheet: 'جارٍ إنشاء شيت المستودع...',
    errInitTitle: 'خطأ في التهيئة',
    errInitMsg: 'تعذّر تحميل ملفات الإعداد. عند الفتح عبر file:// يُرجى تشغيل المجلد عبر خادم HTTP محلي أو GitHub Pages. ({detail})',
    errInvalidFileTitle: 'صيغة ملف غير صالحة',
    errInvalidFileMsg: 'الملف "{file}" ليس ملف إكسل. يُرجى رفع ملف .xlsx أو .xls من نظام J&T VIP أو JMS.',
    errMissingColsTitle: 'أعمدة مطلوبة مفقودة',
    errMissingColsMsg: 'يجب أن يحتوي الملف على أعمدة: رقم البوليصة، ومعلومات انتقاء البضائع للعميل، والملاحظات. المفقود: {missing}. الأعمدة الموجودة: {found}.',
    errEmptySheetTitle: 'ملف فارغ',
    errEmptySheetMsg: 'يحتوي الملف على عناوين الأعمدة فقط دون أي صفوف طلبات.',
    errReadTitle: 'تعذّرت قراءة ملف الإكسل',
    errReadGeneric: 'حدث خطأ غير معروف أثناء قراءة ملف الإكسل.',
    errMissingFieldWaybill: 'رقم البوليصة',
    errMissingFieldPickup: 'معلومات انتقاء البضائع للعميل',
    errMissingFieldRemarks: 'الملاحظات',
    noHeadersFound: '(لم يتم العثور على عناوين)',

    // KPIs & Download CTA
    kpiOrders: 'الطلبات',
    kpiOrdersSub: '{ok} سليم • {warn} تحذير • {err} خطأ',
    kpiItems: 'صفوف الأصناف',
    kpiItemsSub: 'إجمالي {units} قطعة',
    kpiItemsSubIgnored: 'إجمالي {units} قطعة • {ignored} متجاهل',
    kpiWarnings: 'التحذيرات',
    kpiWarningsSubUnknown: '{count} رمز SKU غير معروف/غير موثّق',
    kpiWarningsSubNone: 'لا توجد رموز غير معروفة',
    kpiErrors: 'الأخطاء',
    kpiErrorsSubZero: 'لا توجد أخطاء مانعة',
    kpiErrorsSubAffected: '{count} طلب متأثر',
    exportCardTitle: '4. تصدير الشيت',
    btnDownloadXlsx: 'تنزيل .xlsx',
    btnGeneratingXlsx: 'جارٍ إنشاء .xlsx...',
    downloadHintNoRows: 'لا توجد صفوف صالحة للتصدير',
    downloadHintNeedCustomer: 'يرجى اختيار أو إضافة عميل في الخطوة 1 قبل التنزيل',
    downloadHintBlocked: 'موقوف بسبب {count} خطأ (أو فعّل خيار الصفوف الصالحة من الإعدادات)',
    downloadHintInvalidEdits: 'يُرجى تصحيح {count} صف فارغ أو غير صالح في الجدول قبل التنزيل',
    downloadHintValidOnly: 'تصدير {count} صف صالح (مع تخطي الطلبات المعيبة)',
    downloadHintReady: 'جاهز: {count} صف للتصدير',

    // Unknown SKUs panel
    unknownSkusTitle: 'تم اكتشاف رموز SKU غير معروفة أو غير موثّقة',
    unknownSkusDesc: 'يمكنك تنزيل الملف رغم ذلك. انسخ كود JSON أدناه لإضافة هذه الرموز إلى data/customers.json.',
    btnCopyJson: 'نسخ كـ JSON',
    btnAddToSession: 'إضافة للعميل (للجلسة)',
    btnAddToSessionNeedCustomer: 'اختر أو أضف عميلاً أولاً',
    badgeUnknown: 'غير معروف',
    badgeUnverified: 'غير موثّق',
    unknownWaybills: 'البوالص: {list}',
    unknownMoreWaybills: ' (+{count} أخرى)',
    unitsLabel: '{count} قطعة',

    // Manual SKU assignment for missing rows
    manualSkuPlaceholder: 'أدخل رمز SKU...',
    manualQtyPlaceholder: 'الكمية',
    manualSkuAria: 'رمز SKU يدوي',
    skuPickerToggleAria: 'اختيار رمز SKU من القائمة',
    skuPickerEmpty: 'لا توجد رموز SKU مطابقة',
    skuPickerSheetTag: 'في الشيت',
    manualQtyAria: 'الكمية',
    btnAddManualSku: 'إضافة SKU',
    btnFixError: 'تصحيح',
    manualWaybillPlaceholder: 'أدخل رقم البوليصة...',
    toastManualWaybillAdded: 'تم تعيين البوليصة "{waybill}" للصف {row}',
    toastManualWaybillRequired: 'يُرجى إدخال رقم البوليصة',
    manualApplyMatching: 'تطبيق على كل {count} صفوف متطابقة',
    badgeManual: 'يدوي',
    manualSkusTitle: 'رموز SKU المضافة يدوياً ({count})',
    btnClearManualSkus: 'مسح الكل',
    btnUndoManualSku: 'تراجع',
    btnDiscardAllErrors: 'تجاهل كل الأخطاء',
    btnDiscardError: 'تجاهل',
    btnDiscardErrorsKeepValid: 'تجاهل الأخطاء وإبقاء الصحيح',
    discardedErrorsBanner: 'تم تجاهل {count} صف مفقود أو به خطأ',
    btnRestoreDiscarded: 'استعادة الكل',

    // Review workspace tabs, filters, tables
    tabPreview: 'معاينة الأصناف',
    tabIssues: 'الأخطاء والتحذيرات',
    tableSearchPlaceholder: 'ابحث برقم البوليصة، SKU، أو النص...',
    filterAll: 'كل الحالات',
    filterOk: 'السليم فقط',
    filterWarning: 'التحذيرات فقط',
    filterError: 'الأخطاء فقط',
    btnExportCsv: 'تصدير الأخطاء CSV',
    colRow: 'الصف',
    colWaybill: 'رقم البوليصة',
    colSku: 'كود الصنف (SKU)',
    colQty: 'الكمية',
    colSource: 'المصدر',
    colStatus: 'الحالة',
    colOrigItemText: 'نص الصنف الأصلي',
    colSeverity: 'الدرجة',
    colReason: 'السبب',
    colOrigText: 'النص الأصلي',
    badgeOk: 'سليم',
    badgeWarning: 'تحذير',
    badgeOrderErr: 'خطأ بالطلب',
    badgeError: 'خطأ',
    sourcePickup: 'معلومات الالتقاط',
    sourceRemarks: 'الملاحظات',
    aliasTooltip: 'تم التحويل من الاسم البديل {alias}',
    emptyPreviewFilter: 'لا توجد أصناف مطابقة للبحث الحالي.',
    emptyIssuesNone: 'لا توجد أخطاء أو تحذيرات!',
    emptyIssuesFilter: 'لا توجد مشاكل مطابقة للبحث الحالي.',
    paginationInfo: 'عرض {start}–{end} من أصل {total} صف (صفحة {page} من {pages})',
    btnPrev: 'السابق',
    btnNext: 'التالي',

    // Parser / Validator dynamic issue reasons
    issueReasons: {
      MISSING_WAYBILL: 'رقم البوليصة مفقود',
      EMPTY_ORDER: 'لا توجد أصناف في معلومات الالتقاط أو الملاحظات',
      EMPTY_ALL_IGNORED: 'لا توجد أصناف قابلة للشحن (جميع البنود ضمن قائمة التجاهل)',
      MISSING_SKU: 'الصنف لا يحتوي على رمز SKU',
      INVALID_QTY: 'الكمية "{qty}" يجب أن تكون عدداً صحيحاً موجباً',
      DEFAULT_QTY: 'الكمية غير محددة؛ تم ضبطها تلقائياً إلى 1',
      UNKNOWN_SKU: 'الرمز "{sku}" غير موجود في قائمة SKU الخاصة بالعميل',
      UNVERIFIED_SKU: 'الرمز "{sku}" غير موثّق (لا توجد قائمة SKU للعميل)',
      MALFORMED_JSON_FALLBACK: 'بيانات JSON غير مكتملة أو تالفة؛ تم التراجع للمحلل النصي',
      DUPLICATE_WAYBILL: 'رقم بوليصة مكرر في الملف (موجود أيضاً في الصف {rows})'
    },

    csvHeaders: ['الدرجة', 'صف إكسل', 'رقم البوليصة', 'الكود', 'السبب', 'النص الأصلي'],

    // Toasts
    toastInvalidFile: 'يُرجى رفع ملف .xlsx أو .xls صالح',
    toastSelectCustomerFirst: 'يرجى اختيار أو إضافة عميل في الخطوة 1 أولاً',
    toastMissingCols: 'توجد أعمدة مطلوبة مفقودة في الملف',
    toastParsedOk: 'تم تحليل {count} طلب ({type})',
    toastReadFailed: 'فشلت قراءة ملف الإكسل',
    toastSettingsReset: 'تمت استعادة الإعدادات الافتراضية لقالب المستودع',
    toastSettingsSaved: 'تم حفظ الإعدادات في التخزين المحلي',
    toastSyncedFromBase: 'تمت إعادة تحميل بيانات العملاء من ملف customers.json الأساسي',
    toastCustomerExists: 'العميل "{code}" موجود بالفعل — تم اختياره.',
    toastCustomerAdded: 'تمت إضافة العميل {code} ({count} SKU)',
    toastCustomerUpdated: 'تم تحديث العميل {code} في التخزين المحلي',
    toastCustomerDeleted: 'تم حذف العميل {code} من التخزين المحلي',
    toastCustomerCodeConflict: 'كود العميل "{code}" مستخدم بالفعل',
    toastCopiedJson: 'تم نسخ كود JSON للرموز غير المعروفة',
    toastCopyFailed: 'تعذّر النسخ — يرجى النسخ يدوياً من المربع',
    toastAddedUnknownSkus: 'تمت إضافة {count} رمز SKU إلى {code} لهذه الجلسة',
    toastExportedCsv: 'تم تصدير ملف الأخطاء CSV',
    toastNoCustomerTip: 'تنبيه: لم يتم اختيار عميل — سيُترك عمود كود الشاحن فارغاً.',
    toastDownloadedXlsx: 'تم تنزيل {file} ({count} صف)',
    toastExportFailed: 'فشل التصدير: {detail}',
    toastDownloadedCustomers: 'تم تنزيل ملف customers.json المحدّث',
    toastManualSkuAdded: 'تمت إضافة الرمز "{sku}" للصف {row}',
    toastManualSkuBulkAdded: 'تم تطبيق الرمز "{sku}" على {count} صفوف متطابقة',
    toastManualSkuRemoved: 'تم إلغاء الـ SKU اليدوي للصف {row}',
    toastManualSkusCleared: 'تم مسح جميع رموز SKU المضافة يدوياً',
    toastManualSkuRequired: 'يُرجى إدخال رمز SKU',
    toastManualQtyInvalid: 'الكمية يجب أن تكون عدداً صحيحاً موجباً',
    toastTableRowAdded: 'تمت إضافة صف جديد إلى الجدول',
    toastTableRowDeleted: 'تم حذف الصف من الجدول',
    toastTableEditsReset: 'تمت إعادة الجدول إلى البيانات الأصلية',
    toastDiscardedSingleError: 'تم تجاهل الخطأ في الصف {row}',
    toastDiscardedAllErrors: 'تم تجاهل {count} خطأ — جاهز لتنزيل {valid} صف صحيح',
    toastRestoredDiscarded: 'تمت استعادة جميع الأخطاء المتجاهلة',

    footerBrand: '© J&T Express — محوّل أوامر الصرف للمستودع',
    footerNote: 'تتم معالجة جميع ملفات إكسل محلياً بالكامل داخل المتصفح. لا يتم رفع أو حفظ أي بيانات طلبات على أي خادم.',

    // Floating Help Rabbit & Step-by-Step User Guide
    helpFabLabel: 'مساعدة؟',
    helpFabAria: 'فتح دليل الاستخدام خطوة بخطوة وفيديو الشرح',
    helpModalTitle: 'دليل استخدام محوّل طلبات المستودع',
    helpModalSubtitle: 'شرح تفصيلي خطوة بخطوة لتحويل ملفات VIP و JMS إلى شيت المستودع',
    helpCloseBtn: 'فهمت، إغلاق',
    helpVideoTitle: 'فيديو الشرح العملي',
    helpVideoSubtitle: 'شاهد شرحاً سريعاً لطريقة استخدام الموقع بالكامل',
    helpVideoEmptyTitle: 'لم يتم إرفاق فيديو الشرح بعد',
    helpVideoEmptyDesc: 'عند وضع ملف الفيديو في المسار video/tutorial.mp4 (أو video/tutorial.webm) سيظهر هنا تلقائياً — ويمكنك أيضاً معاينة فيديو من جهازك الآن.',
    helpVideoPreviewLocal: 'معاينة فيديو من الجهاز',
    helpVideoLoadedLocal: 'جارٍ عرض فيديو محلي: {file}',
    helpStepsSectionTitle: 'شرح الاستخدام خطوة بخطوة',
    helpFormatsTitle: 'الصيغ المدعومة تلقائياً لقراءة الـ SKU',
    helpFormatsSubtitle: 'يتعرف المحوّل تلقائياً على جميع هذه الصيغ من عمود معلومات الالتقاط أو الملاحظات:',
    helpSteps: [
      {
        title: 'اختيار العميل أو إضافة عميل جديد (إلزامي)',
        summary: 'ابدأ باختيار العميل في الخطوة 1 حتى يتم وضع كود الشاحن (Shipper Code) تلقائياً في كل صف عند التصدير.',
        bullets: [
          'اضغط على خانة البحث عن العميل واختر العميل المطلوب بالكود أو الاسم (مثل EG01-EG021).',
          'إذا لم يكن العميل موجوداً، اضغط «+ عميل جديد»، أدخل كود العميل / الشاحن فقط (ورموز الـ SKU اختيارياً)، ثم اضغط «إضافة واختيار العميل».',
          'الخطوة 2 (رفع الملف) تبقى مقفلة حتى تختار عميلاً، وذلك لمنع تصدير شيت بدون كود الشاحن.',
          'من شريط العميل المحدد يمكنك عرض رموز الـ SKU المسجلة أو تعديل بيانات العميل أو حذفه.'
        ]
      },
      {
        title: 'رفع شيت الطلبات (VIP أو JMS)',
        summary: 'ارفع ملف الإكسل (.xlsx أو .xls) المُصدَّر مباشرةً من نظام J&T VIP (عربي أو إنجليزي أو صيني) أو JMS.',
        bullets: [
          'اسحب الملف وأفلته داخل المربع المخصص، أو اضغط «تصفّح الملفات» لاختياره من جهازك.',
          'يتعرف الموقع تلقائياً على نوع الملف (VIP أو JMS) ويتحقق من وجود الأعمدة المطلوبة (رقم البوليصة، معلومات الالتقاط، الملاحظات).',
          'تتم المعالجة بالكامل محلياً داخل متصفحك — لا يتم إرسال أو رفع أي بيانات طلبات لأي خادم خارجي.'
        ]
      },
      {
        title: 'مراجعة وتعديل كل الأصناف مباشرةً في الجدول',
        summary: 'تظهر جميع الأصناف المستخرجة في جدول المراجعة ويمكنك تعديل أي خانة قبل التنزيل.',
        bullets: [
          'استخدم خانة البحث وفلتر الحالة (الكل / السليم / التحذيرات / الأخطاء) للوصول لأي بوليصة أو SKU بسرعة.',
          'اضغط داخل أي خانة في رقم البوليصة أو كود الصنف (SKU) أو الكمية لتعديلها مباشرةً — يتم حفظ التعديل وتصديره تلقائياً.',
          'اضغط على السهم ▾ داخل خانة الـ SKU لاختيار رمز جاهز من قائمة العميل أو من الرموز الموجودة بالفعل في الشيت.',
          'يمكنك إضافة صف جديد عبر «+ إضافة صف»، أو حذف أي صف بزر ×، أو التراجع عن تعديلات الجدول عبر «إلغاء التعديلات»، أو إظهار عمود الحالة والنص الأصلي عبر «عرض التفاصيل».'
        ]
      },
      {
        title: 'تصحيح الأخطاء أو تجاهلها والتعامل مع التحذيرات',
        summary: 'التحذيرات (باللون الأصفر) لا تمنع التنزيل، أما الأخطاء (باللون الأحمر) فيجب تصحيحها أو تجاهلها أولاً.',
        bullets: [
          'لتصحيح صنف بدون SKU أو بكمية غير صالحة أو بدون بوليصة: اكتب الكود والكمية (أو اختر الـ SKU من السهم ▾) مباشرةً داخل بطاقة الخطأ واضغط «إضافة SKU» أو «تصحيح».',
          'عند تكرار نفس المنتج المفقود في أكثر من صف، فعّل خيار «تطبيق على كل الصفوف المتطابقة» لتصحيحها جميعاً بضغطة واحدة مع الاحتفاظ بكمية كل صف.',
          'لتجاهل الصفوف المعيبة وتنزيل الصفوف الصحيحة فقط: اضغط «تجاهل» على خطأ محدد، أو اضغط «تجاهل كل الأخطاء» / «تجاهل الأخطاء وإبقاء الصحيح». ويمكنك التراجع في أي وقت عبر «استعادة الكل».',
          'في مربع الرموز غير المعروفة يمكنك الضغط على «إضافة للعميل (للجلسة)» لحفظ الرموز الجديدة للعميل، أو تنزيل تقرير الأخطاء بصيغة CSV عبر «تصدير الأخطاء CSV».'
        ]
      },
      {
        title: 'تنزيل شيت المستودع وضبط الإعدادات',
        summary: 'بعد معالجة الأخطاء أو تجاهلها، اضغط «تنزيل شيت المستودع» للحصول على ملف الإكسل الجاهز للرفع على النظام.',
        bullets: [
          'يُصدَّر الملف بصيغة .xlsx مطابقة تماماً لقالب المستودع الرسمي (48 عموداً — ورقة 出库单导入) بصف مستقل لكل SKU مع الحفاظ على التنسيقات والتواريخ والقوائم المنسدلة.',
          'من زر «الإعدادات» في الشريط العلوي يمكنك تعديل القيم الافتراضية (كود المستودع، المستلم، العنوان، شركة الشحن، التواريخ) أو تفعيل «دمج رموز SKU المكررة داخل نفس البوليصة».',
          'عند إضافة أو تعديل عملاء أو رموز SKU تظهر علامة تنبيه على زر «customers.json» بالأعلى — نزّل الملف وأرسله للمسؤول لتحديث القائمة المشتركة.'
        ]
      }
    ],
    helpFormatExamples: [
      { label: 'صيغة VIP الثلاثية', example: 'اسم المنتج * 2 * Tb-6000' },
      { label: 'أزواج متعددة بـ * وفواصل', example: 'H6224001450129*1 - H6224001450051*1' },
      { label: 'صيغة الكود والكمية بنقطتين', example: '411-1:عسل جينسينج,403-2:خلطه الجينسينج' },
      { label: 'صيغة + عند عدم وجود *', example: 'otaderol plus+3' },
      { label: 'بيانات JMS بصيغة JSON', example: '[{"sku":"Tb-6000","quantity":2}]' }
    ]
  },

  zh: {
    _dir: 'ltr',
    _name: '中文',
    _short: '中文',
    pageTitle: 'J&T Express — 仓库出库单转换工具',
    brandSubtitle: '将 VIP 或 JMS 订单转换为仓库出库单导入表',
    brandTitle: '仓库出库单转换工具',
    wmsBadge: 'WMS 工具',
    btnCustomersJson: 'customers.json',
    btnCustomersJsonTitle: '下载包含本次会话新增客户与 SKU 的 customers.json',
    btnSettings: '设置',
    langLabel: '语言',
    themeLabel: '主题',
    themeLight: '浅色',
    themeDark: '深色',
    themeSystem: '跟随系统',

    // Stepper
    step1Title: '选择客户',
    step1SubDefault: '选择货主编码',
    step2Title: '上传表格',
    step2SubDefault: 'VIP 或 JMS .xlsx',
    step3Title: '核对预览',
    step3SubDefault: '核对 SKU 与异常',
    step3SubDone: '已解析并校验',
    step4Title: '下载导出',
    step4SubDefault: '导出出库单导入表',
    step4SubReady: '可立即下载',

    // Settings panel
    settingsTitle: '模板与导出设置',
    settingsSavedBadge: '已本地保存',
    settingsSubtitle: '所有仓库模板默认值均已预填，仅在需要时修改。',
    btnResetDefaults: '恢复默认',
    btnSaveSettings: '保存并关闭',
    ariaCloseSettings: '关闭设置',

    // Persistent customers.json vs localStorage mismatch banner
    catalogMismatchTitle: '本地客户数据与 customers.json 不一致 — 请联系管理员更新。',
    catalogMismatchDiffAdded: '新增：{list}',
    catalogMismatchDiffModified: '已修改：{list}',
    catalogMismatchDiffDeleted: '已删除：{list}',

    // Customer edit & delete
    btnEditCustomer: '编辑',
    btnDeleteCustomer: '删除',
    editCustomerModalTitle: '编辑客户',
    btnSaveCustomer: '保存客户',
    editCustomerSkusLabel: '客户 SKU 列表',
    btnAddSkuRow: '+ 添加 SKU',
    skuColCode: 'SKU 编码',
    skuColLabel: '名称（可选）',
    skuColAliases: '别名（用逗号分隔）',
    editCustomerIgnoredLabel: '忽略名称（每行一个 — 无 SKU 的数字服务项）',
    confirmDeleteCustomer: '确定从本地存储中删除客户 “{code}”（{name}）吗？',
    confirmDeleteCustomerCodeOnly: '确定从本地存储中删除客户 “{code}” 吗？',
    toggleMergeTitle: '合并同一运单内的重复 SKU',
    toggleMergeDesc: '将同一运单内相同的 SKU 合并为一行并累加数量（默认关闭）。',
    toggleValidOnlyTitle: '存在错误时允许仅导出有效行',
    toggleValidOnlyDesc: '关闭时（默认），存在阻塞错误将禁用下载按钮，直至修正。',

    // Template field labels
    fields: {
      'Warehouse Code': '仓库编码',
      'Outbound Order Type': '出库单类型',
      'Receiver': '收件人',
      'Phone No.': '联系电话',
      'Country': '国家',
      'Province': '省/州',
      'City': '城市',
      'District': '区/县',
      'Detailed Address': '详细地址',
      'Short Address': '短地址',
      'Order Payment Time': '订单支付时间',
      'Promised Delivery Time': '承诺送达时间',
      'Carrier': '承运商',
      'Inventory Status': '库存状态',
      'Production Date': '生产日期',
      'Expiry Date': '失效日期',
      'Inbound Date': '入库日期',
      'Production Batch No.': '生产批次号',
      'Production Batch': '生产批次'
    },

    // Step 1: Customer
    customerHeading: '选择客户',
    customerSubtitle: '选择已有客户或新增客户',
    btnNewCustomer: '新增客户',
    customerSearchLabel: '搜索或选择客户',
    customerSearchPlaceholder: '输入货主编码或名称（如 EG01-EG021、Fayroz）...',
    ariaClearCustomer: '清除已选客户',
    noCustomerMatches: '未找到匹配 “{query}” 的客户',
    btnAddNewInline: '+ 新增客户',
    badgeNew: '新增',
    skuCountShort: '{count} 个 SKU',
    customerMetaSkus: '{count} 个 SKU',
    customerMetaSkusPlural: '{count} 个 SKU',
    customerMetaAliases: '{count} 个别名',
    customerMetaAliasesPlural: '{count} 个别名',
    customerMetaIgnored: '{count} 个忽略项',
    btnViewSkus: '查看 SKU',
    btnHideSkus: '收起 SKU',
    newCustomerFormTitle: '新增客户（当前会话）',
    btnCancel: '取消',
    newCustomerCodeLabel: '客户 / 货主编码 *',
    newCustomerCodePlaceholder: '例如：EG01-EG099',
    newCustomerNameLabel: '客户名称 *',
    newCustomerNamePlaceholder: '例如：示例店铺',
    newCustomerSkusLabel: '已知 SKU（可选 — 每行一个或用逗号分隔）',
    newCustomerSkusHint: '未提供 SKU 列表时，系统将使用规则提取并标记为未校验。',
    btnAddSelectCustomer: '添加并选择客户',
    skuPanelTitle: '客户已登记 SKU',
    skuCountRatio: '{shown} / {total} 个 SKU',
    skuFilterPlaceholder: '筛选 SKU、名称或别名...',
    skuAliasTag: '别名: {alias}',
    skuEmptyNone: '尚未登记任何 SKU，将使用规则提取。',
    skuEmptyFilter: '没有匹配的 SKU。',
    skuIgnoredCount: '忽略名称：{count} 项',
    skuIgnoredNone: '无忽略名称',
    btnDownloadCustomers: '下载 customers.json',

    // Step 2: Upload
    uploadHeading: '上传订单表格',
    uploadLockedNotice: '请先在第 1 步选择或新增客户，然后再上传订单表格。',
    uploadSubtitle: '支持 J&T VIP（英文、阿拉伯语、中文）和 JMS 导出表 — 自动识别',
    dropZonePromptPrefix: '将订单文件拖拽到此处',
    dropZoneOr: '或',
    dropZoneBrowse: '浏览文件',
    dropZoneSubAccepts: '支持格式：',
    dropZoneSubAnd: '、',
    dropZoneSubColumns: '支持 J&T VIP 或 JMS',
    stripFileLabel: '文件：',
    stripDetectedType: '识别类型：',
    stripTotalOrders: '订单总数：',
    stripTotalItems: '明细总数：',
    stripValidation: '校验结果：',
    validationPassed: '通过',
    validationWarnings: '有警告',
    validationErrors: '有错误',
    previewFirst10: '预览（前 10 条明细）',
    previewAllItems: '全部明细 ({count})',
    btnShowAllItems: '显示全部明细',
    btnShowFirst10: '仅看前 10 条',
    btnShowDetails: '显示详情列',
    btnHideDetails: '隐藏详情列',
    btnAddTableRow: '+ 添加行',
    btnResetTableEdits: '重置修改',
    ariaDeleteRow: '删除此行',
    tableWaybillPlaceholder: '运单号...',
    tableSkuPlaceholder: 'SKU...',
    issuesHeading: '异常与警告（{count}）',
    issuesErrorsPill: '错误（{count}）',
    issuesWarningsPill: '警告（{count}）',
    issueRowLabel: '第 {row} 行',
    issueWaybillLabel: '运单号：{waybill}',
    btnDownloadWarehouseSheet: '下载仓库出库表',
    ordersCountLabel: '{count} 条订单',
    detectedBadge: '已识别：{type}',
    sheetTypeJms: 'JMS',
    sheetTypeVip: 'VIP（{lang}）',
    langNameEnglish: '英文',
    langNameArabic: '阿拉伯语',
    langNameChinese: '中文',

    // Progress & Fatal Errors
    progressReading: '正在读取 {file}...',
    progressValidatingCols: '正在校验必需列...',
    progressParsing: '正在解析 {count} 条订单...',
    progressParsedCount: '已解析 {done} / {total} 条订单...',
    progressValidatingOut: '正在校验输出...',
    progressDone: '完成',
    loaderInitializing: '正在加载转换工具...',
    loaderGeneratingSheet: '正在生成仓库出库表...',
    errInitTitle: '初始化失败',
    errInitMsg: '无法加载应用配置文件。如通过 file:// 直接打开，请通过本地 HTTP 服务或 GitHub Pages 访问。（{detail}）',
    errInvalidFileTitle: '文件格式无效',
    errInvalidFileMsg: '“{file}” 不是有效的 Excel 文件。请上传 J&T VIP 或 JMS 导出的 .xlsx / .xls 文件。',
    errMissingColsTitle: '缺少必需列',
    errMissingColsMsg: '表格必须包含运单编号、客户拣货信息和备注列。缺少：{missing}。当前表头：{found}。',
    errEmptySheetTitle: '表格为空',
    errEmptySheetMsg: '表格仅包含表头，没有订单数据行。',
    errReadTitle: '无法读取工作簿',
    errReadGeneric: '读取 Excel 文件时发生未知错误。',
    errMissingFieldWaybill: '运单编号',
    errMissingFieldPickup: '客户拣货信息',
    errMissingFieldRemarks: '备注',
    noHeadersFound: '（未找到表头）',

    // KPIs & Download CTA
    kpiOrders: '订单数',
    kpiOrdersSub: '{ok} 正常 • {warn} 警告 • {err} 错误',
    kpiItems: '明细行数',
    kpiItemsSub: '共 {units} 件',
    kpiItemsSubIgnored: '共 {units} 件 • 已忽略 {ignored} 项',
    kpiWarnings: '警告数',
    kpiWarningsSubUnknown: '{count} 个未知/未校验 SKU',
    kpiWarningsSubNone: '无未知 SKU',
    kpiErrors: '错误数',
    kpiErrorsSubZero: '无阻塞错误',
    kpiErrorsSubAffected: '涉及 {count} 条订单',
    exportCardTitle: '4. 导出表格',
    btnDownloadXlsx: '下载 .xlsx',
    btnGeneratingXlsx: '正在生成 .xlsx...',
    downloadHintNoRows: '没有可导出的有效明细行',
    downloadHintNeedCustomer: '下载前请先在第 1 步选择或新增客户',
    downloadHintBlocked: '存在 {count} 个阻塞错误（或在设置中开启仅导出有效行）',
    downloadHintInvalidEdits: '下载前请修正表格中的 {count} 行无效或空白内容',
    downloadHintValidOnly: '将导出 {count} 条有效行（跳过报错订单）',
    downloadHintReady: '就绪：共 {count} 行可导出',

    // Unknown SKUs panel
    unknownSkusTitle: '检测到未知或未校验的 SKU',
    unknownSkusDesc: '表格仍可正常下载。您可复制下方 JSON 片段以添加到 data/customers.json。',
    btnCopyJson: '复制为 JSON',
    btnAddToSession: '添加到当前客户（本次会话）',
    btnAddToSessionNeedCustomer: '请先选择或新增客户',
    badgeUnknown: '未知',
    badgeUnverified: '未校验',
    unknownWaybills: '运单：{list}',
    unknownMoreWaybills: '（等共 +{count} 单）',
    unitsLabel: '{count} 件',

    // Manual SKU assignment for missing rows
    manualSkuPlaceholder: '输入 SKU...',
    manualQtyPlaceholder: '数量',
    manualSkuAria: '手动 SKU 编码',
    skuPickerToggleAria: '从列表选择 SKU',
    skuPickerEmpty: '没有匹配的 SKU',
    skuPickerSheetTag: '表格中已有',
    manualQtyAria: '数量',
    btnAddManualSku: '添加 SKU',
    btnFixError: '修正',
    manualWaybillPlaceholder: '输入运单号...',
    toastManualWaybillAdded: '已为第 {row} 行设置运单号 “{waybill}”',
    toastManualWaybillRequired: '请输入运单编号',
    manualApplyMatching: '应用到全部 {count} 条相同商品',
    badgeManual: '手动',
    manualSkusTitle: '已手动添加的 SKU（{count}）',
    btnClearManualSkus: '全部清除',
    btnUndoManualSku: '撤销',
    btnDiscardAllErrors: '忽略全部错误',
    btnDiscardError: '忽略',
    btnDiscardErrorsKeepValid: '忽略错误并保留有效行',
    discardedErrorsBanner: '已忽略 {count} 条错误/缺失记录',
    btnRestoreDiscarded: '全部恢复',

    // Review workspace tabs, filters, tables
    tabPreview: '明细预览',
    tabIssues: '错误与警告',
    tableSearchPlaceholder: '搜索运单号、SKU 或原文...',
    filterAll: '全部状态',
    filterOk: '仅正常',
    filterWarning: '仅警告',
    filterError: '仅错误',
    btnExportCsv: '导出错误 CSV',
    colRow: '行号',
    colWaybill: '运单号',
    colSku: '货品编码 (SKU)',
    colQty: '数量',
    colSource: '来源',
    colStatus: '状态',
    colOrigItemText: '原始商品文本',
    colSeverity: '级别',
    colReason: '原因',
    colOrigText: '原始文本',
    badgeOk: '正常',
    badgeWarning: '警告',
    badgeOrderErr: '订单错误',
    badgeError: '错误',
    sourcePickup: '拣货信息',
    sourceRemarks: '备注',
    aliasTooltip: '由别名 {alias} 自动映射',
    emptyPreviewFilter: '没有符合当前筛选条件的明细。',
    emptyIssuesNone: '没有发现任何错误或警告！',
    emptyIssuesFilter: '没有符合当前筛选条件的异常记录。',
    paginationInfo: '显示第 {start}–{end} 条，共 {total} 条明细（第 {page} / {pages} 页）',
    btnPrev: '上一页',
    btnNext: '下一页',

    // Parser / Validator dynamic issue reasons
    issueReasons: {
      MISSING_WAYBILL: '缺少运单编号',
      EMPTY_ORDER: '客户拣货信息和备注均为空，未找到商品',
      EMPTY_ALL_IGNORED: '未找到可发货商品（所有条目均在忽略列表中）',
      MISSING_SKU: '商品缺少 SKU 编码',
      INVALID_QTY: '数量 “{qty}” 必须为正整数',
      DEFAULT_QTY: '缺少数量，已默认为 1',
      UNKNOWN_SKU: 'SKU “{sku}” 不在该客户的 SKU 列表中',
      UNVERIFIED_SKU: 'SKU “{sku}” 未校验（当前客户无 SKU 列表）',
      MALFORMED_JSON_FALLBACK: '拣货信息中的 JSON 格式异常或截断，已回退至文本解析',
      DUPLICATE_WAYBILL: '表格中存在重复运单号（同时出现在第 {rows} 行）'
    },

    csvHeaders: ['级别', 'Excel 行号', '运单号', '代码', '原因', '原始文本'],

    // Toasts
    toastInvalidFile: '请上传有效的 .xlsx 或 .xls 文件',
    toastSelectCustomerFirst: '请先在第 1 步选择或新增客户',
    toastMissingCols: '表格缺少必需列',
    toastParsedOk: '已解析 {count} 条订单（{type}）',
    toastReadFailed: '读取 Excel 文件失败',
    toastSettingsReset: '已恢复仓库模板默认设置',
    toastSettingsSaved: '设置已保存到本地存储',
    toastSyncedFromBase: '已从基础 customers.json 重新加载客户数据',
    toastCustomerExists: '客户 “{code}” 已存在 — 已自动选中。',
    toastCustomerAdded: '已添加客户 {code}（{count} 个 SKU）',
    toastCustomerUpdated: '已在本地存储中更新客户 {code}',
    toastCustomerDeleted: '已从本地存储中删除客户 {code}',
    toastCustomerCodeConflict: '客户编码 “{code}” 已存在',
    toastCopiedJson: '已复制未知 SKU 的 JSON 片段',
    toastCopyFailed: '复制失败 — 请从预览框手动复制',
    toastAddedUnknownSkus: '已为 {code} 添加 {count} 个 SKU（本次会话有效）',
    toastExportedCsv: '已导出异常列表 CSV',
    toastNoCustomerTip: '提示：未选择客户 — 货主编码列将留空。',
    toastDownloadedXlsx: '已下载 {file}（共 {count} 行明细）',
    toastExportFailed: '导出失败：{detail}',
    toastDownloadedCustomers: '已下载更新后的 customers.json',
    toastManualSkuAdded: '已为第 {row} 行添加 SKU “{sku}”',
    toastManualSkuBulkAdded: '已将 SKU “{sku}” 应用到 {count} 条相同商品',
    toastManualSkuRemoved: '已移除第 {row} 行的手动 SKU',
    toastManualSkusCleared: '已清除所有手动添加的 SKU',
    toastManualSkuRequired: '请输入 SKU 编码',
    toastManualQtyInvalid: '数量必须为正整数',
    toastTableRowAdded: '已在表格中添加新行',
    toastTableRowDeleted: '已从表格中删除该行',
    toastTableEditsReset: '已将表格恢复为原始解析数据',
    toastDiscardedSingleError: '已忽略第 {row} 行的错误',
    toastDiscardedAllErrors: '已忽略 {count} 条错误 — 共 {valid} 行有效记录可下载',
    toastRestoredDiscarded: '已恢复所有被忽略的错误',

    footerBrand: '© J&T Express — 仓库出库单转换工具',
    footerNote: '所有 Excel 处理均 100% 在浏览器本地完成，不会向任何服务器上传或保存订单数据。',

    // Floating Help Rabbit & Step-by-Step User Guide
    helpFabLabel: '使用帮助',
    helpFabAria: '打开分步使用指南与教学视频',
    helpModalTitle: '仓库出库单转换工具使用指南',
    helpModalSubtitle: '手把手教您将 VIP 与 JMS 订单表转换为标准仓库出库导入表',
    helpCloseBtn: '知道了',
    helpVideoTitle: '视频操作演示',
    helpVideoSubtitle: '观看完整流程的快速演示视频',
    helpVideoEmptyTitle: '暂未上传教学视频',
    helpVideoEmptyDesc: '将视频文件放置为 video/tutorial.mp4（或 video/tutorial.webm）后即可在此自动播放；您也可以先预览本地视频文件。',
    helpVideoPreviewLocal: '预览本地视频',
    helpVideoLoadedLocal: '正在预览本地视频：{file}',
    helpStepsSectionTitle: '分步操作说明',
    helpFormatsTitle: '自动识别的订单明细格式',
    helpFormatsSubtitle: '系统可自动从“客户拣货信息”或“备注”列中解析以下所有格式：',
    helpSteps: [
      {
        title: '选择或新增客户（必选）',
        summary: '先在第 1 步选择客户，确保导出的每一行都自动填入正确的货主编码（Shipper Code）。',
        bullets: [
          '点击客户搜索框，按编码或名称选择已有客户（例如 EG01-EG021）。',
          '若列表中没有该客户，点击“+ 新增客户”，输入客户/货主编码（可选填写已知 SKU）后点击“添加并选择客户”。',
          '在选定客户前，第 2 步文件上传区域会保持锁定，避免导出缺失货主编码的表格。',
          '在已选客户栏中可查看已登记 SKU、编辑客户信息或删除本地客户。'
        ]
      },
      {
        title: '上传 VIP 或 JMS 订单表格',
        summary: '上传从 J&T VIP（英文、阿拉伯语或中文）或 JMS 导出的 .xlsx / .xls 表格。',
        bullets: [
          '将表格直接拖拽到虚线框内，或点击“浏览文件”从电脑中选择文件。',
          '系统会自动识别表格类型（VIP 或 JMS）并校验必需列（运单编号、客户拣货信息、备注）。',
          '所有解析与生成均 100% 在本地浏览器内完成，不会上传任何订单数据到外部服务器。'
        ]
      },
      {
        title: '在明细表中核对并直接编辑所有行',
        summary: '所有解析出的明细都会完整显示在核对表中，导出前可随时修改。',
        bullets: [
          '使用搜索框和状态筛选（全部 / 正常 / 警告 / 错误）快速定位任意运单或 SKU。',
          '直接点击任意运单号、SKU 或数量单元格即可在线修改，导出时将自动应用您的修改。',
          '点击 SKU 输入框内的 ▾ 箭头，可直接从客户已登记 SKU 或当前表格已识别 SKU 中选择。',
          '支持点击“+ 添加行”新增明细、点击 × 删除行、点击“重置修改”还原表格、点击“显示详情列”查看状态与原始文本。'
        ]
      },
      {
        title: '修正或忽略异常与警告',
        summary: '黄色警告不会阻止下载；红色错误需要先修正或忽略后才能导出。',
        bullets: [
          '修正缺少 SKU、数量无效或缺少运单号：直接在红色错误卡片中输入正确信息（或点击 ▾ 选择 SKU），再点击“添加 SKU”或“修正”。',
          '若多条记录缺少同一商品的 SKU，勾选“应用到全部相同商品”即可一键批量补齐，同时保留各自原数量。',
          '若只想导出正确行：可点击单条错误上的“忽略”，或点击“忽略全部错误”/“忽略错误并保留有效行”，随时可点击“全部恢复”撤销。',
          '在“未知 SKU”区域可一键添加到当前客户，也可点击“导出错误 CSV”下载异常清单。'
        ]
      },
      {
        title: '下载仓库出库导入表与设置管理',
        summary: '处理完所有错误后，点击“下载仓库出库表”即可生成标准 WMS 导入文件。',
        bullets: [
          '导出的 .xlsx 完全遵循官方 48 列仓库模板（出库单导入），每个 SKU 独立成行，保留样式、日期格式和下拉校验。',
          '点击顶部“设置”可调整默认字段（仓库编码、收件人、地址、承运商、日期等），或开启“合并同一运单内的重复 SKU”。',
          '若新增或修改了客户/SKU，顶部“customers.json”按钮会显示黄色提示图标，下载后交由管理员更新共享配置即可。'
        ]
      }
    ],
    helpFormatExamples: [
      { label: 'VIP 三段式', example: '商品名称 * 2 * Tb-6000' },
      { label: '多组 * 紧凑格式', example: 'H6224001450129*1 - H6224001450051*1' },
      { label: '冒号 SKU-数量格式', example: '411-1:商品名称,403-2:商品名称' },
      { label: '无 * 时自动识别 +', example: 'otaderol plus+3' },
      { label: 'JMS JSON 拣货列表', example: '[{"sku":"Tb-6000","quantity":2}]' }
    ]
  }
};

let currentLang = 'ar';

export function loadSavedLang(storage = globalThis.localStorage) {
  try {
    const saved = storage?.getItem(LANG_STORAGE_KEY);
    if (saved && SUPPORTED_LANGS.includes(saved)) return saved;
  } catch {
    // Ignore
  }
  return 'ar';
}

export function saveLang(lang, storage = globalThis.localStorage) {
  if (!SUPPORTED_LANGS.includes(lang)) return;
  currentLang = lang;
  try {
    storage?.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore
  }
}

export function getLang() {
  return currentLang;
}

export function setLang(lang, storage = globalThis.localStorage) {
  const next = SUPPORTED_LANGS.includes(lang) ? lang : 'ar';
  saveLang(next, storage);
  if (typeof document !== 'undefined') {
    const dict = TRANSLATIONS[next];
    document.documentElement.lang = next;
    document.documentElement.dir = dict._dir;
    document.title = dict.pageTitle;
  }
  return next;
}

/**
 * Translate a key with optional {param} interpolation.
 */
export function t(key, params = {}) {
  const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  let template = dict[key];
  if (template === undefined) {
    template = TRANSLATIONS.en[key] ?? key;
  }
  if (typeof template !== 'string') return String(template);
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    params[k] !== undefined && params[k] !== null ? String(params[k]) : `{${k}}`
  );
}

/**
 * Translate a warehouse template column name for the Settings panel.
 */
export function tField(fieldName) {
  const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  return dict.fields?.[fieldName] || fieldName;
}

/**
 * Translate a detected sheet type object into the current UI language.
 */
export function tSheetType(sheetType) {
  if (!sheetType) return '';
  if (sheetType.system === 'JMS') {
    return t('sheetTypeJms');
  }
  const langKey =
    sheetType.language === 'Arabic'
      ? 'langNameArabic'
      : sheetType.language === 'Chinese'
        ? 'langNameChinese'
        : 'langNameEnglish';
  return t('sheetTypeVip', { lang: t(langKey) });
}

/**
 * Translate a parser or validator issue using its structured code + meta.
 */
export function tIssueReason(issue) {
  const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  const reasons = dict.issueReasons || TRANSLATIONS.en.issueReasons;
  const tpl = reasons[issue.code];
  if (!tpl) return issue.reason || issue.code;
  const meta = issue.meta || {};
  return tpl.replace(/\{(\w+)\}/g, (_, k) => {
    if (k === 'sku') return meta.sku ?? issue.sku ?? '';
    if (k === 'qty') return meta.qty ?? '';
    if (k === 'rows') return Array.isArray(meta.otherRows) ? meta.otherRows.join(', ') : (meta.rows ?? '');
    return meta[k] ?? '';
  });
}

/**
 * Translate all declarative DOM nodes carrying data-i18n, data-i18n-placeholder,
 * data-i18n-title, or data-i18n-aria attributes.
 */
export function applyStaticTranslations(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.getAttribute('data-i18n'));
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
  });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
  });
}
