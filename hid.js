const HID = require('node-hid');
const { execFile } = require('child_process');
const { promisify } = require('util');
const execFileAsync = promisify(execFile);
const path = require('path');

const RAW_USAGE_PAGE = 0xFF60;
const RAW_USAGE = 0x61;
const VENDOR_USAGE_PAGE = 0xFF00;
const VENDOR_USAGE = 0x01;
const REPORT_SIZE = 32; // RAW_EPSIZE
const REPORT_ID = 0x00; // Node-HID expects leading reportId on Windows

// Path to Python script inside the app folder
const PYTHON_SCRIPT = path.join(__dirname, 'hidsend.py');

function listDevices() {
  return HID.devices();
}

function summarizeDevice(dev) {
  if (!dev) return null;
  return {
    path: dev.path,
    vendorId: dev.vendorId,
    productId: dev.productId,
    interface: dev.interface,
    usagePage: dev.usagePage,
    usage: dev.usage,
    manufacturer: dev.manufacturer,
    product: dev.product
  };
}

function findDevice(vendorId, productId) {
  const devices = HID.devices().filter(d => d.vendorId === vendorId && d.productId === productId);
  if (devices.length === 0) return null;

  const rawHid = devices.find(d => d.usagePage === RAW_USAGE_PAGE && d.usage === RAW_USAGE);
  if (rawHid) return rawHid;

  const vendorHid = devices.find(d => d.usagePage === VENDOR_USAGE_PAGE && d.usage === VENDOR_USAGE);
  if (vendorHid) return vendorHid;

  return devices[0];
}

function waitForResponse(device, timeout = 1000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timeout waiting for response'));
    }, timeout);

    function onData(data) {
      if (!data || data.length === 0) return;
      cleanup();
      clearTimeout(timer);
      resolve(Buffer.from(data));
    }

    function onError(err) {
      cleanup();
      clearTimeout(timer);
      reject(err);
    }

    function cleanup() {
      device.removeListener('data', onData);
      device.removeListener('error', onError);
    }

    device.on('data', onData);
    device.on('error', onError);
  });
}

function buildReport(commandByte) {
  const out = Buffer.alloc(REPORT_SIZE + 1);
  out[0] = REPORT_ID;
  out[1] = commandByte & 0xFF; // Command byte (VIA forwards unrecognized commands > 0x0F)
  // remaining bytes stay zero
  return out;
}

function parseResponse(buffer) {
  if (!buffer || buffer.length < REPORT_SIZE) return null;
  const hasReportId = buffer[0] === REPORT_ID;
  const offset = hasReportId ? 1 : 0;
  return {
    success: buffer[offset] === 0x01, // VIA success marker
    cmd: buffer[offset + 1],
    state: buffer[offset + 2],
    raw: Array.from(buffer)
  };
}

async function sendCommand(vendorId, productId, commandByte) {
  const devInfo = findDevice(vendorId, productId);
  if (!devInfo) {
    throw new Error(`Device not found: ${vendorId.toString(16)}:${productId.toString(16)}`);
  }

  // Use Python script to send command (node-hid write() is broken on Windows)
  const vidHex = vendorId.toString(16).toUpperCase();
  const pidHex = productId.toString(16).toUpperCase();
  const cmdHex = commandByte.toString(16).padStart(2, '0');
  
  console.log(`[HID] Calling Python script: vid=${vidHex} pid=${pidHex} cmd=0x${cmdHex}`);
  
  try {
    const { stdout, stderr } = await execFileAsync('python', [
      PYTHON_SCRIPT,
      '--vid', vidHex,
      '--pid', pidHex,
      '--reportid', '00',
      '--cmd', cmdHex,
      '--feature', '00',
      '--value', '00'
    ]);
    
    console.log('[HID] Python stdout:', stdout);
    if (stderr) console.log('[HID] Python stderr:', stderr);
    
    // Wait for response from device
    const device = new HID.HID(devInfo.path);
    try {
      const responseBuffer = await waitForResponse(device, 1000);
      const response = parseResponse(responseBuffer) || { raw: Array.from(responseBuffer) };
      return { success: true, response, device: summarizeDevice(devInfo) };
    } finally {
      device.close();
    }
  } catch (error) {
    throw new Error(`Python script failed: ${error.message}`);
  }
}

module.exports = {
  listDevices,
  findDevice,
  sendCommand
};
