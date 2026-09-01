const THRESHOLD_MIL = 7.5;
const MIL_TO_MM = 0.0254;
const THRESHOLD_MM = THRESHOLD_MIL * MIL_TO_MM;

// مقدار حداقل قلاب (70 هزارم اینچ)
const MIN_HOOK_MIL = 70;
const MIN_HOOK_MM = MIN_HOOK_MIL * MIL_TO_MM;

let lastCalculation = null;
let moldCounter = 0;

function calculate() {
  const productName = document.getElementById('productNameSelect').value;
  const unit = document.getElementById('unitSelect').value;

  let L = parseFloat(document.getElementById('length').value);
  let ST = parseFloat(document.getElementById('seamThickness').value);
  let CH = parseFloat(document.getElementById('coverHook').value);
  let BH = parseFloat(document.getElementById('bodyHook').value);
  let Te = parseFloat(document.getElementById('headThickness').value);
  let Tb = parseFloat(document.getElementById('bodyThickness').value);

  if (!productName) {
    alert('لطفا نام محصول را از لیست انتخاب کنید.');
    return;
  }
  if ([L, ST, CH, BH, Te, Tb].some(v => isNaN(v))) {
    alert('لطفا تمامی مقادیر را کامل و صحیح وارد کنید.');
    return;
  }

  const selectedProductName = productName;

  const diff = Math.abs(CH - BH);
  const free = ST - (3 * Te + 2 * Tb);

  const numerator = L - (CH + BH + 1.1 * Te);
  const denominator = L - (2.2 * Te + 1.1 * Tb);
  let ol = 0;
  if (denominator !== 0) {
    ol = Math.abs(numerator / denominator) * 100;
  } else if (numerator === 0) {
    ol = 0;
  } else {
    ol = Infinity;
  }

  const thresholdDiff = unit === 'mm' ? THRESHOLD_MM : THRESHOLD_MIL;
  const minHook = unit === 'mm' ? MIN_HOOK_MM : MIN_HOOK_MIL;

  // جمع آوری همه مغایرت ها در آرایه
  let issues = [];
  if (free < 0) {
    issues.push('احتمال بریدگی دوخت');
  }
  if (ol < 45) {
    issues.push('احتمال نشتی');
  }
  if (diff > thresholdDiff) {
    issues.push('احتمال چروکیدگی دوخت');
    issues.push('بالا بودن اختلاف قلاب');
  }

  // تفکیک پایین بودن هر قلاب و کلاس رنگی جداگانه
  let chLow = false;
  let bhLow = false;
  if (CH < minHook) {
    issues.push('پایین بودن قلاب در');
    chLow = true;
  }
  if (BH < minHook) {
    issues.push('پایین بودن قلاب بدنه');
    bhLow = true;
  }

  const status = issues.length === 0 ? 'مورد تأیید' : issues.join('، ');

  const tbody = document.querySelector('#resultsTable tbody');
  document.getElementById('tableContainer').style.display = 'block';

  const olClass = (ol < 45 || ol > 75 || ol === Infinity) ? 'red-cell' : '';
  const freeClass = (free < 0) ? 'red-cell' : '';
  const diffClass = (diff > thresholdDiff) ? 'red-cell' : '';
  const chClass = chLow ? 'red-cell' : '';
  const bhClass = bhLow ? 'red-cell' : '';

  moldCounter++;
  const moldId = `P-${moldCounter}`;

  const newRow = document.createElement('tr');
  newRow.innerHTML = `
    <td>${moldId}</td>
    <td>${L.toFixed(2)}</td>
    <td>${ST.toFixed(2)}</td>
    <td class="${chClass}">${CH.toFixed(2)}</td>
    <td class="${bhClass}">${BH.toFixed(2)}</td>
    <td>${Te.toFixed(2)}</td>
    <td>${Tb.toFixed(2)}</td>
    <td class="${diffClass}">${diff.toFixed(2)}</td>
    <td class="${freeClass}">${free.toFixed(2)}</td>
    <td class="${olClass}">${ol === Infinity ? 'نامحدود' : ol.toFixed(1) + '%'}</td>
    <td>${status}</td>
  `;
  tbody.appendChild(newRow);

  lastCalculation = {
    productName: selectedProductName,
    ol: ol === Infinity ? 'نامحدود' : ol.toFixed(1) + '%',
    status
  };

  const resDiv = document.getElementById('result');
  resDiv.style.display = 'block';
  resDiv.innerHTML = `<strong>نتیجه: ${ol === Infinity ? 'نامحدود' : ol.toFixed(1) + '%'}</strong><br><strong>وضعیت: ${status}</strong>`;

  document.getElementById('length').value = '';
  document.getElementById('seamThickness').value = '';
  document.getElementById('coverHook').value = '';
  document.getElementById('bodyHook').value = '';
  document.getElementById('length').focus();
}

