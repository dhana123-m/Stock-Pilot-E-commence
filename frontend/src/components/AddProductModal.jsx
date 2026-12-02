import { CATEGORIES, CATEGORY_ICONS } from "../utils";

export default function AddProductModal({ onSave, onClose }) {
  function handleSubmit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const cat = f.get("cat");
    onSave({
      id: Date.now(),
      name: f.get("name").trim(),
      sku: f.get("sku").trim().toUpperCase(),
      cat,
      price: Number(f.get("price")),
      stock: Number(f.get("stock")),
      icon: CATEGORY_ICONS[cat],
    });
  }

  return (
    <div className="overlay modal-wrap" onClick={onClose}>
      <div className="product-form" role="dialog" aria-modal="true" aria-label="Add product" onClick={(e) => e.stopPropagation()}>
        <div className="form-heading">
          <h2>Add product</h2>
          <button className="close-button" onClick={onClose} aria-label="Close">×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <label>Product name<input name="name" required maxLength={60} autoFocus /></label>
          <div className="form-row">
            <label>SKU<input name="sku" required maxLength={16} /></label>
            <label>Category
              <select name="cat">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
          </div>
          <div className="form-row">
            <label>Price (₹)<input name="price" type="number" min="1" step="1" required /></label>
            <label>Opening stock<input name="stock" type="number" min="0" step="1" required /></label>
          </div>
          <button className="primary-button form-submit" type="submit">Save product</button>
        </form>
      </div>
    </div>
  );
}
