// ============================================
// STATE
// ============================================
let isLocked = false;  // true after "Lock Receipt" is clicked

// ============================================
// INITIAL SETUP
// ============================================
// Add one empty row when page loads
window.addEventListener('DOMContentLoaded', () => {
  addRow();
});

// "Add Row" button
document.getElementById('add-row-btn').addEventListener('click', addRow);

// "Lock Receipt" button
document.getElementById('lock-btn').addEventListener('click', lockReceipt);

// "Generate PDF" button
document.getElementById('pdf-btn').addEventListener('click', generatePDF);

// "Share" button
document.getElementById('share-btn').addEventListener('click', shareReceipt);

// "New Receipt" button (check if exists so it doesn't crash)
const newBtn = document.getElementById('new-btn');
if (newBtn) {
  newBtn.addEventListener('click', () => {
    if (!isLocked) {
      if (!confirm('Start a new receipt? Current data will be lost.')) return;
    }
    window.location.reload();
  });
}

// ============================================
// ADD A ROW TO THE TABLE
// ============================================
function addRow() {
  if (isLocked) return; // Safety check

  const tbody = document.getElementById('items-body');
  const row = document.createElement('tr');

  row.innerHTML = `
    <td><input type="text" class="item-name" placeholder="Item name"></td>
    <td><input type="number" class="item-qty" min="0" step="1" value="1"></td>
    <td><input type="number" class="item-price" min="0" step="0.01" value="0"></td>
    <td class="item-subtotal">0.00</td>
    <td class="no-print"><button class="delete-btn">✕</button></td>
  `;

  tbody.appendChild(row);

  // Attach listeners to the new row
  row.querySelector('.item-qty').addEventListener('input', calculateRow);
  row.querySelector('.item-price').addEventListener('input', calculateRow);
  row.querySelector('.delete-btn').addEventListener('click', () => {
    if (isLocked) return;
    row.remove();
    calculateTotal();
  });

  calculateTotal();
}

// ============================================
// CALCULATE SUBTOTAL FOR ONE ROW
// ============================================
function calculateRow(event) {
  const row = event.target.closest('tr');
  const qty = parseFloat(row.querySelector('.item-qty').value) || 0;
  const price = parseFloat(row.querySelector('.item-price').value) || 0;
  const subtotal = qty * price;

  row.querySelector('.item-subtotal').textContent = subtotal.toFixed(2);
  calculateTotal();
}

// ============================================
// CALCULATE GRAND TOTAL
// ============================================
function calculateTotal() {
  let total = 0;
  document.querySelectorAll('.item-subtotal').forEach(cell => {
    total += parseFloat(cell.textContent) || 0;
  });
  document.getElementById('total-amount').textContent = total.toFixed(2);
}

// ============================================
// LOCK THE RECEIPT
// ============================================
function lockReceipt() {
  if (isLocked) return;

  if (!confirm('Lock this receipt? After locking, no one can edit it.')) {
    return;
  }

  isLocked = true;

  // Disable all input fields
  document.querySelectorAll('input').forEach(input => {
    input.disabled = true;
  });

  // Disable ONLY buttons inside the receipt area (Delete buttons + Add Row)
  document.querySelectorAll('#receipt-content button').forEach(btn => {
    btn.disabled = true;
  });

  // Change lock button text
  const lockBtn = document.getElementById('lock-btn');
  lockBtn.textContent = '🔒 Locked';
  lockBtn.disabled = true;
}

// ============================================
// HELPER: GET FILENAME
// ============================================
function getFilename() {
  const receiptNo = document.getElementById('receipt-number').value.trim();
  const name = document.getElementById('contractor-name').value.trim();
  const base = receiptNo || name || 'receipt';
  return `${base}.pdf`;
}

// ============================================
// GENERATE PDF
// ============================================
function generatePDF() {
  const element = document.getElementById('receipt-content');
  
  // Only hide elements that are inside the receipt content
  const noPrintInside = element.querySelectorAll('.no-print');
  noPrintInside.forEach(el => el.style.display = 'none');

  const options = {
    margin:       10,
    filename:     getFilename(),
    image:        { type: 'jpeg', quality: 0.98 },
    html2canvas:  { scale: 2 },
    jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
  };

  // .finally() ensures buttons are restored even if PDF fails
  html2pdf().set(options).from(element).save().finally(() => {
    noPrintInside.forEach(el => el.style.display = '');
  });
}

// ============================================
// SHARE THE PDF (Works on Mobile + Desktop Fallback)
// ============================================
async function shareReceipt() {
  const element = document.getElementById('receipt-content');

  // Temporarily hide no-print elements inside receipt
  const noPrintInside = element.querySelectorAll('.no-print');
  noPrintInside.forEach(el => el.style.display = 'none');

  const options = {
    margin: 10,
    filename: getFilename(),
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  };

  try {
    // Generate PDF as a blob (file in memory)
    const pdfBlob = await html2pdf().set(options).from(element).outputPdf('blob');
    const file = new File([pdfBlob], getFilename(), { type: 'application/pdf' });

    // Check if mobile browser supports native file sharing
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: 'Receipt',
        text: 'Here is your receipt.'
      });
    } else {
      // Desktop fallback: download the PDF
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = getFilename();
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      alert('Direct sharing is not supported on this device/browser. The PDF has been downloaded so you can send it manually via WhatsApp or Email.');
    }
  } catch (err) {
    console.error('Share failed:', err);
    alert('Share was cancelled or failed. You can use "Generate PDF" to download it.');
  } finally {
    // Always restore hidden elements
    noPrintInside.forEach(el => el.style.display = '');
  }
}