async function shareAll() {
  const unit = document.getElementById('unitSelect').value;
  const tbody = document.querySelector('#resultsTable tbody');
  if (tbody.children.length === 0) {
    alert('هیچ داده‌ای برای اشتراک‌گذاری وجود ندارد.');
    return;
  }

  let unitLabel = unit === 'mil' ? 'هزارم اینچ' : 'میلیمتر';
  let text = `گزارش درگیری (Overlap%)\nواحد اندازه‌گیری: ${unitLabel}\n\n`;

  for (let row of tbody.children) {
    const cells = row.cells;
    text += `قالب: ${cells[0].innerText} , sl: ${cells[1].innerText}, st: ${cells[2].innerText}, ch: ${cells[3].innerText}, bh: ${cells[4].innerText}, te: ${cells[5].innerText}, tb: ${cells[6].innerText}, diff: ${cells[7].innerText}, free: ${cells[8].innerText}, %ol: ${cells[9].innerText}, وضعیت: ${cells[10].innerText}\n`;
  }

  if (navigator.share) {
    try {
      await navigator.share({
        title: 'گزارش آنالیز (Overlap%)',
        text: text
      });
    } catch (err) {
      console.error('Error sharing:', err);
      alert('اشتراک‌گذاری انجام نشد.');
    }
  } else {
    alert('اشتراک‌گذاری از طریق مرورگر پشتیبانی نمی‌شود. متن گزارش:\n\n' + text);
  }
}

function getPersianDate() {
  const today = new Date();
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: 'long', day: 'numeric' }).format(today);
  } catch {
    return today.toLocaleDateString('fa-IR');
  }
}

function printReport() {
  if (!lastCalculation) {
    alert('لطفا ابتدا یک محاسبه انجام دهید تا گزارشی برای پرینت وجود داشته باشد.');
    return;
  }

  document.getElementById('reportTitle').textContent = `گزارش محاسبات و آنالیز محصول: ${lastCalculation.productName}`;
  document.querySelector('#reportTitleContainer .reportDate').textContent = `تاریخ گزارش: ${getPersianDate()}`;

  document.getElementById('tableContainer').style.display = 'block';

  window.print();
}

// Modal handlers
function openModal(title, htmlBody) {
  const backdrop = document.getElementById('modalBackdrop');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');

  modalTitle.textContent = title;
  modalBody.innerHTML = htmlBody;

  backdrop.style.display = 'block';
  backdrop.setAttribute('aria-hidden', 'false');
}

function closeModal() {
  const backdrop = document.getElementById('modalBackdrop');
  backdrop.style.display = 'none';
  backdrop.setAttribute('aria-hidden', 'true');
}

document.getElementById('modalBackdrop').addEventListener('click', (e) => {
  if (e.target.id === 'modalBackdrop') closeModal();
});

function showAuthorInfo() {
  openModal(
    'اطلاعات نویسنده',
    `
      <p><strong>مصیب خانی</strong></p>
      <ul style="padding-right:18px; margin:0;">
        <li>تلفن: <a href="tel:09173206052">09173206052- 09303661270</a></li>
        <li>ایمیل: <a href="mailto:mosayeb872@gmail.com">mosayeb872@gmail.com</a></li>
      </ul>
      <p style="margin-top:12px; color:#555;">
        منتظر نظرات شما برای ارتقا برنامه هستم.
      </p>
    `
  );
}

function showUserGuide() {
  openModal(
    'راهنمای استفاده',
    `
      <ol style="padding-right:18px; margin:0; direction: rtl;">
        <li>نام محصول و واحد اندازه‌گیری را از لیست انتخاب کنید.</li>
        <li>مقادیر <strong>SL</strong>، <strong>ST</strong>، <strong>CH</strong>، <strong>BH</strong>، <strong>Te</strong> و <strong>Tb</strong> را وارد کنید.</li>
        <li>روی دکمه <strong>محاسبه</strong> کلیک کنید.</li>
        <li>نتیجه در پایین صفحه نشان داده می‌شود و هر قالب در جدول ذخیره می‌گردد.</li>
        <li>سلول‌های قرمز یعنی آن مورد (طبق منطق برنامه) احتمال بیشتری دارد.</li>
        <li>برای خروجی از <strong>چاپ گزارش</strong> یا <strong>اشتراک‌گذاری</strong> استفاده کنید.</li>
      </ol>
    `
  );
}