export async function exportReport(kind, data, range) {
  const date = (range.start || 'awal') + ' - ' + (range.end || 'akhir');
  const filename = 'Bike-Rent-' + date;
  const tables = [
    ['Laba rugi', [['Periode', date], ['Pendapatan', data.revenue], ['Modal', data.cost], ['Pengeluaran', data.expense], ['Laba operasional', data.profit], ['Piutang akhir periode', data.outstanding.balanceDue], ['Rental belum terverifikasi', data.outstanding.unknownPaymentRentals]]],
    ['Unit aktif di katalog', [['Unit', 'Pendapatan', 'Modal', 'Biaya', 'Laba'], ...data.units]],
    ['Piutang saat ini', [['Pelanggan', 'Rental', 'Unit', 'Saldo'], ...data.debts]],
    ['Pelanggan sepanjang waktu', [['Nama', 'Pesanan'], ...data.customers.map(c => [c.name, c.orders.size])]],
  ];
  if (kind === 'PDF') {
    const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
    const doc = new jsPDF();
    tables.forEach(([title, rows], i) => {
      if (i) doc.addPage();
      doc.setFontSize(14).text('Bike Rent Pro  /  ' + title, 14, 18);
      doc.setFontSize(10).text(date + '   |   IDR', 14, 25);
      autoTable(doc, { startY: 31, head: [rows[0]], body: rows.slice(1), headStyles: { fillColor: [14, 116, 144] } });
    });
    doc.save(filename + '.pdf');
  } else {
    const { default: writeExcel } = await import('write-excel-file/browser');
    const sheets = tables.map(([sheet, rows]) => ({
      sheet,
      columns: rows[0].map(() => ({ width: 28 })),
      data: rows.map((row, index) => row.map(value => ({
        value: typeof value === 'number' ? value : String(value ?? ''),
        ...(typeof value === 'number' ? { format: '#,##0' } : {}),
        ...(index === 0 ? { fontWeight: 'bold', color: '#FFFFFF', backgroundColor: '#0E7490' } : {}),
      }))),
    }));
    await writeExcel(sheets).toFile(filename + '.xlsx');
  }
}
