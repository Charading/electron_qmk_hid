SM App — Electron HID Toggle
=============================

Overview
--------
This small Electron app sends a simple vendor/raw HID report to a connected keyboard to toggle a GPIO pin. It's intentionally minimal and dark-themed.

How it works
------------
- The Electron main process uses `node-hid` to enumerate devices and send HID reports.
- The renderer UI calls functions exposed by `preload.js` which forward to the main process via IPC.
- The keyboard firmware needs to accept a small vendor HID/raw report and toggle the indicated pin.

Quick start
-----------
From the `X:\sm_app` folder:

```powershell
cd X:\sm_app
npm install
npm start
```

Notes
-----
- `node-hid` may require native build tools on Windows (Python + Visual Studio Build Tools) to compile. If you prefer not to install native dependencies, I can change the app to use WebHID instead.
- Default vendor/product are 0x1209 / 0xABCD — change in the UI or set `SM_VENDOR_ID` / `SM_PRODUCT_ID` environment variables (hex) if you prefer.

Report format
-------------
The default payload used by the app is: `[reportId, pin, value]` where `reportId` is the first byte and the keyboard handler must expect this layout.

Troubleshooting
---------------
- If `node-hid` can't open the device, try running the app as administrator or verify vendor/product IDs.
- If nothing happens, ensure firmware is listening for the report and toggles the GPIO.
