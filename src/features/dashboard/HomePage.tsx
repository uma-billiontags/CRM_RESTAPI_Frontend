const dashboardSections = [
  { title: 'Sub Campaigns', cards: [['LIVE SUB-CAMPAIGNS', '61'], ['SCHEDULED SUB-CAMPAIGNS', '1'], ['PAUSED SUB-CAMPAIGNS', '1640'], ['COMPLETED SUB-CAMPAIGNS', '29']] },
  { title: 'Volume', cards: [['DELIVERED YESTERDAY (02-DEC-2026)', '651,131'], ['DELIVERED THIS MONTH (DEC-2026)', '212,958,823'], ['BOOKED THIS MONTH (DEC-2026)', '20,664,989'], ['CLICK DELIVERED THIS MONTH (DEC-2026)', '701,364']] },
  { title: 'Tickets', cards: [['OPEN TICKETS', '0'], ['TICKETS IN PROGRESS', '0'], ['SOLVED TICKETS', '0'], ['TOTAL TICKETS RAISED', '0']] },
]
export function HomePage() {
  return <>{dashboardSections.map((section) => <section className="metric-section" key={section.title}>
    <h1>{section.title}</h1><div className="metric-grid">{section.cards.map(([label, value]) => <article className="metric-card" key={label}><h2>{label}</h2><p>{value}</p></article>)}</div>
  </section>)}</>
}
