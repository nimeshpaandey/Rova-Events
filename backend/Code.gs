/**
 * ============================================================================
 * Rova Events — Complete CMS & Ticket Booking Backend (Google Apps Script)
 * ============================================================================
 * Setup:
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Paste this entire file into Code.gs and save.
 * 3. (Recommended) Go to Project Settings -> Script Properties and add:
 *      ADMIN_PASSWORD = your_strong_password
 *    (Falls back to DEFAULT_ADMIN_PASSWORD below if not set.)
 * 4. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 5. Copy the /exec Web App URL and paste it into js/config.js (scriptUrl).
 */

const CONFIG_SHEET_NAME = "Config";
const BOOKINGS_SHEET_NAME = "Bookings";
const SITE_ASSETS_FOLDER_NAME = "Rova_Site_Assets";
const SCREENSHOTS_FOLDER_NAME = "Rova_Payment_Screenshots";
const ORGANIZER_EMAIL = "rovaevents7@gmail.com";
const DEFAULT_ADMIN_PASSWORD = "ChangeMe@Rova2027";

function getAdminPassword_() {
  const prop = PropertiesService.getScriptProperties().getProperty("ADMIN_PASSWORD");
  return prop || DEFAULT_ADMIN_PASSWORD;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    }
  }
  return sheet;
}

function getOrCreateFolder_(folderName) {
  const folders = DriveApp.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(folderName);
}

/**
 * GET: Serves live JSON configuration from the Config sheet
 */
function doGet(e) {
  try {
    const sheet = getOrCreateSheet_(CONFIG_SHEET_NAME, ["Key", "Value", "UpdatedAt"]);
    const raw = sheet.getRange("B2").getValue();
    let config = null;
    if (raw) {
      config = JSON.parse(String(raw));
    }
    return jsonResponse_({ status: "success", config: config });
  } catch (err) {
    return jsonResponse_({ status: "error", message: err.toString() });
  }
}

/**
 * POST: Handles verifyAdmin, saveConfig, uploadAsset, and bookTicket
 */
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || "{}");
    const action = body.action || "bookTicket";

    if (action === "verifyAdmin") {
      return handleVerifyAdmin_(body);
    }
    if (action === "saveConfig") {
      return handleSaveConfig_(body);
    }
    if (action === "uploadAsset") {
      return handleUploadAsset_(body);
    }
    if (action === "bookTicket") {
      return handleTicketBooking_(body);
    }

    return jsonResponse_({ status: "error", message: "Unknown action: " + action });
  } catch (err) {
    return jsonResponse_({ status: "error", message: "Server error: " + err.toString() });
  }
}

function handleVerifyAdmin_(body) {
  if (!body.password || body.password !== getAdminPassword_()) {
    return jsonResponse_({ status: "error", message: "Invalid admin password." });
  }
  return jsonResponse_({ status: "success" });
}

function handleSaveConfig_(body) {
  if (!body.password || body.password !== getAdminPassword_()) {
    return jsonResponse_({ status: "error", message: "Unauthorized: Invalid admin password." });
  }
  if (!body.config || typeof body.config !== "object") {
    return jsonResponse_({ status: "error", message: "Missing config payload." });
  }

  const sheet = getOrCreateSheet_(CONFIG_SHEET_NAME, ["Key", "Value", "UpdatedAt"]);
  sheet.getRange("A2:C2").setValues([[
    "SITE_CONFIG_JSON",
    JSON.stringify(body.config),
    new Date().toISOString()
  ]]);

  return jsonResponse_({ status: "success", message: "Configuration saved." });
}

function handleUploadAsset_(body) {
  if (!body.password || body.password !== getAdminPassword_()) {
    return jsonResponse_({ status: "error", message: "Unauthorized: Invalid admin password." });
  }
  if (!body.fileBase64) {
    return jsonResponse_({ status: "error", message: "Missing file data." });
  }

  const folder = getOrCreateFolder_(SITE_ASSETS_FOLDER_NAME);
  const bytes = Utilities.base64Decode(body.fileBase64);
  const mime = body.mimeType || "image/jpeg";
  const fileName = body.fileName || ("rova_asset_" + Date.now() + ".jpg");
  const blob = Utilities.newBlob(bytes, mime, fileName);
  const file = folder.createFile(blob);

  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  // Direct embeddable Google Drive image URL
  const embedUrl = "https://lh3.googleusercontent.com/d/" + file.getId();
  return jsonResponse_({
    status: "success",
    fileId: file.getId(),
    url: embedUrl
  });
}

