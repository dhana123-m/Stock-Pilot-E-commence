import { LOW, inr } from "../utils";

export default function Stats({ products }) {
  const units = products.reduce((a, p) => a + p.stock, 0);
  const value = products.reduce((a, p) => a + p.stock * p.price, 0);
  const low = products.filter((p) => p.stock <= LOW).length;

  const cards = [
    ["blue", "▦", "Total products", products.length, "Active SKUs"],
    ["green", "✓", "Units in stock", units.toLocaleString("en-IN"), "Across all categories"],
    ["purple", "₹", "Inventory value", inr(value), "At selling price"],
    ["orange", "!", "Needs restock", low, `At or below ${LOW} units`],
  ];

  return (
    <section className="stats-grid" aria-label="Summary">
      {cards.map(([color, icon, label, value, note]) => (
        <div className="stat-card" key={label}>
          <div className={`stat-icon ${color}`}>{icon}</div>
          <p className="stat-label">{label}</p>
          <h2>{value}</h2>
          <p className="stat-note">{note}</p>
        </div>
      ))}
    </section>
  );
}
