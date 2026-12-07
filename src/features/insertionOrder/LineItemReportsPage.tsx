import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../categories/categoriesApi'
import './insertionOrder.css'

type LineItemInfo = { id:number; item_id:string; description:string; ethnicity:string; ad_format:string; end_date:string; units:string; unit_cost:number; volume:number; net_cost:number; total_impression:number; total_clicks:number }
type ReportRow = { id?:number; report_on:string; impression:string|number; clicks:string|number; viewable_impression:string|number; measurable_impression:string|number; video_start:string|number; video_end:string|number; budget:string|number; media_cost:string|number }
type Payload = { line_item:LineItemInfo; reports:ReportRow[] }
const blankReport = ():ReportRow => ({ report_on:'', impression:'', clicks:'', viewable_impression:0, measurable_impression:0, video_start:0, video_end:0, budget:0, media_cost:0 })
const reportFields: [keyof ReportRow,string,string][] = [
  ['report_on','Report on','date'], ['impression','Impression','number'], ['clicks','Clicks','number'],
  ['viewable_impression','Viewable impression','number'], ['measurable_impression','Measurable impression','number'],
  ['video_start','Video start','number'], ['video_end','Video end','number'],
  ['budget','Revenue (Adv Currency)','number'], ['media_cost','Media Cost (Advertiser Currency)','number'],
]

