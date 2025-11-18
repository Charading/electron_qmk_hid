// DOM helpers
const $ = (id) => document.getElementById(id);

// Feature constants
// Send 'T' to perform a toggle action on the keyboard firmware.
const CMD_TOGGLE = 'T'.charCodeAt(0);

// Logging
function log(message, type = 'info') {
  const logDiv = $('log');
  const time = new Date().toLocaleTimeString();
  const entry = document.createElement('div');
  entry.className = `log-entry log-${type}`;
  entry.innerHTML = `<span class="log-time">[${time}]</span>${message}`;
  logDiv.insertBefore(entry, logDiv.firstChild);
  
  // Keep only last 100 entries
  while (logDiv.children.length > 100) {
    logDiv.removeChild(logDiv.lastChild);
  }
}

// Get device IDs from inputs
function getDeviceIds() {
  const vendorHex = $('vendorId').value.trim();
  const productHex = $('productId').value.trim();
  
  if (!vendorHex || !productHex) {
    throw new Error('Vendor ID and Product ID are required');
  }
  
  const vendorId = parseInt(vendorHex, 16);
  const productId = parseInt(productHex, 16);
  
  if (isNaN(vendorId) || isNaN(productId)) {
    throw new Error('Invalid hex values for Vendor/Product ID');
  }
  
  return { vendorId, productId };
}

// Toggle GPIO8
$('toggleGpio8').addEventListener('click', async () => {
  try {
    log('Toggling GPIO8...', 'info');
    const { vendorId, productId } = getDeviceIds();
    
    const result = await window.api.sendCommand({
      vendorId,
      productId,
      commandByte: CMD_TOGGLE
    });
    console.log('sendCommand result:', result);
    
    if (result && result.success) {
      const response = result.response || {};
      const dev = result.device || {};
      const respSuccess = response.success ? '✓' : '✗';
      const cmdHex = (typeof response.cmd === 'number') ? `0x${response.cmd.toString(16).padStart(2, '0')}` : 'n/a';
      const cmdChar = (typeof response.cmd === 'number' && response.cmd >= 32 && response.cmd < 127) ? String.fromCharCode(response.cmd) : '?';
      const stateStr = typeof response.state === 'number' ? response.state : 'n/a';
      const rawPreview = Array.isArray(response.raw) ? response.raw.slice(0, 12).map(n => (typeof n === 'number' ? n.toString(16).padStart(2, '0') : '??')).join(' ') : 'n/a';
      const usagePageHex = (dev && typeof dev.usagePage === 'number') ? `0x${dev.usagePage.toString(16).toUpperCase()}` : 'n/a';
      const usageHex = (dev && typeof dev.usage === 'number') ? `0x${dev.usage.toString(16).toUpperCase()}` : 'n/a';
      const devInfo = dev && dev.path ? `path=${dev.path} usagePage=${usagePageHex} usage=${usageHex} iface=${dev.interface}` : 'device info unavailable';
      const attemptNote = response.attempt ? ` [attempt=${response.attempt}]` : '';
      log(`${respSuccess} GPIO8 toggle response: success=${response.success} cmd=${cmdHex}('${cmdChar}') state=${stateStr}${attemptNote}`, response.success ? 'success' : 'error');
      log(`↳ Raw: ${rawPreview}`, 'info');
      log(`↳ Device: ${devInfo}`, 'info');
    } else {
      log(`✗ Failed: ${result.error}`, 'error');
    }
  } catch (error) {
    log(`✗ Error: ${error.message}`, 'error');
  }
});

// List HID devices
$('listDevices').addEventListener('click', async () => {
  try {
    log('Listing HID devices...', 'info');
    const result = await window.api.listDevices();
    
    if (result.success) {
      const { vendorId, productId } = getDeviceIds();
      const matches = result.devices.filter(d => d.vendorId === vendorId && d.productId === productId);

      if (matches.length === 0) {
        log(`No devices found for VID=0x${vendorId.toString(16).toUpperCase()} PID=0x${productId.toString(16).toUpperCase()}`, 'info');
      } else {
        log(`Found ${matches.length} interface(s) for the target device:`, 'success');
        matches.forEach(d => {
          const usagePageHex = d.usagePage !== undefined ? `0x${d.usagePage.toString(16).toUpperCase()}` : 'n/a';
          const usageHex = d.usage !== undefined ? `0x${d.usage.toString(16).toUpperCase()}` : 'n/a';
          log(`  • if=${d.interface} usagePage=${usagePageHex} usage=${usageHex} path=${d.path}`, 'info');
        });
      }
    } else {
      log(`✗ Failed to list devices: ${result.error}`, 'error');
    }
  } catch (error) {
    log(`✗ Error: ${error.message}`, 'error');
  }
});

// Initial log message
log('Application ready. Click "Toggle GPIO8" to control GPIO pin.', 'success');
