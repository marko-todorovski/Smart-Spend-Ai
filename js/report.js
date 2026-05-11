// ─── SmartSpend AI — PDF Report Export ───
// Uses jsPDF (loaded via CDN) to generate a full financial report.
// Called by the "Download report" button in the header.

window.downloadReport = async function () {
  const btn = document.getElementById('report-btn');
  if (btn) { btn.textContent = 'Generating…'; btn.disabled = true; }

  // Small delay to let the UI update
  await new Promise(r => setTimeout(r, 100));

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

    const W    = 210; // A4 width mm
    const TEAL = [29, 158, 117];
    const DARK = [26, 26, 24];
    const GRAY = [136, 135, 128];
    const RED  = [163, 45, 45];
    const BLUE = [55, 138, 221];

    let y = 0; // current Y cursor

    // ── Header band ──────────────────────────────────────────────────────────
    doc.setFillColor(...TEAL);
    doc.rect(0, 0, W, 28, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text('SmartSpend AI', 14, 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Monthly Financial Report', 14, 19);

    const dateStr = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric', day: 'numeric' });
    doc.text(`Generated: ${dateStr}`, W - 14, 19, { align: 'right' });

    if (AUTH?.user?.name) {
      doc.text(`Account: ${AUTH.user.name}`, W - 14, 12, { align: 'right' });
    }

    y = 36;

    // ── Helper functions ──────────────────────────────────────────────────────
    function sectionTitle(title) {
      doc.setFillColor(245, 244, 240);
      doc.rect(14, y - 4, W - 28, 10, 'F');
      doc.setTextColor(...DARK);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(title.toUpperCase(), 16, y + 2);
      y += 12;
    }

    function row(label, value, valueColor = DARK) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...GRAY);
      doc.text(label, 16, y);
      doc.setTextColor(...valueColor);
      doc.setFont('helvetica', 'bold');
      doc.text(String(value), W - 14, y, { align: 'right' });
      y += 6;
    }

    function divider() {
      doc.setDrawColor(220, 219, 215);
      doc.setLineWidth(0.3);
      doc.line(14, y, W - 14, y);
      y += 5;
    }

    function checkPage() {
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
    }

    // ── Section 1: Summary metrics ────────────────────────────────────────────
    sectionTitle('Monthly Summary');

    const spent   = state?.totalSpent || 0;
    const saved   = state?.savedAmt   || 0;
    const txns    = state?.txnCount   || 0;
    const budget  = 3200;
    const riskVal = parseFloat(document.getElementById('m-risk')?.textContent || '1.0');

    // Metric boxes
    const boxes = [
      { label: 'Spent this month', value: '$' + Math.round(spent).toLocaleString(), color: spent > budget ? RED : TEAL },
      { label: 'Monthly budget',   value: '$' + budget.toLocaleString(),            color: DARK },
      { label: 'Auto-saved',       value: '$' + Math.round(saved).toLocaleString(), color: TEAL },
      { label: 'Transactions',     value: String(txns),                             color: DARK },
    ];

    const bw = (W - 28 - 9) / 4;
    boxes.forEach((b, i) => {
      const bx = 14 + i * (bw + 3);
      doc.setFillColor(245, 244, 240);
      doc.roundedRect(bx, y, bw, 18, 2, 2, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...GRAY);
      doc.text(b.label, bx + bw / 2, y + 5, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(...b.color);
      doc.text(b.value, bx + bw / 2, y + 13, { align: 'center' });
    });
    y += 26;

    // Budget progress bar
    const barW  = W - 28;
    const pct   = Math.min(1, spent / budget);
    doc.setFontSize(8);
    doc.setTextColor(...GRAY);
    doc.setFont('helvetica', 'normal');
    doc.text(`Budget usage: ${Math.round(pct * 100)}% of $${budget.toLocaleString()}`, 14, y);
    y += 4;
    doc.setFillColor(235, 234, 230);
    doc.roundedRect(14, y, barW, 4, 2, 2, 'F');
    doc.setFillColor(pct > 0.9 ? RED[0] : pct > 0.7 ? 186 : TEAL[0],
                     pct > 0.9 ? RED[1] : pct > 0.7 ? 117 : TEAL[1],
                     pct > 0.9 ? RED[2] : pct > 0.7 ? 23  : TEAL[2]);
    doc.roundedRect(14, y, barW * pct, 4, 2, 2, 'F');
    y += 12;

    // ── Section 2: Spending by category ──────────────────────────────────────
    checkPage();
    sectionTitle('Spending by Category');

    const catColors = {
      Housing: TEAL, Food: BLUE, Transport: [186, 117, 23],
      Shopping: [212, 83, 126], Other: GRAY
    };
    const totalCat = Math.max(1, spent);

    Object.entries(state?.spent || {}).forEach(([cat, amt]) => {
      if (!amt) return;
      const pctCat  = Math.min(1, amt / CATS.find(c => c.name === cat)?.budget || 1);
      const dispPct = Math.round(amt / totalCat * 100);
      const col     = catColors[cat] || GRAY;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...DARK);
      doc.text(cat, 16, y);

      doc.setTextColor(...GRAY);
      doc.text(`${dispPct}%`, 75, y);

      doc.setTextColor(...col);
      doc.setFont('helvetica', 'bold');
      doc.text('$' + Math.round(amt).toLocaleString(), W - 14, y, { align: 'right' });

      // Bar
      const bx = 85;
      const bwidth = W - 28 - 71 - 22;
      doc.setFillColor(235, 234, 230);
      doc.roundedRect(bx, y - 3, bwidth, 3, 1, 1, 'F');
      doc.setFillColor(...col);
      doc.roundedRect(bx, y - 3, bwidth * pctCat, 3, 1, 1, 'F');

      y += 8;
      checkPage();
    });
    y += 4;

    // ── Section 3: Financial Goals ────────────────────────────────────────────
    checkPage();
    sectionTitle('Financial Goals');

    GOALS.forEach((g, i) => {
      const sv  = state?.goalSaved?.[i] || g.saved;
      const pct = Math.min(1, sv / g.target);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...DARK);
      doc.text(`${g.emoji}  ${g.name}`, 16, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...GRAY);
      doc.text(`$${Math.round(sv).toLocaleString()} of $${g.target.toLocaleString()} · ETA ${g.eta}`, 70, y);

      doc.setTextColor(...TEAL);
      doc.setFont('helvetica', 'bold');
      doc.text(`${Math.round(pct * 100)}%`, W - 14, y, { align: 'right' });

      // Progress bar
      y += 3;
      const bwidth = W - 28;
      doc.setFillColor(235, 234, 230);
      doc.roundedRect(14, y, bwidth, 3, 1, 1, 'F');
      doc.setFillColor(...TEAL);
      doc.roundedRect(14, y, bwidth * pct, 3, 1, 1, 'F');
      y += 8;
      checkPage();
    });
    y += 4;

    // ── Section 4: Active Alerts ──────────────────────────────────────────────
    checkPage();
    sectionTitle('Active Alerts');

    const alerts = state?.alerts || [];
    if (alerts.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...GRAY);
      doc.text('No alerts this month.', 16, y);
      y += 8;
    } else {
      alerts.slice(0, 8).forEach(a => {
        const col = a.type === 'bad' ? RED : a.type === 'warn' ? [186, 117, 23] : BLUE;
        doc.setFillColor(...col.map(c => Math.min(255, c + 180)));
        doc.roundedRect(14, y - 4, W - 28, 9, 1, 1, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...col);
        doc.text(a.title, 18, y);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...DARK);
        const desc = a.desc.length > 80 ? a.desc.substring(0, 77) + '…' : a.desc;
        doc.text(desc, 18, y + 4);
        y += 12;
        checkPage();
      });
    }
    y += 4;

    // ── Section 5: Subscriptions ──────────────────────────────────────────────
    checkPage();
    sectionTitle('Subscription Overview');

    const cancelSubs = SUBS.filter(s => s.aiLabel === 'cancel');
    const keepSubs   = SUBS.filter(s => s.aiLabel === 'keep');
    const totalMo    = SUBS.reduce((a, s) => a + s.price, 0);
    const saveMo     = cancelSubs.reduce((a, s) => a + s.price, 0);

    row('Total monthly cost', '$' + totalMo.toFixed(2));
    row('Potential savings (cancel flagged)', '$' + saveMo.toFixed(2) + '/mo', TEAL);
    row('Annual saving potential', '$' + (saveMo * 12).toFixed(0), TEAL);
    divider();

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...RED);
    doc.text('Recommended to cancel:', 16, y);
    y += 5;
    cancelSubs.forEach(s => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...DARK);
      doc.text(`• ${s.name}`, 18, y);
      doc.setTextColor(...RED);
      doc.text('$' + s.price.toFixed(2) + '/mo', W - 14, y, { align: 'right' });
      y += 5;
      checkPage();
    });
    y += 4;

    // ── Footer on all pages ───────────────────────────────────────────────────
    const pageCount = doc.internal.getNumberOfPages();
    for (let p = 1; p <= pageCount; p++) {
      doc.setPage(p);
      doc.setFillColor(245, 244, 240);
      doc.rect(0, 285, W, 12, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...GRAY);
      doc.text('SmartSpend AI · Confidential · Generated by AI — not financial advice', 14, 291);
      doc.text(`Page ${p} of ${pageCount}`, W - 14, 291, { align: 'right' });
    }

    // ── Save ──────────────────────────────────────────────────────────────────
    const fname = `SmartSpend_Report_${new Date().toISOString().split('T')[0]}.pdf`;
    doc.save(fname);

  } catch (err) {
    console.error('PDF generation failed:', err);
    alert('PDF generation failed: ' + err.message);
  } finally {
    if (btn) { btn.innerHTML = '<i class="ti ti-file-download" style="font-size:14px"></i> Download report'; btn.disabled = false; }
  }
};
