import { CartAction } from "./QuantityStepper";
import { inr, stockState } from "../utils";

export default function ProductTable({ products, cart, dispatch }) {
  return (
    <>
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Product</th><th>SKU</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Cart</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const [kind, label] = stockState(p);
              return (
                <tr key={p.id}>
                  <td>
                    <div className="product-name">
                      <div className="product-avatar">{p.icon}</div>
                      <strong>{p.name}</strong>
                    </div>
                  </td>
                  <td className="sku">{p.sku}</td>
                  <td>{p.cat}</td>
                  <td>{inr(p.price)}</td>
                  <td>{p.stock}</td>
                  <td><span className={`stock-badge ${kind}`}>{label}</span></td>
                  <td><CartAction product={p} qty={cart[p.id] || 0} dispatch={dispatch} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="table-footer">Quantities in the cart can’t exceed available stock.</div>
    </>
  );
}