function handleTicketBooking_(body) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    const utr = String(body.utr || "").trim();
    if (!/^\d{12}$/.test(utr)) {
      return jsonResponse_({ status: "error", message: "UTR must be exactly 12 numeric digits." });
    }

    const headers = [
      "Timestamp",
      "Booking ID",
      "Event Name",
      "Name",
      "Phone",
      "Email",
      "Pass Type",
      "Quantity",
      "Amount (INR)",
      "UTR",
      "Screenshot URL",
      "Status"
    ];
    const sheet = getOrCreateSheet_(BOOKINGS_SHEET_NAME, headers);

    // Duplicate 12-digit UTR check (Column J = index 10)
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      const existingUtrs = sheet.getRange(2, 10, lastRow - 1, 1).getValues();
      for (let i = 0; i < existingUtrs.length; i++) {
        if (String(existingUtrs[i][0]).trim() === utr) {
          return jsonResponse_({
            status: "error",
            message: "This 12-digit UTR has already been submitted. Duplicate bookings are not allowed."
          });
        }
      }
    }

    // Upload payment screenshot to Drive
    let screenshotUrl = "";
    if (body.screenshotBase64) {
      const folder = getOrCreateFolder_(SCREENSHOTS_FOLDER_NAME);
      const bytes = Utilities.base64Decode(body.screenshotBase64);
      const mime = body.screenshotMimeType || "image/jpeg";
      const fileName = "UTR_" + utr + "_" + (body.screenshotFileName || "proof.jpg");
      const file = folder.createFile(Utilities.newBlob(bytes, mime, fileName));
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      screenshotUrl = file.getUrl();
    }

    const bookingId = "ROVA-" + Utilities.formatDate(new Date(), "Asia/Kolkata", "yyMMdd") + "-" + Math.floor(1000 + Math.random() * 9000);
    const timestamp = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");

    sheet.appendRow([
      timestamp,
      bookingId,
      body.eventName || "Rova Events",
      body.name || "",
      "'" + String(body.phone || ""),
      body.email || "",
      body.passType || "",
      Number(body.quantity || 1),
      Number(body.amount || 0),
      "'" + utr,
      screenshotUrl,
      "Pending Verification"
    ]);

    // Email notifications via MailApp
    sendBookingEmails_({
      bookingId: bookingId,
      eventName: body.eventName || "Rova Events",
      name: body.name || "Guest",
      phone: body.phone || "",
      email: body.email || "",
      passType: body.passType || "",
      quantity: body.quantity || 1,
      amount: body.amount || 0,
      utr: utr,
      screenshotUrl: screenshotUrl
    });

    return jsonResponse_({
      status: "success",
      bookingId: bookingId,
      message: "Booking confirmed and logged."
    });
  } finally {
    lock.releaseLock();
  }
}

function sendBookingEmails_(info) {
  // 1. Customer confirmation email
  if (info.email) {
    try {
      MailApp.sendEmail({
        to: info.email,
        subject: "Booking Received (" + info.bookingId + ") — " + info.eventName,
        body:
          "Hi " + info.name + ",\n\n" +
          "Thank you for booking with Rova Events! We have received your booking request and payment proof.\n\n" +
          "Booking ID: " + info.bookingId + "\n" +
          "Event: " + info.eventName + "\n" +
          "Pass Type: " + info.passType + "\n" +
          "Quantity: " + info.quantity + "\n" +
          "Amount Paid: INR " + info.amount + "\n" +
          "UTR Reference: " + info.utr + "\n\n" +
          "Our team will verify your UPI transaction and share your official entry pass shortly.\n\n" +
          "Warm regards,\nTeam Rova Events"
      });
    } catch (e) {}
  }

  // 2. Organizer alert email
  try {
    MailApp.sendEmail({
      to: ORGANIZER_EMAIL,
      subject: "[New Booking] " + info.bookingId + " | " + info.passType + " (INR " + info.amount + ")",
      body:
        "New ticket booking received on Rova Events:\n\n" +
        "Booking ID: " + info.bookingId + "\n" +
        "Name: " + info.name + "\n" +
        "Phone: " + info.phone + "\n" +
        "Email: " + info.email + "\n" +
        "Pass Type: " + info.passType + "\n" +
        "Quantity: " + info.quantity + "\n" +
        "Amount: INR " + info.amount + "\n" +
        "UTR: " + info.utr + "\n" +
        "Screenshot: " + info.screenshotUrl + "\n"
    });
  } catch (e) {}
}