export function LineItemReportsPage({ id }: { id:number }) {
  const [data,setData]=useState<Payload|null>(null)
  const [reports,setReports]=useState<ReportRow[]>([blankReport()])
  const [loading,setLoading]=useState(true)
  const [saving,setSaving]=useState(false)
  const [uploadOpen,setUploadOpen]=useState(false)
  const [uploadFile,setUploadFile]=useState<File|null>(null)
  const [uploading,setUploading]=useState(false)
  const [uploadError,setUploadError]=useState('')
  const [uploadResult,setUploadResult]=useState('')
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const today=new Date().toISOString().slice(0,10)
  const load=useCallback(async()=>{setLoading(true);setError('');try{const result=await apiRequest<Payload>(`/api/insertion-orders/line-item-reports/${id}/`);setData(result);setReports(result.reports.length?result.reports.map((row)=>({...row})): [blankReport()])}catch(e){setError(e instanceof Error?e.message:'Could not load line item reports.')}finally{setLoading(false)}},[id])
  useEffect(()=>{void load()},[load])
  function change(index:number,key:keyof ReportRow,value:string){setReports(current=>current.map((row,i)=>i===index?{...row,[key]:value}:row))}
  async function save(event:FormEvent<HTMLFormElement>){event.preventDefault();setSaving(true);setError('');setMessage('');try{await apiRequest(`/api/insertion-orders/line-item-reports/${id}/`,{method:'PUT',body:{reports:reports.filter(row=>row.report_on).map(row=>({...row,impression:Number(row.impression||0),clicks:Number(row.clicks||0),viewable_impression:Number(row.viewable_impression||0),measurable_impression:Number(row.measurable_impression||0),video_start:Number(row.video_start||0),video_end:Number(row.video_end||0),budget:Number(row.budget||0),media_cost:Number(row.media_cost||0)}))}});setMessage('Reports saved.');await load()}catch(e){setError(e instanceof Error?e.message:'Could not save reports.')}finally{setSaving(false)}}
  async function uploadReport(event:FormEvent<HTMLFormElement>){event.preventDefault();if(!uploadFile)return;setUploading(true);setUploadError('');setUploadResult('');const form=new FormData();form.append('report_file',uploadFile);try{const result=await apiRequest<{imported:number;failed:number;errors:{row:number;message:string}[]}>(`/api/insertion-orders/line-item-reports/${id}/upload/`,{method:'POST',body:form});setUploadResult(`${result.imported} report row(s) imported; ${result.failed} failed.`);if(result.failed){setUploadError(result.errors.map(x=>`Row ${x.row}: ${x.message}`).join(' '))}await load();if(!result.failed)setTimeout(()=>setUploadOpen(false),700)}catch(e){setUploadError(e instanceof Error?e.message:'Could not upload report.')}finally{setUploading(false)}}
  return <section className="campaign-create-page line-item-report-page">
    <nav className="campaign-create-breadcrumb" aria-label="Breadcrumb"><Link to="/home">Home</Link><span>›</span><Link to="/campaigns">Campaign &amp; IO</Link><span>›</span><Link to="/campaigns/line-items">Booking Details</Link><span>›</span><span>{data?.line_item.description??'Line Item Reports'}</span></nav>
    {error&&<div className="campaign-save-error" role="alert">{error}<button type="button" onClick={()=>void load()}>Retry</button></div>}{message&&<div className="line-report-success">{message}</div>}
    {loading?<div className="insertion-loading">Loading line item reports...</div>:data&&<form onSubmit={save} className="campaign-create-layout"><div className="campaign-create-main">
      <fieldset className="campaign-create-card"><legend>Basic Info</legend><div className="line-item-basic-grid"><div><span>Line Item Name:</span><b>{data.line_item.description}</b></div><div><span>Ethnicity:</span><b>{data.line_item.ethnicity}</b></div><div><span>Ad Format:</span><b>{data.line_item.ad_format}</b></div><div><span>End date:</span><b>{data.line_item.end_date}</b></div><div><span>Units:</span><b>{data.line_item.units}</b></div><div><span>Unit cost:</span><b>{data.line_item.unit_cost}</b></div><div><span>Volume:</span><b>{data.line_item.volume}</b></div><div><span>Net cost:</span><b>{data.line_item.net_cost}</b></div><div><span>Total Impression:</span><b>{data.line_item.total_impression}</b></div><div><span>Total Clicks:</span><b>{data.line_item.total_clicks}</b></div></div></fieldset>
      <fieldset className="campaign-create-card"><legend>Reports</legend>{reports.map((row,index)=><article className="line-item-report-row" key={row.id??index}><h3>Report:{row.id?` ${row.report_on}`:''}<button type="button" onClick={()=>setReports(current=>current.filter((_,i)=>i!==index))}>Remove</button></h3><div className="line-report-fields">{reportFields.map(([key,label,type])=><label key={key}><span>{label}:<i> *</i></span><div className="line-report-input">{type==='date'?<><input aria-label={label} type="date" required max={today} value={String(row[key]??'')} onChange={e=>change(index,key,e.target.value)} /><button type="button" onClick={()=>change(index,key,today)}>Today</button></>:<input aria-label={label} type="number" min="0" step={key==='budget'||key==='media_cost'?'0.01':'1'} required value={String(row[key]??'')} onChange={e=>change(index,key,e.target.value)} />}</div></label>)}</div></article>)}<button type="button" className="campaign-add-inline" onClick={()=>setReports(current=>[...current,blankReport()])}>Add another Report</button></fieldset>
    </div><aside className="campaign-create-actions"><button type="submit" disabled={saving}>{saving?'Saving...':'Save'}</button><button type="button" onClick={()=>{setUploadOpen(true);setUploadError('');setUploadResult('')}}>Upload Report</button></aside></form>}
    {uploadOpen&&<div className="line-report-modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!uploading)setUploadOpen(false)}}><section className="line-report-upload-modal" role="dialog" aria-modal="true" aria-labelledby="line-report-upload-title"><header><h2 id="line-report-upload-title">Upload Report</h2><button type="button" aria-label="Close" onClick={()=>setUploadOpen(false)}>×</button></header><form onSubmit={uploadReport}><p className="line-report-upload-path">/insertion_order/iodetails/upload-report/{data?.line_item.id}/</p><label>Select File:<input type="file" accept=".csv,text/csv" required onChange={event=>setUploadFile(event.target.files?.[0]??null)} /></label>{uploadResult&&<p className="line-report-upload-success">{uploadResult}</p>}{uploadError&&<p className="line-report-upload-error" role="alert">{uploadError}</p>}<div className="line-report-upload-submit"><button type="submit" disabled={uploading||!uploadFile}>{uploading?'Uploading...':'Submit'}</button></div></form><footer><button type="button" onClick={()=>setUploadOpen(false)} disabled={uploading}>Close</button></footer></section></div>}
  </section>
}
