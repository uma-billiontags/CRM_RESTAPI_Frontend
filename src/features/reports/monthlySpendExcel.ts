type SpendRow = Record<string, unknown>

const xml = (value: unknown) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
const columnName = (number: number) => { let name = ''; for (let value = number; value > 0; value = Math.floor((value - 1) / 26)) name = String.fromCharCode(65 + (value - 1) % 26) + name; return name }
function cell(ref: string, value: unknown, style = 0, numeric = false) {
  if (numeric && Number.isFinite(Number(value))) return `<c r="${ref}" s="${style}"><v>${Number(value)}</v></c>`
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of bytes) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0) }
  return (crc ^ 0xffffffff) >>> 0
}

function zip(files: Array<[string, string]>) {
  const encoder = new TextEncoder(); const local: Uint8Array[] = []; const central: Uint8Array[] = []; let offset = 0; let centralSize = 0
  for (const [name, content] of files) {
    const filename = encoder.encode(name); const data = encoder.encode(content); const crc = crc32(data)
    const localHeader = new Uint8Array(30 + filename.length); const lv = new DataView(localHeader.buffer)
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true); lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, filename.length, true); localHeader.set(filename, 30)
    local.push(localHeader, data)
    const centralHeader = new Uint8Array(46 + filename.length); const cv = new DataView(centralHeader.buffer)
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, filename.length, true); cv.setUint32(42, offset, true); centralHeader.set(filename, 46)
    central.push(centralHeader); offset += localHeader.length + data.length; centralSize += centralHeader.length
  }
  const end = new Uint8Array(22); const ev = new DataView(end.buffer); ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true)
  const parts = [...local, ...central, end].map((part) => Uint8Array.from(part).buffer as ArrayBuffer)
  return new Blob(parts, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

export function createMonthlySpendWorkbook(rows: SpendRow[]) {
  const keys = ['booked_volume','booked_amount','booked_amount_inr','delivered_volume','delivered_amount','delivered_amount_inr','yet_to_deliver_volume','yet_to_deliver_amount','yet_to_deliver_amount_inr']
  const header = ['S.No','Company Name','Dollars','Booked','','','Delivered','','','Yet to be Delivered','','']
  const subheader = ['', '', '', 'Impressions','Budget ($)','Budget (INR)','Impressions','Budget ($)','Budget (INR)','Impressions','Budget ($)','Budget (INR)']
  const sheetRows = [`<row r="1" ht="24" customHeight="1">${header.map((value,index) => value ? cell(`${columnName(index+1)}1`,value,1) : '').join('')}</row>`, `<row r="2" ht="24" customHeight="1">${subheader.map((value,index) => value ? cell(`${columnName(index+1)}2`,value,1) : '').join('')}</row>`]
  rows.forEach((row,index) => {
    const rowNumber=index+3
    const values=[index+1,row.company,row.currency,...keys.map((key) => row[key])]
    sheetRows.push(`<row r="${rowNumber}" ht="22" customHeight="1">${values.map((value,col) => cell(`${columnName(col+1)}${rowNumber}`,value, col>=3 ? 3 : 0, col===0 || col>=3)).join('')}</row>`)
  })
  const totalRow=rows.length+3
  sheetRows.push(`<row r="${totalRow}" ht="22" customHeight="1">${cell(`A${totalRow}`,'TOTAL',2)}${keys.map((key,index)=>cell(`${columnName(index+4)}${totalRow}`,rows.reduce((sum,row)=>sum+Number(row[key]??0),0),4,true)).join('')}</row>`)
  const merges=[`A1:A2`,`B1:B2`,`C1:C2`,`D1:F1`,`G1:I1`,`J1:L1`,`A${totalRow}:C${totalRow}`]
  const worksheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" xSplit="3" topLeftCell="D3" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="9" customWidth="1"/><col min="2" max="2" width="42" customWidth="1"/><col min="3" max="3" width="12" customWidth="1"/>${Array.from({length:9},(_,i)=>`<col min="${i+4}" max="${i+4}" width="18" customWidth="1"/>`).join('')}</cols><sheetData>${sheetRows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map((range)=>`<mergeCell ref="${range}"/>`).join('')}</mergeCells></worksheet>`
  const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="#,##0.##"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD9D9D9"/></left><right style="thin"><color rgb="FFD9D9D9"/></right><top style="thin"><color rgb="FFD9D9D9"/></top><bottom style="thin"><color rgb="FFD9D9D9"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyAlignment="1" xfId="0"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyAlignment="1" xfId="0"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0"/><xf numFmtId="165" fontId="1" fillId="2" borderId="1" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  return zip([
    ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Monthly Spend Summary" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',worksheet],
  ])
}

export function createFinancialSpendWorkbook(rows: SpendRow[], months: unknown[]) {
  const baseHeaders = ['Client ID','Company Name','Client Type','Currency','New / Existing']
  const monthPairs = months.flatMap((month) => {
    const date = new Date(String(month)); const label = Number.isNaN(date.getTime()) ? String(month) : date.toLocaleString('en', { month: 'short', year: 'numeric' })
    return [{ key: String(month), label }]
  })
  const groups: string[] = [...monthPairs.map((month) => month.label), 'Total']
  const monthValues = (row: SpendRow, month: unknown, key: string) => {
    const data = Array.isArray(row.months) ? row.months as SpendRow[] : []
    return data.find((item) => String(item.month) === String(month))?.[key] ?? 0
  }
  const monthHeaders = monthPairs.flatMap(() => ['Invoice Amount ($)','Invoice Amount (INR)'])
  const tailHeaders = ['Client Category','Client Tier','Client Contribution']
  const headerRow = [...baseHeaders, ...monthHeaders, 'Invoice Amount ($)','Invoice Amount (INR)', ...tailHeaders]
  const monthOffset = baseHeaders.length
  const rowOne = baseHeaders.map((value,index) => cell(`${columnName(index+1)}1`,value,1)).join('')
    + groups.map((label,index) => cell(`${columnName(monthOffset+index*2+1)}1`,label,1)).join('')
    + tailHeaders.map((value,index) => cell(`${columnName(monthOffset+groups.length*2+index+1)}1`,value,1)).join('')
  const rowTwo = [...Array(baseHeaders.length).fill(''), ...monthPairs.flatMap(() => ['Invoice Amount ($)','Invoice Amount (INR)']), 'Invoice Amount ($)','Invoice Amount (INR)', ...Array(tailHeaders.length).fill('')]
    .map((value,index) => value ? cell(`${columnName(index+1)}2`,value,1) : '').join('')
  const sheetRows = [`<row r="1" ht="24" customHeight="1">${rowOne}</row>`,`<row r="2" ht="24" customHeight="1">${rowTwo}</row>`]
  const totalInr = rows.reduce((sum,row) => sum + Number(row.total_invoice_amount_inr ?? 0),0)
  rows.forEach((row,index) => {
    const number=index+3
    const fixed=[row.client_id,row.company,row.client_type,row.currency,row.client_status]
    const values=[...fixed,...monthPairs.flatMap((month) => [monthValues(row,month.key,'invoice_amount'),monthValues(row,month.key,'invoice_amount_inr')]),row.total_invoice_amount,row.total_invoice_amount_inr,row.client_category,row.client_tier,`${totalInr ? (Number(row.total_invoice_amount_inr ?? 0)/totalInr*100).toFixed(2) : '0.00'} %`]
    sheetRows.push(`<row r="${number}" ht="22" customHeight="1">${values.map((value,col) => cell(`${columnName(col+1)}${number}`,value,col>=5 && col<headerRow.length-3 ? 3 : 0,col>=5 && col<headerRow.length-3)).join('')}</row>`)
  })
  const totalRow=rows.length+3
  const numericSums=[...monthPairs.flatMap((month) => ['invoice_amount','invoice_amount_inr'].map((key)=>rows.reduce((sum,row)=>sum+Number(monthValues(row,month.key,key)),0))),rows.reduce((sum,row)=>sum+Number(row.total_invoice_amount??0),0),totalInr]
  const merges=[...baseHeaders.map((_,index)=>`${columnName(index+1)}1:${columnName(index+1)}2`),...groups.map((_,index)=>`${columnName(monthOffset+index*2+1)}1:${columnName(monthOffset+index*2+2)}1`),...tailHeaders.map((_,index)=>`${columnName(monthOffset+groups.length*2+index+1)}1:${columnName(monthOffset+groups.length*2+index+1)}2`),`A${totalRow}:${columnName(baseHeaders.length)}${totalRow}`]
  sheetRows.push(`<row r="${totalRow}" ht="22" customHeight="1">${cell(`A${totalRow}`,'TOTAL',2)}${numericSums.map((value,index)=>cell(`${columnName(baseHeaders.length+index+1)}${totalRow}`,value,4,true)).join('')}</row>`)
  const widths=[14,34,26,12,18,...Array(monthPairs.length*2+2).fill(18),18,22,20]
  const cols=widths.map((width,index)=>`<col min="${index+1}" max="${index+1}" width="${width}" customWidth="1"/>`).join('')
  const worksheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" xSplit="5" topLeftCell="F3" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${sheetRows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map((range)=>`<mergeCell ref="${range}"/>`).join('')}</mergeCells></worksheet>`
  const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.##"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD9D9D9"/></left><right style="thin"><color rgb="FFD9D9D9"/></right><top style="thin"><color rgb="FFD9D9D9"/></top><bottom style="thin"><color rgb="FFD9D9D9"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyAlignment="1" xfId="0"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyAlignment="1" xfId="0"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0"/><xf numFmtId="164" fontId="1" fillId="2" borderId="1" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  return zip([
    ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Financial Spend Summary" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',worksheet],
  ])
}

