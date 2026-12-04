import {useState} from 'react';
import {adminMetrics,type AdminOrder} from '../lib/admin-orders';
import {money} from '../lib/types';

const label=(date:string)=>date.slice(8)+'/'+date.slice(5,7);

export function AdminOverview({orders,loading,onOrders}:{orders:AdminOrder[];loading:boolean;onOrders:()=>void}){
  const [period,setPeriod]=useState(7);
  const [series,setSeries]=useState<'orders'|'paid'>('orders');
  const metrics=adminMetrics(orders,period);
  const peak=Math.max(1,...metrics.daily.map(day=>day[series]));
  return <section className="admin-overview">
    <div className="admin-section-head">
      <div><h2>Visão geral</h2><p>Indicadores pela data do pedido, no horário de Brasília.</p></div>
      <label>Período<select value={period} onChange={e=>setPeriod(Number(e.target.value))}>
        <option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option>
      </select></label>
    </div>
    {loading ? <p role="status">Carregando indicadores…</p> : <>
      <div className="admin-metrics">
        <div><span>Pedidos registrados</span><strong>{metrics.total}</strong></div>
        <div><span>Valor dos pedidos pagos</span><strong>{money(metrics.paid)}</strong><small>{metrics.paidCount} com pagamento confirmado</small></div>
        <div><span>Aguardando pagamento</span><strong>{metrics.pending}</strong><button type="button" className="text-button" onClick={onOrders}>Ver pedidos</button></div>
        <div><span>Ticket médio pago</span><strong>{money(metrics.paidCount?Math.round(metrics.paid/metrics.paidCount):0)}</strong></div>
      </div>
      <div className="admin-chart-card">
        <div className="admin-section-head">
          <h3>Movimento diário</h3>
          <div className="admin-tabs">
            <button type="button" aria-pressed={series==='orders'} onClick={()=>setSeries('orders')}>Pedidos</button>
            <button type="button" aria-pressed={series==='paid'} onClick={()=>setSeries('paid')}>Valor pago</button>
          </div>
        </div>
        <ol className="admin-chart" aria-label={series==='orders'?'Pedidos por dia':'Valor pago por dia'} style={{gridTemplateColumns:`repeat(${period},minmax(0,1fr))`}}>
          {metrics.daily.map((day,index)=>{
            const value=series==='paid'?money(day.paid):String(day.orders);
            return <li key={day.date} title={label(day.date)+' · '+value}>
              <span className="sr-only">{label(day.date)}: {value}</span>
              <span aria-hidden="true" className="admin-chart-track"><i style={{height:(day[series]/peak*100)+'%'}}/></span>
              <span aria-hidden="true" className="admin-chart-date">{period===7||index%5===0||index===period-1?label(day.date):''}</span>
            </li>;
          })}
        </ol>
        <details className="admin-chart-values"><summary>Ver valores por dia</summary>
          <table><thead><tr><th>Data</th><th>Pedidos</th><th>Valor pago</th></tr></thead>
            <tbody>{metrics.daily.map(day=><tr key={day.date}><td>{label(day.date)}</td><td>{day.orders}</td><td>{money(day.paid)}</td></tr>)}</tbody>
          </table>
        </details>
      </div>
      <div className="admin-chart-pair">
        <Ranking title="Pedidos por etapa" rows={metrics.stages}/>
        <Ranking title="Produtos mais pedidos" rows={metrics.products} unit=" un."/>
      </div>
    </>}
  </section>;
}

function Ranking({title,rows,unit=''}:{title:string;rows:[string,number][];unit?:string}){
  const max=rows[0]?.[1]??1;
  return <section className="admin-chart-card"><h3>{title}</h3>
    {!rows.length?<p>Sem registros no período.</p>:<ul className="admin-ranking">
      {rows.map(([name,value])=><li key={name}><span>{name}</span><strong>{value}{unit}</strong>
        <meter min={0} max={max} value={value} aria-label={name}/>
      </li>)}
    </ul>}
  </section>;
}