export function createCompanyForecastWorkbook(rows: SpendRow[], months: unknown[]) {
  const monthLabels=months.map((month)=>{const date=new Date(String(month));return Number.isNaN(date.getTime())?String(month):`Planned Forecast - ${date.toLocaleString('en',{month:'long',year:'numeric'})}`})
  const first=[cell('A1','S.No',1),cell('B1','Company ID',1),cell('C1','Company Name',1),cell('D1','Delivered',1),...monthLabels.map((label,index)=>cell(`${columnName(index*2+6)}1`,label,1))]
  const second=['','','','Impressions','Budget',...months.flatMap(()=>['Estimated Impressions','Estimated Budget'])].map((value,index)=>value?cell(`${columnName(index+1)}2`,value,1):'')
  const sheetRows=[`<row r="1" ht="30" customHeight="1">${first.join('')}</row>`,`<row r="2" ht="30" customHeight="1">${second.join('')}</row>`]
  rows.forEach((row,index)=>{
    const number=index+3
    const forecast=Array.isArray(row.forecast)?row.forecast as SpendRow[]:[]
    const values=[index+1,row.client_id??row.company_id,row.company,row.delivered_volume,row.delivered_amount,...months.flatMap((month)=>{const item=forecast.find((entry)=>String(entry.month)===String(month));return [item?.forecast_volume??0,item?.forecast_amount??0]})]
    sheetRows.push(`<row r="${number}" ht="28" customHeight="1">${values.map((value,col)=>cell(`${columnName(col+1)}${number}`,value,col>=3?3:0,col===0||col>=3)).join('')}</row>`)
  })
  const merges=['A1:A2','B1:B2','C1:C2','D1:E1',...months.map((_,index)=>`${columnName(index*2+6)}1:${columnName(index*2+7)}1`)]
  const widths=[9,16,34,16,16,...Array(months.length*2).fill(22)]
  const cols=widths.map((width,index)=>`<col min="${index+1}" max="${index+1}" width="${width}" customWidth="1"/>`).join('')
  const worksheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" xSplit="3" topLeftCell="D3" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${sheetRows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map((range)=>`<mergeCell ref="${range}"/>`).join('')}</mergeCells></worksheet>`
  const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.##"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD9D9D9"/></left><right style="thin"><color rgb="FFD9D9D9"/></right><top style="thin"><color rgb="FFD9D9D9"/></top><bottom style="thin"><color rgb="FFD9D9D9"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyAlignment="1" xfId="0"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  return zip([
    ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Company Forecasting" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',worksheet],
  ])
}
